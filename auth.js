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

  // 轻量星空与微光雪尘背景（仅在登录页显示期间运行，解锁后立即销毁）
  function startAuthStarfield(canvas) {
    if (!canvas) return () => {};
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    let rafId = 0;
    let running = true;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars = [];
    let motes = [];
    let shootingStar = null;
    let nextShootAt = performance.now() + 2600;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const starCount = Math.min(180, Math.max(85, Math.floor((width * height) / 9500)));
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.55 + Math.random() * 1.45,
        baseA: 0.25 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        speed: 0.001 + Math.random() * 0.0022,
        tint: Math.random() < 0.28 ? '#f8d9a8' : (Math.random() < 0.45 ? '#f8c3d8' : '#e6f0ff')
      }));

      const moteCount = Math.min(46, Math.max(22, Math.floor(width / 34)));
      motes = Array.from({ length: moteCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.1 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.22,
        vy: 0.16 + Math.random() * 0.36,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.16 + Math.random() * 0.32
      }));
    }

    function draw(now) {
      if (!running) return;
      ctx.clearRect(0, 0, width, height);

      // 闪烁星辰
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.55 + 0.45 * Math.sin(now * s.speed + s.phase);
        ctx.globalAlpha = s.baseA * tw;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 缓缓飘落的微光雪尘
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.sway += 0.008;
        m.x += m.vx + Math.sin(m.sway) * 0.18;
        m.y += m.vy;
        if (m.y > height + 8) { m.y = -8; m.x = Math.random() * width; }
        if (m.x < -8) m.x = width + 8;
        if (m.x > width + 8) m.x = -8;

        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.4);
        grad.addColorStop(0, `rgba(255, 240, 220, ${m.alpha})`);
        grad.addColorStop(1, 'rgba(255, 240, 220, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 偶发细流星
      if (!shootingStar && now >= nextShootAt) {
        shootingStar = {
          x: width * (0.15 + Math.random() * 0.65),
          y: height * (0.06 + Math.random() * 0.28),
          vx: 8.5 + Math.random() * 4.5,
          vy: 3.2 + Math.random() * 2.4,
          life: 0,
          maxLife: 38 + Math.random() * 18
        };
      }
      if (shootingStar) {
        shootingStar.life += 1;
        shootingStar.x += shootingStar.vx;
        shootingStar.y += shootingStar.vy;
        const p = shootingStar.life / shootingStar.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.85;
        const tailX = shootingStar.x - shootingStar.vx * 8.5;
        const tailY = shootingStar.y - shootingStar.vy * 8.5;
        const lg = ctx.createLinearGradient(shootingStar.x, shootingStar.y, tailX, tailY);
        lg.addColorStop(0, `rgba(255, 246, 232, ${alpha})`);
        lg.addColorStop(0.45, `rgba(248, 196, 214, ${alpha * 0.55})`);
        lg.addColorStop(1, 'rgba(248, 196, 214, 0)');
        ctx.globalAlpha = 1;
        ctx.strokeStyle = lg;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(shootingStar.x, shootingStar.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        if (shootingStar.life >= shootingStar.maxLife) {
          shootingStar = null;
          nextShootAt = now + 3800 + Math.random() * 4800;
        }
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
          showError('请先输入专属账号');
          if (userInput) userInput.focus();
          return;
        }
        if (!password) {
          showError('请先输入专属密码');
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
              submitBtn.querySelector('.auth-btn-text').textContent = '✦ 密钥已点亮，正在进入…';
            }

            setTimeout(() => {
              stopStars();
              finishUnlock(payload, false);
            }, 820);
          } else {
            showError('账号或密码不正确，请确认专属密钥后再试');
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
