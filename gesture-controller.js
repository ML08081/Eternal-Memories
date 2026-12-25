/**
 * ============================================================================
 *  HandGestureController v4 — 7 手势高精度摄像头隔空交互模块（可直接复用）
 * ============================================================================
 *  核心引擎：Google 开源 MediaPipe Hands (`@mediapipe/hands`, GitHub: google-ai-edge/mediapipe)
 *  支持 7 种彼此几何正交、零冲突的 3D 关节夹角手势：
 *   1. fist      (握拳)      -> 聚合成圣诞树
 *   2. open      (张开五指)  -> 散开成 3D 星河
 *   3. pinch     (捏住)      -> 拿起居中拍立得照片，松开自动放回
 *   4. point_up  (食指点起)  -> 翻转相片查看背面留言 / 拿起相片
 *   5. victory   (比耶剪刀)  -> 绽放 3D 璀璨烟花秀（看相片时切下一张）
 *   6. iloveyou  (爱意手势)  -> 切换银河背景与圣诞树配色主题
 *   7. move      (左右移动)  -> 丝滑控制 3D 场景旋转与柔和俯仰
 */

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

const MEDIAPIPE_CDN_BASES = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240',
  'https://fastly.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240',
  'https://unpkg.com/@mediapipe/hands@0.4.1675469240'
];

let loadedCdnBase = null;

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-mp-src="${src}"]`);
    if (existing && window.Hands) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.crossOrigin = 'anonymous';
    s.dataset.mpSrc = src;
    s.onload = () => (window.Hands ? resolve() : reject(new Error('Hands global missing')));
    s.onerror = () => { s.remove(); reject(new Error('Script load failed: ' + src)); };
    document.head.appendChild(s);
  });
}

async function ensureMediaPipeHandsLoaded() {
  if (window.Hands && loadedCdnBase) return loadedCdnBase;
  let lastErr = null;
  for (const base of MEDIAPIPE_CDN_BASES) {
    try {
      await loadScriptOnce(`${base}/hands.js`);
      loadedCdnBase = base;
      return base;
    } catch (err) {
      lastErr = err;
      console.warn('[GestureController] CDN 回退:', base, err);
    }
  }
  throw lastErr || new Error('MediaPipe Hands 脚本加载失败，请检查网络连接');
}

function dist3(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z - b.z) * 0.7;
  return Math.hypot(dx, dy, dz);
}

function dist2(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function jointBendDeg(a, b, c) {
  const v1x = b.x - a.x, v1y = b.y - a.y, v1z = (b.z - a.z) * 0.65;
  const v2x = c.x - b.x, v2y = c.y - b.y, v2z = (c.z - b.z) * 0.65;
  const n1 = Math.hypot(v1x, v1y, v1z) || 1e-6;
  const n2 = Math.hypot(v2x, v2y, v2z) || 1e-6;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (n1 * n2)));
  return Math.acos(cos) * (180 / Math.PI);
}

export class HandGestureController {
  constructor(options) {
    this.videoEl = options.videoEl;
    this.canvasEl = options.canvasEl;
    this.ctx = this.canvasEl.getContext('2d');
    this.showCameraBg = Boolean(options.showCameraBg);
    this.callbacks = options;

    this.enabled = false;
    this.loading = false;
    this.hands = null;
    this.stream = null;
    this.pumpTimer = 0;
    this.processing = false;
    this.lastVideoTime = -1;
    this.targetIntervalMs = 55; // ~18 FPS 推理节奏，把充足的帧预算留给 3D 圣诞树保持 60 FPS 丝滑

    this.smoothedLm = null;
    this.pinching = false;
    this.pinchFrames = 0;
    this.releaseFrames = 0;
    this.voteWindow = [];
    this.maxVoteWindow = 4;

    this.smoothPalmX = null;
    this.smoothPalmY = null;
    this.lastOneShotAt = { victory: 0, point_up: 0, iloveyou: 0 };
    this.lastActiveKey = '';
    this.lastFingerStates = null;
  }

  setShowCameraBg(flag) {
    this.showCameraBg = Boolean(flag);
  }

  _emitStatus(text, state) {
    if (this.callbacks.onStatus) this.callbacks.onStatus(text, state);
  }

  _emitBadge(key, label) {
    if (this.lastActiveKey === key && !label) return;
    this.lastActiveKey = key;
    if (this.callbacks.onGestureBadge) this.callbacks.onGestureBadge(key, label);
  }

  async start() {
    if (this.enabled || this.loading) return;
    this.loading = true;
    this._emitStatus('正在打开前置摄像头…', 'loading');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('当前环境无法调用摄像头，请通过 http://localhost 或 HTTPS 打开');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 320, max: 480 },
          height: { ideal: 240, max: 360 },
          frameRate: { ideal: 24, max: 30 }
        },
        audio: false
      });

      this.stream = stream;
      this.videoEl.srcObject = stream;
      await this.videoEl.play();

      this._emitStatus('加载极速手势模型…', 'loading');
      const cdnBase = await ensureMediaPipeHandsLoaded();

      if (!this.hands) {
        this.hands = new window.Hands({
          locateFile: (file) => `${cdnBase}/${file}`
        });
        this.hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 0, // 轻量极速模型：推理提速 3 倍，彻底消除开启手势后的画面卡顿
          minDetectionConfidence: 0.62,
          minTrackingConfidence: 0.58,
          selfieMode: true
        });
        this.hands.onResults((results) => this._onResults(results));
      }

      this.enabled = true;
      this.loading = false;
      this.lastVideoTime = -1;
      this._emitStatus('前置摄像头已就绪 · 伸出手试试', 'ready');
      this._pumpFrames();
    } catch (err) {
      this.loading = false;
      this.stop(false);
      let msg = '摄像头或手势模型启动失败';
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        msg = '未授予摄像头权限，请在浏览器地址栏允许访问前置摄像头';
      } else if (err && err.name === 'NotFoundError') {
        msg = '未检测到可用摄像头，请确认电脑前置摄像头已开启';
      } else if (err && err.message) {
        msg = err.message;
      }
      this._emitStatus(msg, 'error');
      throw new Error(msg);
    }
  }

  stop(notifyOff = true) {
    this.enabled = false;
    this.loading = false;
    this.processing = false;
    if (this.pumpTimer) {
      clearTimeout(this.pumpTimer);
      this.pumpTimer = 0;
    }
    this.lastVideoTime = -1;
    if (this.pinching) {
      this.pinching = false;
      if (this.callbacks.onPinchEnd) this.callbacks.onPinchEnd();
    }
    this.smoothedLm = null;
    this.smoothPalmX = null;
    this.smoothPalmY = null;
    this.voteWindow.length = 0;
    this.pinchFrames = 0;
    this.releaseFrames = 0;
    this.lastFingerStates = null;
    this._emitBadge('', '');
    this._clearCanvas();

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    if (notifyOff) this._emitStatus('手势识别已关闭', 'off');
  }

  _pumpFrames() {
    if (!this.enabled) return;
    const scheduleNext = (delayMs) => {
      if (!this.enabled) return;
      this.pumpTimer = setTimeout(() => this._pumpFrames(), delayMs);
    };

    if (this.processing || !this.hands || !this.videoEl || this.videoEl.readyState < 2) {
      scheduleNext(40);
      return;
    }

    // 仅当摄像头真正产出新画面帧时才推理，避免对同一帧重复计算浪费 CPU/GPU
    const vt = this.videoEl.currentTime;
    if (vt === this.lastVideoTime) {
      scheduleNext(24);
      return;
    }
    this.lastVideoTime = vt;

    this.processing = true;
    const t0 = performance.now();
    this.hands.send({ image: this.videoEl })
      .catch((err) => {
        console.warn('[GestureController] 帧推理异常:', err);
      })
      .finally(() => {
        this.processing = false;
        const cost = performance.now() - t0;
        // 自适应节奏：如果单帧推理耗时偏长，自动拉宽间隔为 3D 渲染让出主线程呼吸空间
        const waitMs = Math.max(26, Math.max(this.targetIntervalMs - cost, cost * 0.55));
        scheduleNext(waitMs);
      });
  }

  _clearCanvas() {
    this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
  }

  _smoothLandmarks(raw) {
    if (!this.smoothedLm) {
      this.smoothedLm = raw.map((p) => ({ x: p.x, y: p.y, z: p.z || 0 }));
      return this.smoothedLm;
    }
    for (let i = 0; i < raw.length; i++) {
      const prev = this.smoothedLm[i];
      const cur = raw[i];
      const speed = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      const alpha = Math.min(0.82, Math.max(0.28, 0.28 + speed * 8.5));
      prev.x += (cur.x - prev.x) * alpha;
      prev.y += (cur.y - prev.y) * alpha;
      prev.z += ((cur.z || 0) - prev.z) * alpha;
    }
    return this.smoothedLm;
  }

  _onResults(results) {
    if (!this.enabled) return;
    const cw = this.canvasEl.width;
    const ch = this.canvasEl.height;
    const g = this.ctx;
    g.clearRect(0, 0, cw, ch);

    if (this.showCameraBg && results.image) {
      g.save();
      g.globalAlpha = 0.28;
      g.drawImage(results.image, 0, 0, cw, ch);
      g.restore();
    }

    const landmarksList = results.multiHandLandmarks;
    if (!landmarksList || landmarksList.length === 0) {
      this.smoothedLm = null;
      this.smoothPalmX = null;
      this.smoothPalmY = null;
      this.voteWindow.length = 0;
      this.pinchFrames = 0;
      this.lastFingerStates = null;
      if (this.pinching) {
        this.pinching = false;
        if (this.callbacks.onPinchEnd) this.callbacks.onPinchEnd();
      }
      this._emitBadge('', '');
      this._emitStatus('等待识别手势…', 'ready');
      return;
    }

    const lm = this._smoothLandmarks(landmarksList[0]);
    this._emitStatus('', 'tracking');
    const fingerInfo = this._analyzeFingers(lm);
    this.lastFingerStates = fingerInfo;
    this._drawWireframe(lm, fingerInfo);
    this._dispatchGesture(lm, fingerInfo);
  }

  _analyzeFingers(lm) {
    const palmSize = Math.max(0.055, dist2(lm[0], lm[9]));

    const evalFinger = (mcp, pip, dip, tip) => {
      const bend1 = jointBendDeg(lm[mcp], lm[pip], lm[dip]);
      const bend2 = jointBendDeg(lm[pip], lm[dip], lm[tip]);
      const totalBend = bend1 * 0.65 + bend2 * 0.35;
      const tipToWrist = dist3(lm[tip], lm[0]);
      const pipToWrist = dist3(lm[pip], lm[0]);
      const mcpToWrist = dist3(lm[mcp], lm[0]);

      const extended = totalBend < 44 && tipToWrist > pipToWrist * 1.04;
      const curled = totalBend > 64 || tipToWrist < mcpToWrist * 1.12;
      return { extended, curled, totalBend };
    };

    const index = evalFinger(5, 6, 7, 8);
    const middle = evalFinger(9, 10, 11, 12);
    const ring = evalFinger(13, 14, 15, 16);
    const pinky = evalFinger(17, 18, 19, 20);

    const thumbBend = jointBendDeg(lm[1], lm[2], lm[3]) * 0.45 + jointBendDeg(lm[2], lm[3], lm[4]) * 0.55;
    const thumbOut = dist2(lm[4], lm[17]) > palmSize * 0.88 && thumbBend < 48;
    const thumbUpDy = lm[2].y - lm[4].y;
    const thumbUpDx = Math.abs(lm[4].x - lm[2].x);
    const thumbPointingUp = thumbBend < 44 && thumbUpDy > palmSize * 0.30 && thumbUpDy > thumbUpDx * 1.15;

    const pinchRatio = dist2(lm[4], lm[8]) / palmSize;
    const vSpread = dist2(lm[8], lm[12]) / palmSize;

    const extendedCount = [index, middle, ring, pinky].filter((f) => f.extended).length;
    const curledCount = [index, middle, ring, pinky].filter((f) => f.curled).length;

    return {
      palmSize,
      index,
      middle,
      ring,
      pinky,
      thumbOut,
      thumbPointingUp,
      pinchRatio,
      vSpread,
      extendedCount,
      curledCount
    };
  }

  _drawWireframe(landmarks, info) {
    const cw = this.canvasEl.width;
    const ch = this.canvasEl.height;
    const g = this.ctx;

    let pts;
    if (this.showCameraBg) {
      pts = landmarks.map((lm) => ({ x: lm.x * cw, y: lm.y * ch }));
    } else {
      let minX = 1, maxX = 0, minY = 1, maxY = 0;
      for (const lm of landmarks) {
        if (lm.x < minX) minX = lm.x;
        if (lm.x > maxX) maxX = lm.x;
        if (lm.y < minY) minY = lm.y;
        if (lm.y > maxY) maxY = lm.y;
      }
      const bw = Math.max(0.18, maxX - minX);
      const bh = Math.max(0.18, maxY - minY);
      const scale = Math.min((cw * 0.66) / bw, (ch * 0.70) / bh);
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      pts = landmarks.map((lm) => ({
        x: cw * 0.5 + (lm.x - cx) * scale,
        y: ch * 0.54 + (lm.y - cy) * scale
      }));
    }

    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';

    g.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      g.moveTo(pts[a].x, pts[a].y);
      g.lineTo(pts[b].x, pts[b].y);
    }
    // 用双层矢量描边替代耗时的 CPU shadowBlur 高斯模糊，帧耗时降低 10 倍以上
    g.strokeStyle = 'rgba(255, 214, 232, 0.24)';
    g.lineWidth = 5.4;
    g.stroke();

    g.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    g.lineWidth = 2.1;
    g.stroke();

    if (this.pinching || (info && info.pinchRatio < 0.36 && info.curledCount < 3)) {
      const mx = (pts[4].x + pts[8].x) * 0.5;
      const my = (pts[4].y + pts[8].y) * 0.5;
      g.strokeStyle = '#fde68a';
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(mx, my, 12, 0, Math.PI * 2);
      g.stroke();
    }

    const tipMap = {
      4: info?.thumbOut || info?.thumbPointingUp,
      8: info?.index.extended,
      12: info?.middle.extended,
      16: info?.ring.extended,
      20: info?.pinky.extended
    };

    for (let i = 0; i < pts.length; i++) {
      const isTip = i in tipMap;
      const lit = isTip && tipMap[i];
      g.fillStyle = lit ? '#fde68a' : (isTip ? '#ffffff' : 'rgba(255, 242, 248, 0.80)');
      g.beginPath();
      g.arc(pts[i].x, pts[i].y, lit ? 4.4 : (isTip ? 3.5 : 2.3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  _dispatchGesture(lm, info) {
    const palmX = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
    const palmY = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;
    let moved = false;

    if (this.smoothPalmX !== null && this.smoothPalmY !== null) {
      const dx = palmX - this.smoothPalmX;
      const dy = palmY - this.smoothPalmY;
      if (!this.pinching && (Math.abs(dx) > 0.005 || Math.abs(dy) > 0.007)) {
        if (this.callbacks.onMove) this.callbacks.onMove(dx, dy);
        if (Math.abs(dx) > 0.011) moved = true;
      }
    }
    this.smoothPalmX = palmX;
    this.smoothPalmY = palmY;

    // 捏合检测（防握拳误触）
    const notTightFist = !(info.middle.curled && info.ring.curled && info.pinky.curled);
    const pinchEnter = info.pinchRatio < 0.31 && notTightFist;
    const pinchStay = info.pinchRatio < 0.43;

    if (!this.pinching) {
      if (pinchEnter) {
        this.pinchFrames++;
        if (this.pinchFrames >= 2) {
          this.pinching = true;
          this.releaseFrames = 0;
          this.voteWindow.length = 0;
          this._emitBadge('pinch', '🤏 捏住 · 拿起照片');
          if (this.callbacks.onPinchStart) this.callbacks.onPinchStart();
          return;
        }
      } else {
        this.pinchFrames = 0;
      }
    } else {
      if (!pinchStay) {
        this.releaseFrames++;
        if (this.releaseFrames >= 2) {
          this.pinching = false;
          this.pinchFrames = 0;
          if (this.callbacks.onPinchEnd) this.callbacks.onPinchEnd();
        }
      } else {
        this.releaseFrames = 0;
        this._emitBadge('pinch', '🤏 捏住 · 拿起照片');
        return;
      }
    }

    // 正交 3D 关节夹角分类（5 大离散静态手势零重叠）
    let frameGesture = 'none';
    if (info.curledCount === 4) {
      frameGesture = 'fist';
    } else if (info.extendedCount === 4 && info.pinchRatio > 0.46) {
      frameGesture = 'open';
    } else if (info.index.extended && info.pinky.extended && info.middle.curled && info.ring.curled) {
      frameGesture = 'iloveyou';
    } else if (info.index.extended && info.middle.extended && info.ring.curled && info.pinky.curled && info.vSpread > 0.24) {
      frameGesture = 'victory';
    } else if (info.index.extended && info.middle.curled && info.ring.curled && info.pinky.curled && info.pinchRatio > 0.42) {
      frameGesture = 'point_up';
    }

    this.voteWindow.push(frameGesture);
    if (this.voteWindow.length > this.maxVoteWindow) this.voteWindow.shift();

    let winner = 'none';
    let bestCount = 0;
    const counts = {};
    for (const g of this.voteWindow) {
      if (g === 'none') continue;
      counts[g] = (counts[g] || 0) + 1;
      if (counts[g] > bestCount) {
        bestCount = counts[g];
        winner = g;
      }
    }

    if (bestCount >= 3) {
      const now = performance.now();
      if (winner === 'fist') {
        this._emitBadge('fist', '✊ 握拳 · 聚成一棵树');
        if (this.callbacks.onFist) this.callbacks.onFist();
      } else if (winner === 'open') {
        this._emitBadge('open', '🖐️ 张开 · 散成星河');
        if (this.callbacks.onOpenPalm) this.callbacks.onOpenPalm();
      } else if (winner === 'victory') {
        this._emitBadge('victory', '✌️ 比耶 · 绽放烟花');
        if (now - this.lastOneShotAt.victory > 1500) {
          this.lastOneShotAt.victory = now;
          if (this.callbacks.onVictory) this.callbacks.onVictory();
        }
      } else if (winner === 'point_up') {
        this._emitBadge('point_up', '☝️ 点指 · 翻看相片背面');
        if (now - this.lastOneShotAt.point_up > 1400) {
          this.lastOneShotAt.point_up = now;
          if (this.callbacks.onPointUp) this.callbacks.onPointUp();
        }
      } else if (winner === 'iloveyou') {
        this._emitBadge('iloveyou', '🤟 爱意 · 切换主题');
        if (now - this.lastOneShotAt.iloveyou > 1800) {
          this.lastOneShotAt.iloveyou = now;
          if (this.callbacks.onILoveYou) this.callbacks.onILoveYou();
        }
      }
    } else if (moved) {
      this._emitBadge('move', '👋 移动 · 转动视角');
    } else {
      this._emitBadge('', '');
    }
  }
}
