// Hiệu ứng tuyết rơi dịu mắt kết hợp hạt bụi vàng lấp lánh
(function () {
  const canvas = document.getElementById("snow-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let flakes = [];
  let sparkles = [];
  let rafId = null;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const flakeCount = Math.max(36, Math.min(95, Math.floor((width * height) / 17000)));
    flakes = Array.from({ length: flakeCount }, () => createFlake(true));

    const sparkleCount = Math.max(14, Math.min(30, Math.floor(width / 55)));
    sparkles = Array.from({ length: sparkleCount }, () => createSparkle(true));
  }

  function createFlake(randomY) {
    const depth = Math.random();
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -12,
      r: 0.9 + depth * 2.8,
      speedY: 0.35 + depth * 1.15,
      swayAmp: 0.25 + depth * 0.65,
      swayFreq: 0.004 + Math.random() * 0.01,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.22 + depth * 0.56
    };
  }

  function createSparkle(randomY) {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 10,
      r: 1.1 + Math.random() * 2.1,
      speedY: -0.12 - Math.random() * 0.24,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.018 + Math.random() * 0.025
    };
  }

  let tick = 0;
  function renderFrame() {
    ctx.clearRect(0, 0, width, height);
    tick += 1;

    // Bông tuyết mềm
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (!prefersReduced) {
        f.y += f.speedY;
        f.x += Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;
      }
      if (f.y > height + 14) {
        Object.assign(f, createFlake(false));
      } else if (f.x < -14) {
        f.x = width + 10;
      } else if (f.x > width + 14) {
        f.x = -10;
      }

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 248, 236, ${f.opacity.toFixed(3)})`;
      ctx.fill();
    }

    // Hạt ánh vàng ấm bay nhẹ
    for (let i = 0; i < sparkles.length; i++) {
      const s = sparkles[i];
      if (!prefersReduced) {
        s.y += s.speedY;
        s.phase += s.pulseSpeed;
      }
      if (s.y < -12) {
        Object.assign(s, createSparkle(false));
      }
      const alpha = 0.14 + Math.max(0, Math.sin(s.phase)) * 0.42;
      const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3.2);
      grad.addColorStop(0, `rgba(252, 224, 150, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, "rgba(252, 224, 150, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  resize();
  renderFrame();

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (Math.abs(nextW - width) < 2 && Math.abs(nextH - height) < 120) return;
      resize();
      if (prefersReduced) renderFrame();
    }, 150);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !prefersReduced && !rafId) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });
})();
