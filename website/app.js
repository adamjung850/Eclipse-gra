(() => {
  // =========================================================================
  // 1. TŁO CZĄSTECZEK I GWIAZD (PARALLAX + DRYFOWANIE)
  // =========================================================================
  const bgCanvas = document.getElementById('bg-particles');
  const bgCtx = bgCanvas.getContext('2d');
  let mouseNX = 0.5;
  let mouseNY = 0.5;

  const stars = Array.from({ length: 75 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() < 0.7 ? 1 : 2,
    phase: Math.random() * Math.PI * 2,
  }));

  const motes = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vy: 0.015 + Math.random() * 0.035,
    size: Math.random() < 0.5 ? 2 : 3,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.25 + Math.random() * 0.5,
  }));

  function resizeBg() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeBg);
  resizeBg();

  window.addEventListener('mousemove', (e) => {
    mouseNX = e.clientX / Math.max(1, window.innerWidth);
    mouseNY = e.clientY / Math.max(1, window.innerHeight);
  });

  // =========================================================================
  // 2. KRYSZTAŁ 3D 0/1 Z DELVERII (DOKŁADNIE JAK W INTRA / MENU GRY)
  // =========================================================================
  function buildCrystalMesh() {
    const vertices = [];
    const triangles = [];
    const addPillar = (ox, oy, oz, tz, tx, radius, bodyH, tipH, hueShift) => {
      const sides = 6;
      const baseIdx = vertices.length;
      const cosZ = Math.cos(tz), sinZ = Math.sin(tz);
      const cosX = Math.cos(tx), sinX = Math.sin(tx);
      const pushV = (x, y, z) => {
        const y1 = y * cosX - z * sinX;
        const z1 = y * sinX + z * cosX;
        const x2 = x * cosZ - y1 * sinZ;
        const y2 = x * sinZ + y1 * cosZ;
        vertices.push({ x: x2 + ox, y: y2 + oy, z: z1 + oz });
      };
      pushV(0, -(bodyH + tipH), 0);
      pushV(0, bodyH + tipH, 0);
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        pushV(Math.cos(a) * radius, -bodyH, Math.sin(a) * radius);
      }
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        pushV(Math.cos(a) * radius, bodyH, Math.sin(a) * radius);
      }
      const topTip = baseIdx;
      const botTip = baseIdx + 1;
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        const t1 = baseIdx + 2 + i;
        const t2 = baseIdx + 2 + next;
        const b1 = baseIdx + 2 + sides + i;
        const b2 = baseIdx + 2 + sides + next;
        const h = hueShift + i * 0.22;
        triangles.push({ a: topTip, b: t1, c: t2, hueShift: h });
        triangles.push({ a: t1, b: b1, c: t2, hueShift: h + 0.1 });
        triangles.push({ a: t2, b: b1, c: b2, hueShift: h + 0.1 });
        triangles.push({ a: botTip, b: b2, c: b1, hueShift: h + 0.2 });
      }
    };
    addPillar(0, 0.2, 0, 0.02, 0, 2.2, 2.8, 3.8, 0.0);
    addPillar(-3.0, 1.4, 0.5, -0.58, 0.16, 1.4, 1.8, 2.5, 0.9);
    addPillar(3.1, 1.1, -0.5, 0.54, -0.14, 1.5, 2.0, 2.7, 1.7);
    addPillar(-0.8, 2.6, 1.6, -0.24, 0.35, 1.0, 1.1, 1.5, 2.4);
    return { vertices, triangles };
  }

  const crystalMesh = buildCrystalMesh();
  const GRID = 24;
  const zBuf = new Float32Array(GRID * GRID);
  const shadeBuf = new Float32Array(GRID * GRID);
  const hueBuf = new Float32Array(GRID * GRID);

  function renderCrystalToCanvas(canvas, rotY, tiltX, time, scaleFactor = 1.08) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    zBuf.fill(-Infinity);
    shadeBuf.fill(0);
    hueBuf.fill(0);

    const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    const cosX = Math.cos(tiltX), sinX = Math.sin(tiltX);
    const cell = size / GRID;
    const camZ = 18;
    const projScale = GRID * 1.16 * scaleFactor;

    const proj = crystalMesh.vertices.map((v) => {
      const x1 = v.x * cosY - v.z * sinY;
      const z1 = v.x * sinY + v.z * cosY;
      const y2 = v.y * cosX - z1 * sinX;
      const z2 = v.y * sinX + z1 * cosX;
      const pz = camZ - z2;
      const f = projScale / Math.max(1, pz);
      return {
        x: x1, y: y2, z: z2,
        sx: GRID / 2 + x1 * f,
        sy: GRID / 2 + y2 * f,
      };
    });

    const lx = -0.45, ly = -0.55, lz = 0.7;
    const lLen = Math.hypot(lx, ly, lz);

    for (const tri of crystalMesh.triangles) {
      const p0 = proj[tri.a], p1 = proj[tri.b], p2 = proj[tri.c];
      const ux = p1.x - p0.x, uy = p1.y - p0.y, uz = p1.z - p0.z;
      const vx = p2.x - p0.x, vy = p2.y - p0.y, vz = p2.z - p0.z;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      if (nz < -0.15) continue;
      const dot = Math.max(0.08, (nx * lx + ny * ly + nz * lz) / lLen);
      const spec = Math.pow(Math.max(0, nz), 5) * 0.45;
      const shade = Math.min(1, 0.22 + dot * 0.75 + spec);

      const minX = Math.max(0, Math.floor(Math.min(p0.sx, p1.sx, p2.sx)));
      const maxX = Math.min(GRID - 1, Math.ceil(Math.max(p0.sx, p1.sx, p2.sx)));
      const minY = Math.max(0, Math.floor(Math.min(p0.sy, p1.sy, p2.sy)));
      const maxY = Math.min(GRID - 1, Math.ceil(Math.max(p0.sy, p1.sy, p2.sy)));

      const denom = (p1.sy - p2.sy) * (p0.sx - p2.sx) + (p2.sx - p1.sx) * (p0.sy - p2.sy);
      if (Math.abs(denom) < 0.0001) continue;

      for (let gy = minY; gy <= maxY; gy++) {
        for (let gx = minX; gx <= maxX; gx++) {
          const px = gx + 0.5, py = gy + 0.5;
          const w0 = ((p1.sy - p2.sy) * (px - p2.sx) + (p2.sx - p1.sx) * (py - p2.sy)) / denom;
          const w1 = ((p2.sy - p0.sy) * (px - p2.sx) + (p0.sx - p2.sx) * (py - p2.sy)) / denom;
          const w2 = 1 - w0 - w1;
          if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) {
            const z = w0 * p0.z + w1 * p1.z + w2 * p2.z;
            const idx = gy * GRID + gx;
            if (z > zBuf[idx]) {
              zBuf[idx] = z;
              shadeBuf[idx] = shade;
              hueBuf[idx] = tri.hueShift;
            }
          }
        }
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.max(7, Math.floor(cell * 0.92))}px Consolas, monospace`;

    for (let gy = 0; gy < GRID; gy++) {
      for (let gx = 0; gx < GRID; gx++) {
        const idx = gy * GRID + gx;
        if (zBuf[idx] === -Infinity) continue;
        const s = shadeBuf[idx];
        const hueMix = Math.min(1, Math.max(0, 0.5 + 0.5 * Math.sin(hueBuf[idx] * 2.6 + time * 0.0022)));
        const baseR = 16 + hueMix * 214;
        const baseG = 195 - hueMix * 125;
        const baseB = 255 - hueMix * 25;
        const hi = Math.max(0, s - 0.75) * 0.55;
        const r = Math.min(255, Math.round(baseR * s + 165 * hi));
        const g = Math.min(255, Math.round(baseG * s + 225 * hi));
        const b = Math.min(255, Math.round(baseB * s + 255 * hi));
        const bit = ((gx * 7 + gy * 13 + Math.floor(time / 240)) & 1) === 0 ? '0' : '1';
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        if (s > 0.72) {
          ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
          ctx.shadowBlur = size > 80 ? 8 : 2;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fillText(bit, (gx + 0.5) * cell, (gy + 0.5) * cell);
      }
    }
    ctx.shadowBlur = 0;
  }

  // =========================================================================
  // 3. PIXEL-ARTOWE LOGO NAPISOWE "DELVERIA" (JAK W MENU GRY)
  // =========================================================================
  const titleCanvas = document.getElementById('hero-title-logo');
  const titleCtx = titleCanvas ? titleCanvas.getContext('2d') : null;
  const GLYPHS = {
    D: ['######## ','#########','###   ###','###    ##','###    ##','###    ##','###    ##','###    ##','###    ##','###   ###','#########','######## '],
    E: ['#########','#########','###      ','###      ','#######  ','#######  ','###      ','###      ','###      ','###      ','#########','#########'],
    L: ['###      ','###      ','###      ','###      ','###      ','###      ','###      ','###      ','###      ','###      ','#########','#########'],
    V: ['###   ###','###   ###','###   ###','###   ###','###   ###',' ### ### ',' ### ### ','  #####  ','  #####  ','   ###   ','   ###   ','    #    '],
    R: ['######## ','#########','###   ###','###   ###','######## ','#######  ','###  ### ','###   ###','###   ###','###   ###','###   ###','###   ###'],
    I: ['#########','#########','   ###   ','   ###   ','   ###   ','   ###   ','   ###   ','   ###   ','   ###   ','   ###   ','#########','#########'],
    A: ['   ###   ','  #####  ',' ### ### ','###   ###','###   ###','#########','#########','###   ###','###   ###','###   ###','###   ###','###   ###'],
  };

  function buildTitleBaseCanvas() {
    const word = 'DELVERIA';
    const px = 6;
    const gap = 2;
    const cols = word.length * 9 + (word.length - 1) * gap;
    const rows = 12;
    const padX = 16;
    const padY = 14;
    const c = document.createElement('canvas');
    c.width = cols * px + padX * 2;
    c.height = rows * px + padY * 2;
    const ctx = c.getContext('2d');

    const grid = Array.from({ length: rows }, () => Array(cols).fill(false));
    for (let li = 0; li < word.length; li++) {
      const g = GLYPHS[word[li]];
      const ox = li * (9 + gap);
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < 9; col++) {
          if (g[r][col] === '#') grid[r][ox + col] = true;
        }
      }
    }

    // 3D purple-indigo shadow + obsidian outline (jak w MainMenuScene)
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (!grid[r][col]) continue;
        const x = padX + col * px;
        const y = padY + r * px;
        ctx.fillStyle = '#090218';
        ctx.fillRect(x + 4, y + 8, px, px);
        ctx.fillStyle = '#02040a';
        ctx.fillRect(x - px, y, px * 3, px);
        ctx.fillRect(x, y - px, px, px * 3);
      }
    }

    // Kryształowe cieniowanie: lodowy błękit -> indygo -> ametystowy fiolet (jak w MainMenuScene)
    for (let r = 0; r < rows; r++) {
      let colHex = '#38bdf8';
      if (r <= 1) colHex = '#f0fdff';
      else if (r <= 3) colHex = '#7dd3fc';
      else if (r <= 6) colHex = '#0ea5e9';
      else if (r <= 9) colHex = '#6366f1';
      else colHex = '#a855f7';

      for (let col = 0; col < cols; col++) {
        if (!grid[r][col]) continue;
        const x = padX + col * px;
        const y = padY + r * px;
        const bevel = r > 0 && !grid[r - 1][col] ? '#e0f2fe' : colHex;
        ctx.fillStyle = bevel;
        ctx.fillRect(x, y, px, px);
      }
    }
    return c;
  }

  const baseTitleCanvas = buildTitleBaseCanvas();
  if (titleCanvas) {
    titleCanvas.width = baseTitleCanvas.width;
    titleCanvas.height = baseTitleCanvas.height;
  }

  function renderAnimatedTitle(time) {
    if (!titleCtx) return;
    titleCtx.clearRect(0, 0, titleCanvas.width, titleCanvas.height);
    titleCtx.drawImage(baseTitleCanvas, 0, 0);

    // Okresowy krystaliczny błysk (shimmer)
    const sweep = ((time * 0.00045) % 2.4) - 0.5;
    if (sweep >= -0.2 && sweep <= 1.2) {
      titleCtx.save();
      titleCtx.globalCompositeOperation = 'source-atop';
      const gx = sweep * titleCanvas.width;
      const grad = titleCtx.createLinearGradient(gx - 80, 0, gx + 80, titleCanvas.height);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.45)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      titleCtx.fillStyle = grad;
      titleCtx.fillRect(0, 0, titleCanvas.width, titleCanvas.height);
      titleCtx.restore();
    }
  }

  // =========================================================================
  // 4. PĘTLA ANIMACJI
  // =========================================================================
  const heroCrystal = document.getElementById('hero-crystal');
  const navCrystal = document.getElementById('nav-crystal');
  const crystalStage = document.getElementById('crystal-stage');
  let crystalHovered = false;
  if (crystalStage) {
    crystalStage.addEventListener('mouseenter', () => { crystalHovered = true; });
    crystalStage.addEventListener('mouseleave', () => { crystalHovered = false; });
  }

  let lastTime = performance.now();
  let rotAngle = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Tło: nocne niebo, zorza, warstwy pixelowych gór/jaskini, gwiazdy i kryształowe cząsteczki
    const w = bgCanvas.width;
    const h = bgCanvas.height;
    const skyGrad = bgCtx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#04030e');
    skyGrad.addColorStop(0.45, '#0b0a22');
    skyGrad.addColorStop(0.78, '#160d30');
    skyGrad.addColorStop(1, '#070814');
    bgCtx.fillStyle = skyGrad;
    bgCtx.fillRect(0, 0, w, h);

    const pxOff = (mouseNX - 0.5) * 22;
    const pyOff = (mouseNY - 0.5) * 14;

    // Gwiazdy
    for (const s of stars) {
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.002 + s.phase));
      bgCtx.fillStyle = `rgba(216, 180, 254, ${a.toFixed(2)})`;
      bgCtx.fillRect(s.x * w + pxOff * 0.3, s.y * h * 0.72 + pyOff * 0.3, s.r, s.r);
    }

    // Dwie warstwy pixel-artowych gór z paralaksą
    const drawMountainLayer = (baseYRatio, amp, freq, col, stepPx, shiftMult) => {
      bgCtx.fillStyle = col;
      for (let sx = -stepPx; sx < w + stepPx; sx += stepPx) {
        const wx = sx - pxOff * shiftMult;
        const ridge =
          Math.sin(wx * freq) * amp +
          Math.cos(wx * freq * 2.1 + 1.3) * (amp * 0.45);
        const topY = Math.floor((h * baseYRatio + ridge) / stepPx) * stepPx;
        bgCtx.fillRect(sx, topY, stepPx + 1, h - topY);
      }
    };
    drawMountainLayer(0.68, 48, 0.0055, '#0d0c24', 8, 0.55);
    drawMountainLayer(0.78, 36, 0.009, '#070917', 6, 1.0);

    // Kryształowe cząsteczki unoszące się ku górze (niebiesko-fioletowo-różowe)
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= m.vy * dt;
      if (m.y < -0.02) {
        m.y = 1.02;
        m.x = Math.random();
      }
      const x = m.x * w + Math.sin(now * 0.0015 + m.phase) * 14 + pxOff * 1.1;
      const y = m.y * h + pyOff;
      const col = i % 3 === 0 ? `rgba(56, 189, 248, ${m.alpha})` : i % 3 === 1 ? `rgba(168, 85, 247, ${m.alpha})` : `rgba(236, 72, 153, ${m.alpha})`;
      bgCtx.fillStyle = col;
      bgCtx.fillRect(Math.floor(x), Math.floor(y), m.size, m.size);
    }

    // Kryształ 3D
    rotAngle += dt * (crystalHovered ? 1.7 : 0.72);
    const tilt = 0.22 + (mouseNY - 0.5) * 0.25;
    renderCrystalToCanvas(heroCrystal, rotAngle, tilt, now, 1.08);
    renderCrystalToCanvas(navCrystal, rotAngle * 0.9, 0.25, now, 1.0);
    renderAnimatedTitle(now);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // =========================================================================
  // 5. SCROLL REVEAL & LICZNIKI
  // =========================================================================
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('visible');
      const valEl = entry.target.querySelector('.stat-val[data-count]');
      if (valEl && !valEl.dataset.animated) {
        valEl.dataset.animated = '1';
        const target = valEl.dataset.count;
        if (target && target !== '∞') {
          const end = parseInt(target, 10);
          let cur = 0;
          const step = Math.max(1, Math.ceil(end / 28));
          const timer = setInterval(() => {
            cur = Math.min(end, cur + step);
            valEl.textContent = String(cur);
            if (cur >= end) clearInterval(timer);
          }, 25);
        }
      }
    }
  }, { threshold: 0.14 });

  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  // =========================================================================
  // 6. SYSTEM KONT DELVERIA (ZGODNY Z AccountSystem.ts Z GRY)
  // =========================================================================
  const ACCOUNTS_KEY = 'delveria_accounts_v1';
  const CURRENT_USER_KEY = 'delveria_current_user';
  const WORLDS_INDEX_PREFIX = 'delveria_worlds_v1_';

  const modal = document.getElementById('account-modal');
  if (modal) {
  const navAccountBtn = document.getElementById('nav-account-btn');
  const navAccDot = document.getElementById('nav-acc-dot');
  const navAccLabel = document.getElementById('nav-acc-label');
  const heroLoginBtn = document.getElementById('hero-login-btn');
  const heroLoginText = document.getElementById('hero-login-text');
  const acCloseBtn = document.getElementById('ac-close-btn');
  const acSubtitle = document.getElementById('ac-subtitle');
  const acAuthForm = document.getElementById('ac-auth-form');
  const acLoggedView = document.getElementById('ac-logged-view');
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const acLoginInput = document.getElementById('ac-login-input');
  const acPassInput = document.getElementById('ac-pass-input');
  const acPass2Field = document.getElementById('ac-pass2-field');
  const acPass2Input = document.getElementById('ac-pass2-input');
  const acMsg = document.getElementById('ac-msg');
  const acSubmitBtn = document.getElementById('ac-submit-btn');
  const acLogoutBtn = document.getElementById('ac-logout-btn');
  const acAvatarLetter = document.getElementById('ac-avatar-letter');
  const acProfileName = document.getElementById('ac-profile-name');
  const acWorldsList = document.getElementById('ac-worlds-list');

  let authMode = 'login';

  function normUser(u) {
    return u.trim().toLowerCase();
  }

  async function hashPassword(password, salt) {
    const input = `${salt}::${password}::delveria`;
    if (window.crypto && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + ((h2 << 5) + (h2 >>> 2));
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  }

  function readAccounts() {
    try {
      return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  function writeAccounts(map) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(map));
  }

  function getCurrentUser() {
    return localStorage.getItem(CURRENT_USER_KEY) || null;
  }

  function refreshAccountUI() {
    const user = getCurrentUser();
    if (user) {
      navAccDot.textContent = user[0].toUpperCase();
      navAccDot.classList.add('logged');
      navAccLabel.textContent = user.toUpperCase();
      heroLoginText.textContent = `KONTO: ${user.toUpperCase()} →`;
    } else {
      navAccDot.textContent = '?';
      navAccDot.classList.remove('logged');
      navAccLabel.textContent = 'ZALOGUJ SIĘ';
      heroLoginText.textContent = 'ZALOGUJ KONTEM DELVERIA →';
    }

    if (user) {
      acAuthForm.classList.add('hidden');
      acLoggedView.classList.remove('hidden');
      acSubtitle.textContent = `Zalogowano jako: ${user}`;
      acAvatarLetter.textContent = user[0].toUpperCase();
      acProfileName.textContent = user;

      const worldsRaw = localStorage.getItem(`${WORLDS_INDEX_PREFIX}${normUser(user)}`);
      let worlds = [];
      try { worlds = worldsRaw ? JSON.parse(worldsRaw) : []; } catch { worlds = []; }

      // Spróbuj odświeżyć światy z lokalnego serwera bazy gry (jeśli uruchomiony)
      fetch(`/api/user?username=${encodeURIComponent(user)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.worlds)) {
            localStorage.setItem(`${WORLDS_INDEX_PREFIX}${normUser(user)}`, JSON.stringify(data.worlds));
            renderWorldsList(data.worlds);
          }
          if (data && data.profile && data.profile.displayName) {
            acProfileName.textContent = `${data.profile.displayName} (@${user})`;
          }
        })
        .catch(() => {});

      renderWorldsList(worlds);
    } else {
      acLoggedView.classList.add('hidden');
      acAuthForm.classList.remove('hidden');
      acSubtitle.textContent = 'Zaloguj się swoim loginem i hasłem z gry Delveria';
    }
  }

  function renderWorldsList(worlds) {
    if (!worlds || worlds.length === 0) {
      acWorldsList.innerHTML = '<div class="ac-world-row"><span>Brak zapisanych światów</span><span>—</span></div>';
    } else {
      acWorldsList.innerHTML = worlds.map((w) => {
        const dt = new Date(w.updatedAt || w.createdAt).toLocaleDateString();
        return `<div class="ac-world-row"><span>🌍 ${w.name}</span><span>${dt}</span></div>`;
      }).join('');
    }
  }

  function syncMode() {
    tabLogin.classList.toggle('active', authMode === 'login');
    tabRegister.classList.toggle('active', authMode === 'register');
    acPass2Field.classList.toggle('hidden', authMode === 'login');
    acSubmitBtn.textContent = authMode === 'login' ? 'ZALOGUJ SIĘ →' : 'ZAREJESTRUJ SIĘ →';
    acMsg.textContent = '';
    acMsg.classList.remove('ok');
  }

  tabLogin.addEventListener('click', () => { authMode = 'login'; syncMode(); });
  tabRegister.addEventListener('click', () => { authMode = 'register'; syncMode(); });

  document.querySelectorAll('.ac-eye-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById(btn.dataset.target);
      const hidden = inp.type === 'password';
      inp.type = hidden ? 'text' : 'password';
      btn.classList.toggle('visible', hidden);
      btn.textContent = hidden ? '🙈' : '👁';
    });
  });

  acAuthForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    acMsg.textContent = '';
    acMsg.classList.remove('ok');

    const uname = acLoginInput.value.trim();
    const pass = acPassInput.value;
    const key = normUser(uname);
    const accounts = readAccounts();

    if (authMode === 'register') {
      if (uname.length < 4) {
        acMsg.textContent = 'Login musi mieć co najmniej 4 znaki.';
        return;
      }
      if (pass.length < 5 || !/\d/.test(pass)) {
        acMsg.textContent = 'Hasło musi mieć min. 5 znaków i zawierać cyfrę.';
        return;
      }
      if (pass !== acPass2Input.value) {
        acMsg.textContent = 'Hasła nie są identyczne.';
        return;
      }

      // 1. Najpierw spróbuj zapisać bezpośrednio w bazie gry przez lokalny serwer
      try {
        const apiRes = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: uname, password: pass }),
        });
        const data = await apiRes.json();
        if (!apiRes.ok) {
          acMsg.textContent = data.error || 'Błąd rejestracji.';
          return;
        }
        localStorage.setItem(CURRENT_USER_KEY, data.username);
        acMsg.classList.add('ok');
        acMsg.textContent = `Witamy w Delverii, ${data.username}!`;
        setTimeout(() => refreshAccountUI(), 450);
        return;
      } catch {
        // Fallback do localStorage gdy strona otwarta statycznie bez serwera
      }

      if (accounts[key]) {
        acMsg.textContent = 'Konto o takim loginie już istnieje.';
        return;
      }
      const hash = await hashPassword(pass, key);
      accounts[key] = { username: uname, passwordHash: hash, createdAt: Date.now() };
      writeAccounts(accounts);
      localStorage.setItem(CURRENT_USER_KEY, uname);
      acMsg.classList.add('ok');
      acMsg.textContent = `Witamy w Delverii, ${uname}!`;
      setTimeout(() => refreshAccountUI(), 450);
    } else {
      // 1. Najpierw spróbuj zalogować się bezpośrednio przez lokalny serwer bazy gry
      try {
        const apiRes = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: uname, password: pass }),
        });
        const data = await apiRes.json();
        if (!apiRes.ok) {
          acMsg.textContent = data.error || 'Nieprawidłowy login lub hasło.';
          return;
        }
        localStorage.setItem(CURRENT_USER_KEY, data.username);
        if (Array.isArray(data.worlds)) {
          localStorage.setItem(`${WORLDS_INDEX_PREFIX}${key}`, JSON.stringify(data.worlds));
        }
        acMsg.classList.add('ok');
        acMsg.textContent = `Zalogowano jako ${data.username}!`;
        setTimeout(() => refreshAccountUI(), 400);
        return;
      } catch {
        // Fallback do localStorage gdy strona otwarta statycznie bez serwera
      }

      const rec = accounts[key];
      if (!rec) {
        acMsg.textContent = 'Nie znaleziono konta. Uruchom stronę przez Otworz_strone_Delverii.bat lub wczytaj delveria_db.json poniżej.';
        return;
      }
      const hash = await hashPassword(pass, key);
      if (hash !== rec.passwordHash) {
        acMsg.textContent = 'Nieprawidłowe hasło.';
        return;
      }
      localStorage.setItem(CURRENT_USER_KEY, rec.username);
      acMsg.classList.add('ok');
      acMsg.textContent = `Zalogowano jako ${rec.username}!`;
      setTimeout(() => refreshAccountUI(), 400);
    }
  });

  acLogoutBtn.addEventListener('click', () => {
    localStorage.removeItem(CURRENT_USER_KEY);
    acLoginInput.value = '';
    acPassInput.value = '';
    acPass2Input.value = '';
    authMode = 'login';
    syncMode();
    refreshAccountUI();
  });

  // Import delveria_db.json z %APPDATA%\com.delveria.game\delveria_db.json
  function handleDbImport(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        let count = 0;
        for (const [k, v] of Object.entries(parsed)) {
          if (k.startsWith('delveria_') && typeof v === 'string') {
            localStorage.setItem(k, v);
            count++;
          }
        }
        acMsg.classList.add('ok');
        acMsg.textContent = `Zaimportowano bazę gry (${count} wpisów). Możesz się zalogować!`;
        refreshAccountUI();
      } catch {
        acMsg.classList.remove('ok');
        acMsg.textContent = 'Niepoprawny plik delveria_db.json.';
      }
    };
    reader.readAsText(file);
  }

  document.getElementById('db-import-input').addEventListener('change', (e) => handleDbImport(e.target.files[0]));
  document.getElementById('db-import-input-guest').addEventListener('change', (e) => handleDbImport(e.target.files[0]));

  function openModal() {
    refreshAccountUI();
    modal.classList.remove('hidden');
  }
  function closeModal() {
    modal.classList.add('hidden');
  }

  if (navAccountBtn) navAccountBtn.addEventListener('click', openModal);
  if (heroLoginBtn) heroLoginBtn.addEventListener('click', openModal);
  if (acCloseBtn) acCloseBtn.addEventListener('click', closeModal);
  if (modal) modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  } // end if (modal)

  // =========================================================================
  // 7. SEKCJA POBIERANIA (WERSJE + PLATFORMY)
  // =========================================================================
  const dlMsg = document.getElementById('dl-msg');
  const downloadStatus = document.getElementById('download-status');
  const dlVerBtns = document.querySelectorAll('.dl-ver-btn');
  let selectedVersion = '1.0.2';

  if (dlMsg) {
    dlVerBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        dlVerBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedVersion = btn.dataset.version || '1.0.2';
        dlMsg.textContent = '';
      });
    });

    document.querySelectorAll('.dl-plat-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        const plat = row.dataset.plat;
        if (plat === 'win') {
          dlMsg.classList.add('ok');
          dlMsg.textContent = `Rozpoczęto pobieranie instalatora Delveria v${selectedVersion} (Delveria-Installer.exe)!`;
          if (downloadStatus) {
            downloadStatus.textContent = `Pobrano Delveria-Installer.exe (v${selectedVersion}) — uruchom instalator!`;
            downloadStatus.style.color = '#86efac';
          }
        } else if (plat === 'linux') {
          e.preventDefault();
          dlMsg.classList.remove('ok');
          dlMsg.textContent = `Linux (.AppImage) dla wersji v${selectedVersion} jest w przygotowaniu.`;
        } else if (plat === 'ios') {
          e.preventDefault();
          dlMsg.classList.remove('ok');
          dlMsg.textContent = `Apple iOS (TestFlight / App Store) dla wersji v${selectedVersion} jest w przygotowaniu.`;
        }
      });
    });
  }

  if (typeof refreshAccountUI === 'function') refreshAccountUI();
  if (typeof syncMode === 'function') syncMode();
})();

// ============================================================
// CUSTOM CRYSTAL SCROLLBAR
// ============================================================
(function initCrystalScrollbar() {
  const track = document.createElement('div');
  track.className = 'cscroll-track';
  const thumb = document.createElement('div');
  thumb.className = 'cscroll-thumb';
  track.appendChild(thumb);
  document.body.appendChild(track);

  let isDragging = false;
  let dragStartY = 0;
  let dragStartScroll = 0;

  function getScrollRatio() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    return scrollable > 0 ? window.scrollY / scrollable : 0;
  }

  function getThumbHeight() {
    const ratio = window.innerHeight / document.documentElement.scrollHeight;
    return Math.max(40, Math.round(ratio * window.innerHeight));
  }

  function updateThumb() {
    const h = getThumbHeight();
    const maxTop = window.innerHeight - h;
    const top = Math.round(getScrollRatio() * maxTop);
    thumb.style.height = h + 'px';
    thumb.style.top = top + 'px';

    // Hide when no scrollable content
    const needsScroll = document.documentElement.scrollHeight > window.innerHeight + 2;
    track.style.opacity = needsScroll ? '1' : '0';
  }

  // Scroll → move thumb
  window.addEventListener('scroll', updateThumb, { passive: true });
  window.addEventListener('resize', updateThumb, { passive: true });

  // Click track → jump scroll
  track.addEventListener('pointerdown', (e) => {
    if (e.target === thumb) return;
    const h = getThumbHeight();
    const targetTop = e.clientY - h / 2;
    const maxTop = window.innerHeight - h;
    const ratio = Math.max(0, Math.min(1, targetTop / maxTop));
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: ratio * scrollable, behavior: 'smooth' });
  });

  // Drag thumb
  thumb.addEventListener('pointerdown', (e) => {
    isDragging = true;
    dragStartY = e.clientY;
    dragStartScroll = window.scrollY;
    thumb.classList.add('dragging');
    thumb.setPointerCapture(e.pointerId);
    e.preventDefault();
  });

  thumb.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dy = e.clientY - dragStartY;
    const h = getThumbHeight();
    const maxTop = window.innerHeight - h;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const newScroll = dragStartScroll + (dy / maxTop) * scrollable;
    window.scrollTo({ top: Math.max(0, Math.min(scrollable, newScroll)) });
  });

  thumb.addEventListener('pointerup', () => {
    isDragging = false;
    thumb.classList.remove('dragging');
  });

  updateThumb();
})();
