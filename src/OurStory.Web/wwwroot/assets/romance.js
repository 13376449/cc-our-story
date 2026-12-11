/* ==========================================================================
   CC Our Story — 浪漫氛围交互引擎（落樱花瓣、星河微尘、卡片流光与心动光波）
   零第三方依赖，自动遵循 prefers-reduced-motion 与浅色/深色主题切换
   ========================================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. 卡片鼠标流光定位（--mx, --my） */
  const cards = document.querySelectorAll('.feature-card, .recent-card');
  if (cards.length && !reduceMotion && window.matchMedia('(hover: hover)').matches) {
    cards.forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (event.clientX - rect.left).toFixed(1) + 'px');
        card.style.setProperty('--my', (event.clientY - rect.top).toFixed(1) + 'px');
      }, { passive: true });
    });
  }

  /* 2. 首页心动按钮额外扩散光波 */
  const heartBtn = document.querySelector('[data-heart]');
  if (heartBtn && !reduceMotion) {
    const mark = heartBtn.closest('.love-mark');
    if (mark) {
      heartBtn.addEventListener('click', () => {
        if (heartBtn.classList.contains('is-capped')) return;
        const ripple = document.createElement('span');
        ripple.className = 'heart-ripple';
        ripple.setAttribute('aria-hidden', 'true');
        ripple.addEventListener('animationend', () => ripple.remove());
        window.setTimeout(() => ripple.remove(), 1100);
        mark.appendChild(ripple);
      });
    }
  }

  /* 3. 落樱花瓣与星河微尘 Canvas */
  const canvas = document.getElementById('romance-canvas');
  if (!canvas || reduceMotion) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let running = true;

  const isDark = () => document.documentElement.dataset.theme === 'dark';

  const palette = () => isDark()
    ? {
        petals: ['rgba(247, 173, 192, .42)', 'rgba(240, 145, 174, .34)', 'rgba(232, 198, 148, .32)'],
        stars: ['rgba(245, 217, 168, .72)', 'rgba(255, 224, 234, .65)', 'rgba(205, 186, 245, .58)'],
        sparks: ['rgba(245, 212, 156, .85)', 'rgba(247, 166, 188, .85)']
      }
    : {
        petals: ['rgba(238, 146, 172, .38)', 'rgba(248, 186, 200, .46)', 'rgba(222, 184, 134, .3)'],
        stars: ['rgba(209, 162, 98, .55)', 'rgba(226, 109, 141, .45)', 'rgba(182, 152, 220, .42)'],
        sparks: ['rgba(216, 166, 102, .72)', 'rgba(226, 109, 141, .68)']
      };

  let colors = palette();

  const petals = [];
  const stars = [];
  const trails = [];

  const rand = (min, max) => min + Math.random() * (max - min);

  const createPetal = (initial) => ({
    x: rand(-40, width + 40),
    y: initial ? rand(-20, height) : rand(-60, -10),
    size: rand(5.5, 11.5),
    vx: rand(-0.35, 0.45),
    vy: rand(0.32, 0.78),
    sway: rand(0.008, 0.02),
    swayAmp: rand(0.35, 0.9),
    phase: rand(0, Math.PI * 2),
    rot: rand(0, Math.PI * 2),
    vrot: rand(-0.015, 0.015),
    colorIdx: Math.floor(Math.random() * 3)
  });

  const createStar = () => ({
    x: rand(0, width),
    y: rand(0, height),
    r: rand(0.8, 2.2),
    phase: rand(0, Math.PI * 2),
    speed: rand(0.012, 0.032),
    vy: rand(-0.08, -0.02),
    colorIdx: Math.floor(Math.random() * 3)
  });

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const petalCount = width < 768 ? 14 : 24;
    const starCount = width < 768 ? 22 : 42;

    petals.length = 0;
    stars.length = 0;
    for (let i = 0; i < petalCount; i++) petals.push(createPetal(true));
    for (let i = 0; i < starCount; i++) stars.push(createStar());
  };

  /* 桌面端柔和星尘拖尾 */
  let lastTrailAt = 0;
  if (window.matchMedia('(hover: hover)').matches) {
    window.addEventListener('pointermove', (event) => {
      const now = performance.now();
      if (now - lastTrailAt < 42 || trails.length > 26) return;
      lastTrailAt = now;
      trails.push({
        x: event.clientX + rand(-4, 4),
        y: event.clientY + rand(-4, 4),
        vx: rand(-0.35, 0.35),
        vy: rand(-0.65, -0.15),
        size: rand(1.6, 3.4),
        life: 1,
        colorIdx: Math.floor(Math.random() * 2)
      });
    }, { passive: true });
  }

  const drawPetal = (p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = colors.petals[p.colorIdx];
    ctx.beginPath();
    ctx.moveTo(0, -p.size * 0.6);
    ctx.bezierCurveTo(p.size * 0.72, -p.size * 0.45, p.size * 0.62, p.size * 0.55, 0, p.size * 0.75);
    ctx.bezierCurveTo(-p.size * 0.62, p.size * 0.55, -p.size * 0.72, -p.size * 0.45, 0, -p.size * 0.6);
    ctx.fill();
    ctx.restore();
  };

  const drawStar = (s) => {
    const alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.phase));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors.stars[s.colorIdx];
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    if (s.r > 1.65) {
      ctx.strokeStyle = colors.stars[s.colorIdx];
      ctx.lineWidth = 0.6;
      const arm = s.r * 2.4;
      ctx.beginPath();
      ctx.moveTo(s.x - arm, s.y);
      ctx.lineTo(s.x + arm, s.y);
      ctx.moveTo(s.x, s.y - arm);
      ctx.lineTo(s.x, s.y + arm);
      ctx.stroke();
    }
    ctx.restore();
  };

  const tick = () => {
    if (!running) return;
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.phase += s.speed;
      s.y += s.vy;
      if (s.y < -10) {
        s.y = height + 10;
        s.x = rand(0, width);
      }
      drawStar(s);
    }

    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.phase += p.sway;
      p.x += p.vx + Math.sin(p.phase) * p.swayAmp;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y > height + 30 || p.x < -60 || p.x > width + 60) {
        petals[i] = createPetal(false);
      }
      drawPetal(p);
    }

    for (let i = trails.length - 1; i >= 0; i--) {
      const t = trails[i];
      t.x += t.vx;
      t.y += t.vy;
      t.life -= 0.032;
      if (t.life <= 0) {
        trails.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = t.life * 0.75;
      ctx.fillStyle = colors.sparks[t.colorIdx];
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.size * t.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    rafId = window.requestAnimationFrame(tick);
  };

  resize();
  tick();

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 160);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      window.cancelAnimationFrame(rafId);
    } else if (!running) {
      running = true;
      tick();
    }
  });

  const observer = new MutationObserver(() => {
    colors = palette();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}());
