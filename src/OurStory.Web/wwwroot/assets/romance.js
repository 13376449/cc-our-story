/* ==========================================================================
   CC Our Story — 3D 浪漫星河与立体交互引擎
   1. 真 3D 透视星空与翻转落樱花瓣（含景深缩放、相机视差与滚动景深）
   2. 弹簧插值 3D 磁吸卡片倾斜 + 全息高光（桌面端悬停生效）
   3. 首页 3D 星轨视差与双平面 3D 心动冲击波 + 3D 星尘粒子爆发
   零第三方依赖，自动遵循 prefers-reduced-motion 与浅色/深色主题切换
   ========================================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ------------------------------------------------------------------------
     1. 弹簧插值 3D 磁吸倾斜引擎
     ------------------------------------------------------------------------ */
  const tiltTargets = [];

  const registerTilt = (selector, maxDeg, liftZ) => {
    document.querySelectorAll(selector).forEach((el) => {
      const state = {
        el,
        maxDeg,
        liftZ,
        rx: 0,
        ry: 0,
        tz: 0,
        tRx: 0,
        tRy: 0,
        tTz: 0,
        active: false
      };
      tiltTargets.push(state);

      el.addEventListener('pointermove', (event) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        state.tRy = (px - 0.5) * 2 * maxDeg;
        state.tRx = (0.5 - py) * 2 * maxDeg;
        state.tTz = liftZ;
        state.active = true;
        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        el.style.setProperty('--glare', '1');
      }, { passive: true });

      el.addEventListener('pointerleave', () => {
        state.tRx = 0;
        state.tRy = 0;
        state.tTz = 0;
        state.active = false;
        el.style.setProperty('--glare', '0');
      }, { passive: true });
    });
  };

  if (finePointer && !reduceMotion) {
    registerTilt('.feature-card, .recent-card', 8.5, 14);
    registerTilt('.person .avatar', 12, 18);
    registerTilt('.post-card, .history-card', 6.5, 10);
    registerTilt('.together, .daily-note, .today-card, .memory-today-panel, .auth-card', 4.2, 8);
  }

  /* 首页 3D 星轨随鼠标微视差 */
  const heroRings = document.querySelector('.hero-3d-rings');
  let targetCamX = 0;
  let targetCamY = 0;
  let camX = 0;
  let camY = 0;

  if (finePointer && !reduceMotion) {
    window.addEventListener('pointermove', (event) => {
      const nx = event.clientX / Math.max(window.innerWidth, 1) - 0.5;
      const ny = event.clientY / Math.max(window.innerHeight, 1) - 0.5;
      targetCamX = nx;
      targetCamY = ny;
      if (heroRings) {
        heroRings.style.setProperty('--hero-ry', (nx * 14).toFixed(2) + 'deg');
        heroRings.style.setProperty('--hero-rx', (-ny * 10).toFixed(2) + 'deg');
      }
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     2. 3D 透视星空、翻转花瓣与星尘爆发 Canvas 引擎
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById('romance-canvas');
  const ctx = canvas && !reduceMotion ? canvas.getContext('2d') : null;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let running = true;
  let scrollDepth = 0;
  const FOV = 540;
  const MAX_Z = 1100;

  const isDark = () => document.documentElement.dataset.theme === 'dark';

  const palette = () => isDark()
    ? {
        petals: ['rgba(247, 173, 192, .52)', 'rgba(240, 145, 174, .44)', 'rgba(235, 200, 148, .4)'],
        stars: ['rgba(248, 222, 172, .85)', 'rgba(255, 224, 236, .78)', 'rgba(205, 186, 248, .72)'],
        sparks: ['rgba(248, 216, 158, .92)', 'rgba(247, 166, 188, .92)']
      }
    : {
        petals: ['rgba(238, 138, 166, .46)', 'rgba(248, 178, 196, .52)', 'rgba(220, 178, 124, .38)'],
        stars: ['rgba(208, 158, 92, .62)', 'rgba(226, 109, 141, .52)', 'rgba(176, 146, 218, .48)'],
        sparks: ['rgba(218, 166, 98, .78)', 'rgba(226, 109, 141, .76)']
      };

  let colors = palette();
  const stars = [];
  const petals = [];
  const bursts = [];
  const rand = (min, max) => min + Math.random() * (max - min);

  const createStar3D = (initial) => ({
    x: rand(-width * 0.9, width * 0.9),
    y: rand(-height * 0.9, height * 0.9),
    z: initial ? rand(60, MAX_Z) : MAX_Z,
    vz: rand(0.35, 1.05),
    r: rand(1.1, 2.6),
    phase: rand(0, Math.PI * 2),
    twinkle: rand(0.015, 0.036),
    colorIdx: Math.floor(Math.random() * 3)
  });

  const createPetal3D = (initial) => ({
    x: rand(-width * 0.75, width * 0.75),
    y: initial ? rand(-height * 0.65, height * 0.65) : -height * 0.68,
    z: rand(120, 820),
    vx: rand(-0.42, 0.52),
    vy: rand(0.45, 0.95),
    vz: rand(-0.35, 0.25),
    size: rand(7.5, 14.5),
    rx: rand(0, Math.PI * 2),
    ry: rand(0, Math.PI * 2),
    rz: rand(0, Math.PI * 2),
    vrx: rand(0.012, 0.032),
    vry: rand(0.01, 0.028),
    vrz: rand(-0.018, 0.018),
    swayPhase: rand(0, Math.PI * 2),
    colorIdx: Math.floor(Math.random() * 3)
  });

  const spawn3DBurst = (screenX, screenY, count) => {
    if (!ctx || reduceMotion) return;
    for (let i = 0; i < count; i++) {
      const theta = rand(0, Math.PI * 2);
      const phi = rand(-0.9, 0.9);
      const speed = rand(1.8, 5.2);
      bursts.push({
        x: screenX,
        y: screenY,
        z: 0,
        vx: Math.cos(theta) * Math.cos(phi) * speed,
        vy: Math.sin(theta) * Math.cos(phi) * speed - 1.2,
        vz: Math.sin(phi) * speed * 1.4,
        size: rand(2.2, 4.6),
        life: 1,
        colorIdx: i % 2
      });
    }
  };

  /* 心动按钮：双层 3D 扩散光波 + 3D 星尘粒子爆发 */
  const heartBtn = document.querySelector('[data-heart]');
  if (heartBtn && !reduceMotion) {
    const mark = heartBtn.closest('.love-mark');
    if (mark) {
      heartBtn.addEventListener('click', () => {
        if (heartBtn.classList.contains('is-capped')) return;

        ['heart-ripple', 'heart-ripple is-tilted'].forEach((cls) => {
          const ripple = document.createElement('span');
          ripple.className = cls;
          ripple.setAttribute('aria-hidden', 'true');
          ripple.addEventListener('animationend', () => ripple.remove());
          window.setTimeout(() => ripple.remove(), 1200);
          mark.appendChild(ripple);
        });

        const rect = heartBtn.getBoundingClientRect();
        spawn3DBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);
      });
    }
  }

  /* 桌面端细腻星尘拖尾 */
  let lastTrailAt = 0;
  if (ctx && finePointer && !reduceMotion) {
    window.addEventListener('pointermove', (event) => {
      const now = performance.now();
      if (now - lastTrailAt < 46 || bursts.length > 64) return;
      lastTrailAt = now;
      bursts.push({
        x: event.clientX + rand(-3, 3),
        y: event.clientY + rand(-3, 3),
        z: 0,
        vx: rand(-0.4, 0.4),
        vy: rand(-0.7, -0.15),
        vz: rand(-0.5, 0.5),
        size: rand(1.6, 3.2),
        life: 0.9,
        colorIdx: Math.floor(Math.random() * 2)
      });
    }, { passive: true });
  }

  window.addEventListener('scroll', () => {
    scrollDepth = window.scrollY * 0.16;
  }, { passive: true });

  const resize = () => {
    if (!ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const starCount = width < 768 ? 38 : 74;
    const petalCount = width < 768 ? 14 : 26;
    stars.length = 0;
    petals.length = 0;
    for (let i = 0; i < starCount; i++) stars.push(createStar3D(true));
    for (let i = 0; i < petalCount; i++) petals.push(createPetal3D(true));
  };

  const drawPetal3D = (p, sx, sy, scale) => {
    const flipX = Math.cos(p.ry);
    const flipY = Math.cos(p.rx);
    const w = p.size * scale * Math.max(0.22, Math.abs(flipX));
    const h = p.size * scale * Math.max(0.28, Math.abs(flipY));
    const depthAlpha = Math.min(1, Math.max(0.18, 1.15 - p.z / MAX_Z));

    ctx.save();
    ctx.globalAlpha = depthAlpha;
    ctx.translate(sx, sy);
    ctx.rotate(p.rz);
    ctx.fillStyle = colors.petals[p.colorIdx];
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.62);
    ctx.bezierCurveTo(w * 0.78, -h * 0.44, w * 0.66, h * 0.56, 0, h * 0.78);
    ctx.bezierCurveTo(-w * 0.66, h * 0.56, -w * 0.78, -h * 0.44, 0, -h * 0.62);
    ctx.fill();
    ctx.restore();
  };

  const tick = () => {
    if (!running) return;

    /* 更新 3D 磁吸卡片弹簧插值 */
    for (let i = 0; i < tiltTargets.length; i++) {
      const s = tiltTargets[i];
      if (!s.active && Math.abs(s.rx) < 0.02 && Math.abs(s.ry) < 0.02 && Math.abs(s.tz) < 0.05) continue;
      s.rx += (s.tRx - s.rx) * 0.14;
      s.ry += (s.tRy - s.ry) * 0.14;
      s.tz += (s.tTz - s.tz) * 0.14;
      s.el.style.setProperty('--rx', s.rx.toFixed(2) + 'deg');
      s.el.style.setProperty('--ry', s.ry.toFixed(2) + 'deg');
      s.el.style.setProperty('--tz', s.tz.toFixed(2) + 'px');
    }

    /* 更新 3D 相机平滑视差并渲染 Canvas */
    if (ctx) {
      camX += (targetCamX * 95 - camX) * 0.06;
      camY += (targetCamY * 65 - camY) * 0.06;

      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.5;
      const cy = height * 0.5;

      /* 1) 3D 透视星河 */
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.z -= s.vz;
        s.phase += s.twinkle;
        if (s.z <= 28) {
          stars[i] = createStar3D(false);
          continue;
        }
        const scale = FOV / (FOV + s.z);
        const sx = cx + (s.x - camX * 1.4) * scale;
        const sy = cy + (s.y - camY * 1.4 - scrollDepth * 0.5) * scale;
        if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

        const r = s.r * scale * 1.35;
        const depthFade = Math.min(1, (MAX_Z - s.z) / 260) * Math.min(1, s.z / 120);
        const alpha = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(s.phase))) * depthFade;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colors.stars[s.colorIdx];
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        if (r > 1.55) {
          ctx.strokeStyle = colors.stars[s.colorIdx];
          ctx.lineWidth = 0.6;
          const arm = r * 2.5;
          ctx.beginPath();
          ctx.moveTo(sx - arm, sy);
          ctx.lineTo(sx + arm, sy);
          ctx.moveTo(sx, sy - arm);
          ctx.lineTo(sx, sy + arm);
          ctx.stroke();
        }
        ctx.restore();
      }

      /* 2) 3D 翻转落樱花瓣 */
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.swayPhase += 0.016;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.55;
        p.y += p.vy;
        p.z += p.vz;
        p.rx += p.vrx;
        p.ry += p.vry;
        p.rz += p.vrz;

        if (p.z < 90 || p.z > 900) p.vz *= -1;
        const scale = FOV / (FOV + p.z);
        const sx = cx + (p.x - camX * 2.1) * scale;
        const sy = cy + (p.y - camY * 1.6) * scale;

        if (sy > height + 40 || sx < -80 || sx > width + 80) {
          petals[i] = createPetal3D(false);
          continue;
        }
        drawPetal3D(p, sx, sy, scale);
      }

      /* 3) 3D 星尘粒子与心动爆发 */
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.z += b.vz;
        b.vy += 0.035;
        b.life -= 0.024;
        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        const scale = FOV / Math.max(120, FOV + b.z);
        const radius = Math.max(0.4, b.size * scale * b.life);
        ctx.save();
        ctx.globalAlpha = b.life * 0.85;
        ctx.fillStyle = colors.sparks[b.colorIdx];
        ctx.beginPath();
        ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    rafId = window.requestAnimationFrame(tick);
  };

  if (ctx || tiltTargets.length) {
    resize();
    tick();
  }

  if (ctx) {
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 160);
    });

    const observer = new MutationObserver(() => {
      colors = palette();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      window.cancelAnimationFrame(rafId);
    } else if (!running && (ctx || tiltTargets.length)) {
      running = true;
      tick();
    }
  });
}());
