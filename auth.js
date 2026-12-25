// ============================================================================
//  Eternal Memories · 专属星光登录认证模块
//  - 使用 SHA-256（带盐值）校验账号与密码，不以明文形式保存在前端代码中
//  - 已配置第 1 个专属账号（胡欢欢）
//  - 后续如需新增账号，可在浏览器控制台执行：
//      await window.generateEternalAuthHash('新账号', '新密码')
//    将输出的哈希值添加到下方 AUTH_ACCOUNTS 数组即可。
// ============================================================================

(function () {
  const AUTH_SALT = 'EM2026';
  const SESSION_KEY = 'eternal_memories_session_v1';
  const REMEMBER_KEY = 'eternal_memories_remember_v1';

  const AUTH_ACCOUNTS = [
    {
      id: 'account_01',
      hash: '78de00eab1e6a0af0eb036319ea5fae31206eaac050ca29384635f7ca3327736'
    }
  ];

  const VALID_HASH_SET = new Set(AUTH_ACCOUNTS.map((a) => a.hash));

  // 纯 JS SHA-256 兜底实现（确保在非 HTTPS 本地打开或旧浏览器中也可与 Web Crypto 完全一致）
  function sha256Fallback(str) {
    const utf8 = unescape(encodeURIComponent(str));
    const bytes = [];
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));

    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);

    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push(
      (hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff,
      (lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff
    );

    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const W = new Uint32Array(64);

    for (let i = 0; i < bytes.length; i += 64) {
      for (let t = 0; t < 16; t++) {
        const j = i + t * 4;
        W[t] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
      }

      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g; g = f; f = e;
        e = (d + temp1) >>> 0;
        d = c; c = b; b = a;
        a = (temp1 + temp2) >>> 0;
      }

      H[0] = (H[0] + a) >>> 0;
      H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0;
      H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0;
      H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0;
      H[7] = (H[7] + h) >>> 0;
    }

    return H.map((v) => v.toString(16).padStart(8, '0')).join('');
  }

  async function computeCredentialHash(username, password) {
    const payload = `${AUTH_SALT}::${String(username).trim()}::${String(password)}`;
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      try {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch {
        // Fallback below
      }
    }
    return sha256Fallback(payload);
  }

  window.generateEternalAuthHash = computeCredentialHash;

  function readStoredAuth() {
    const stores = [sessionStorage, localStorage];
    const keys = [SESSION_KEY, REMEMBER_KEY];
    for (let i = 0; i < stores.length; i++) {
      try {
        const raw = stores[i].getItem(keys[i]);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.hash === 'string' && VALID_HASH_SET.has(parsed.hash)) {
          return { username: String(parsed.username || ''), hash: parsed.hash };
        }
      } catch {}
    }
    return null;
  }

  function clearStoredAuth() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch {}
    try { localStorage.removeItem(REMEMBER_KEY); } catch {}
  }

  window.__ETERNAL_LOCK_SITE__ = function () {
    clearStoredAuth();
    window.location.reload();
  };

  // 流动星河与深空星尘背景（仅在登录页显示期间运行，解锁后立即销毁）
  function startAuthStarfield(canvas) {
    if (!canvas) return () => {};
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    let rafId = 0;
    let running = true;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let deepStars = [];
    let riverStars = [];
    let nebulaClouds = [];
    let brightFlares = [];
    let shootingStars = [];
    let nextShootAt = performance.now() + 1800;

    // 高斯近似随机数，让星河中心光带自然致密、边缘柔和消散
    const gauss = () => ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * 2;

    // 计算斜穿画面的星河主轴坐标（从左下向右上微微蜿蜒）
    function galaxyPoint(t, spread) {
      const xBase = width * (-0.12 + t * 1.24);
      const yBase = height * (0.94 - t * 0.88) + Math.sin(t * Math.PI * 1.85) * height * 0.065;
      const nx = -0.58;
      const ny = -0.81;
      return {
        x: xBase + nx * spread,
        y: yBase + ny * spread
      };
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const diag = Math.hypot(width, height);
      const bandWidth = diag * 0.22;

      // 1. 星河沿线星云光团（蓝紫、星粉、暖香槟金交织）
      const cloudPalette = [
        'rgba(138, 108, 242, 0.12)',
        'rgba(86, 152, 248, 0.11)',
        'rgba(222, 146, 214, 0.09)',
        'rgba(248, 210, 168, 0.07)',
        'rgba(116, 186, 255, 0.09)'
      ];
      nebulaClouds = Array.from({ length: 16 }, (_, idx) => {
        const t = (idx + 0.35 + Math.random() * 0.3) / 16;
        const spread = gauss() * bandWidth * 0.45;
        return {
          t,
          spread,
          r: diag * (0.09 + Math.random() * 0.11),
          color: cloudPalette[idx % cloudPalette.length],
          phase: Math.random() * Math.PI * 2,
          speed: 0.00035 + Math.random() * 0.00045
        };
      });

      // 2. 满天深空背景星辰
      const deepCount = Math.min(180, Math.max(95, Math.floor((width * height) / 9200)));
      const starColors = ['#ffffff', '#e4eeff', '#c9dfff', '#f8d7a8', '#f7c5df', '#d7c8ff'];
      deepStars = Array.from({ length: deepCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.45 + Math.random() * 1.15,
        baseA: 0.22 + Math.random() * 0.52,
        phase: Math.random() * Math.PI * 2,
        speed: 0.0009 + Math.random() * 0.0022,
        color: starColors[Math.floor(Math.random() * starColors.length)]
      }));

      // 3. 沿着星河主光带缓慢流动的高密度璀璨星粒
      const riverCount = Math.min(420, Math.max(220, Math.floor(diag / 3.6)));
      riverStars = Array.from({ length: riverCount }, () => {
        const t = Math.random();
        const spread = gauss() * bandWidth;
        const nearCore = Math.max(0, 1 - Math.abs(spread) / bandWidth);
        return {
          t,
          spread,
          drift: 0.000012 + Math.random() * 0.000024,
          waveAmp: 2 + Math.random() * 8,
          waveFreq: 0.0004 + Math.random() * 0.0007,
          r: (0.45 + Math.random() * 1.35) * (0.75 + nearCore * 0.55),
          baseA: (0.28 + Math.random() * 0.62) * (0.55 + nearCore * 0.5),
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.0012 + Math.random() * 0.003,
          color: starColors[Math.floor(Math.random() * starColors.length)],
          glow: nearCore > 0.55 && Math.random() < 0.22
        };
      });

      // 4. 星河中点缀的十余颗十字星芒亮星
      brightFlares = Array.from({ length: 14 }, () => {
        const t = 0.08 + Math.random() * 0.84;
        const spread = gauss() * bandWidth * 0.65;
        return {
          t,
          spread,
          size: 5 + Math.random() * 7,
          phase: Math.random() * Math.PI * 2,
          speed: 0.0014 + Math.random() * 0.0018,
          color: Math.random() < 0.45 ? '#fff3d6' : (Math.random() < 0.5 ? '#dcebff' : '#ffd8ea')
        };
      });
    }

    function drawFourPointStar(x, y, size, alpha, color) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(x, y, 0, x, y, size * 1.8);
      g.addColorStop(0, color);
      g.addColorStop(0.35, 'rgba(220, 232, 255, 0.26)');
      g.addColorStop(1, 'rgba(220, 232, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, size * 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - size, y);
      ctx.lineTo(x + size, y);
      ctx.moveTo(x, y - size);
      ctx.lineTo(x, y + size);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.1, size * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function draw(now) {
      if (!running) return;
      ctx.clearRect(0, 0, width, height);

      // 1. 绘制柔和呼吸的银河星云雾带
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < nebulaClouds.length; i++) {
        const c = nebulaClouds[i];
        const pt = galaxyPoint(c.t, c.spread + Math.sin(now * c.speed + c.phase) * 14);
        const pulse = 0.85 + 0.15 * Math.sin(now * c.speed * 1.3 + c.phase);
        const r = c.r * pulse;
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
        grad.addColorStop(0, c.color);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. 深空背景星
      for (let i = 0; i < deepStars.length; i++) {
        const s = deepStars[i];
        const tw = 0.52 + 0.48 * Math.sin(now * s.speed + s.phase);
        ctx.globalAlpha = s.baseA * tw;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. 缓慢流淌的星河粒子带
      for (let i = 0; i < riverStars.length; i++) {
        const s = riverStars[i];
        s.t += s.drift;
        if (s.t > 1.06) s.t -= 1.12;
        const wobble = Math.sin(now * s.waveFreq + s.phase) * s.waveAmp;
        const pt = galaxyPoint(s.t, s.spread + wobble);
        if (pt.x < -12 || pt.x > width + 12 || pt.y < -12 || pt.y > height + 12) continue;

        const tw = 0.48 + 0.52 * Math.sin(now * s.twinkleSpeed + s.phase);
        const alpha = s.baseA * tw;
        if (s.glow) {
          const halo = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, s.r * 3.4);
          halo.addColorStop(0, s.color);
          halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.globalAlpha = alpha * 0.55;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, s.r * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. 星河闪烁十字亮星
      for (let i = 0; i < brightFlares.length; i++) {
        const f = brightFlares[i];
        const pt = galaxyPoint(f.t, f.spread);
        const tw = 0.45 + 0.55 * Math.sin(now * f.speed + f.phase);
        drawFourPointStar(pt.x, pt.y, f.size * (0.82 + tw * 0.3), tw * 0.9, f.color);
      }

      // 5. 划过星河的细流星
      if (now >= nextShootAt && shootingStars.length < 2) {
        shootingStars.push({
          x: width * (0.12 + Math.random() * 0.68),
          y: height * (0.05 + Math.random() * 0.34),
          vx: 9.2 + Math.random() * 4.8,
          vy: 3.1 + Math.random() * 2.6,
          life: 0,
          maxLife: 36 + Math.random() * 20
        });
        nextShootAt = now + 2600 + Math.random() * 3800;
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const st = shootingStars[i];
        st.life += 1;
        st.x += st.vx;
        st.y += st.vy;
        const p = st.life / st.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        const tailX = st.x - st.vx * 9.5;
        const tailY = st.y - st.vy * 9.5;
        const lg = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
        lg.addColorStop(0, `rgba(255, 250, 240, ${alpha})`);
        lg.addColorStop(0.35, `rgba(182, 214, 255, ${alpha * 0.65})`);
        lg.addColorStop(0.7, `rgba(232, 180, 255, ${alpha * 0.32})`);
        lg.addColorStop(1, 'rgba(232, 180, 255, 0)');
        ctx.globalAlpha = 1;
        ctx.strokeStyle = lg;
        ctx.lineWidth = 1.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        if (st.life >= st.maxLife) shootingStars.splice(i, 1);
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(draw);

    return () => {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }

  window.__ETERNAL_AUTH_READY__ = new Promise((resolveAuth) => {
    const gate = document.getElementById('authGate');
    const card = document.getElementById('authCard');
    const form = document.getElementById('authForm');
    const userInput = document.getElementById('authUsername');
    const passInput = document.getElementById('authPassword');
    const togglePwdBtn = document.getElementById('authTogglePwd');
    const rememberBox = document.getElementById('authRemember');
    const errorEl = document.getElementById('authError');
    const submitBtn = document.getElementById('authSubmit');
    const welcomeEl = document.getElementById('authWelcome');
    const starCanvas = document.getElementById('authStarCanvas');

    const finishUnlock = (authInfo, instant = false) => {
      document.body.classList.remove('auth-locked');
      window.__ETERNAL_USER__ = authInfo;

      if (instant) {
        if (gate) gate.remove();
        resolveAuth(authInfo);
        return;
      }

      if (gate) {
        gate.classList.add('unlocking');
        setTimeout(() => {
          gate.remove();
        }, 900);
      }
      resolveAuth(authInfo);
    };

    // 检查是否已有有效会话
    const existing = readStoredAuth();
    if (existing) {
      finishUnlock(existing, true);
      return;
    }

    const stopStars = startAuthStarfield(starCanvas);

    // 密码显隐切换
    if (togglePwdBtn && passInput) {
      togglePwdBtn.addEventListener('click', () => {
        const show = passInput.type === 'password';
        passInput.type = show ? 'text' : 'password';
        togglePwdBtn.classList.toggle('active', show);
        togglePwdBtn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
      });
    }

    const clearError = () => {
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.remove('visible');
      }
      if (card) card.classList.remove('shake');
    };

    if (userInput) userInput.addEventListener('input', clearError);
    if (passInput) passInput.addEventListener('input', clearError);

    const showError = (msg) => {
      if (errorEl) {
        errorEl.textContent = msg;
        errorEl.classList.add('visible');
      }
      if (card) {
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      }
    };

    let busy = false;
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (busy) return;

        const username = (userInput ? userInput.value : '').trim();
        const password = passInput ? passInput.value : '';

        if (!username) {
          showError('请先输入账号');
          if (userInput) userInput.focus();
          return;
        }
        if (!password) {
          showError('请先输入密码');
          if (passInput) passInput.focus();
          return;
        }

        busy = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.classList.add('loading');
        }

        try {
          const digest = await computeCredentialHash(username, password);
          await new Promise((r) => setTimeout(r, 260));

          if (VALID_HASH_SET.has(digest)) {
            const payload = { username, hash: digest };
            try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload)); } catch {}
            if (rememberBox && rememberBox.checked) {
              try { localStorage.setItem(REMEMBER_KEY, JSON.stringify(payload)); } catch {}
            }

            clearError();
            if (card) card.classList.add('unlocked');
            if (welcomeEl) {
              welcomeEl.textContent = `欢迎进入星光记忆，${username} ✦`;
              welcomeEl.classList.add('visible');
            }
            if (submitBtn) {
              submitBtn.classList.remove('loading');
              submitBtn.classList.add('success');
              submitBtn.querySelector('.auth-btn-text').textContent = '星光已点亮，正在进入…';
            }

            setTimeout(() => {
              stopStars();
              finishUnlock(payload, false);
            }, 820);
          } else {
            showError('账号或密码不正确，请确认后再试');
            if (passInput) {
              passInput.select();
              passInput.focus();
            }
            busy = false;
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.classList.remove('loading');
            }
          }
        } catch (err) {
          console.error('[Auth] 校验异常:', err);
          showError('验证过程发生异常，请刷新页面重试');
          busy = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove('loading');
          }
        }
      });
    }

    // 聚焦到账号框
    setTimeout(() => {
      if (userInput && document.body.classList.contains('auth-locked')) {
        userInput.focus();
      }
    }, 180);
  });
})();
