import React, { useEffect, useRef } from "react";

/**
 * Ultra-lightweight global snowfall canvas for all public pages.
 * Pre-renders radial snowflake sprites ONCE to offscreen canvases and stamps
 * them with drawImage() instead of creating gradients every frame (~25x faster
 * on laptops, tablets, and mobile devices).
 */
function makeFlakeSprite(rgb, size = 32) {
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const g = off.getContext("2d");
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  grad.addColorStop(0.42, `rgba(${rgb}, 0.65)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

const ChristmasSnowfall = ({ active = true, reducedMotion = false }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let animId = 0;
    let paused = document.hidden;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Pre-rendered sprites (zero per-frame gradient allocations!)
    const sprites = [
      makeFlakeSprite("245, 250, 255"), // pearl white
      makeFlakeSprite("148, 197, 240"), // icy blue (visible on white pages)
      makeFlakeSprite("212, 175, 100"), // subtle champagne gold
    ];

    const isMobile = width < 768;
    const flakeCount = reducedMotion ? 16 : isMobile ? 28 : 54;
    const sparkleCount = reducedMotion ? 0 : isMobile ? 4 : 7;

    const resetFlake = (f, randomY = false) => {
      const layer = Math.random();
      const pick = Math.random();
      f.spriteIdx = pick < 0.09 ? 2 : pick < 0.68 ? 1 : 0;
      f.layer = layer;
      f.x = Math.random() * width;
      f.y = randomY ? Math.random() * height : -14 - Math.random() * 40;
      f.size = (2.2 + layer * 5.2) * 2;
      f.speedY = 24 + layer * 62 + Math.random() * 14; // px/sec
      f.speedX = (Math.random() - 0.5) * 14;
      f.swayAmp = 6 + layer * 14;
      f.swayFreq = 0.55 + Math.random() * 0.65;
      f.phase = Math.random() * Math.PI * 2;
      f.alpha = 0.34 + layer * 0.42;
      return f;
    };

    const flakes = Array.from({ length: flakeCount }, () => resetFlake({}, true));

    const sparkles = Array.from({ length: sparkleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      life: Math.random() * Math.PI * 2,
      speed: 0.75 + Math.random() * 0.9,
      size: 4 + Math.random() * 4,
      isGold: Math.random() < 0.65,
    }));

    const drawSparkle = (s) => {
      const sin = Math.sin(s.life);
      if (sin <= 0.15) return;
      const alpha = sin * sin * sin * sin * 0.5;
      const len = s.size * (0.72 + 0.3 * sin);
      const w = len * 0.22;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.isGold ? "#d4af64" : "#7dd3fc";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - len);
      ctx.quadraticCurveTo(s.x + w, s.y - w, s.x + len, s.y);
      ctx.quadraticCurveTo(s.x + w, s.y + w, s.x, s.y + len);
      ctx.quadraticCurveTo(s.x - w, s.y + w, s.x - len, s.y);
      ctx.quadraticCurveTo(s.x - w, s.y - w, s.x, s.y - len);
      ctx.fill();
    };

    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);
      const wind = Math.sin(elapsed * 0.3) * 18 + 6;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!reducedMotion) {
          f.y += f.speedY * dt;
          f.x += (f.speedX + wind * (0.35 + f.layer * 0.65) + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp) * dt;
          if (f.y > height + 16) {
            resetFlake(f, false);
            continue;
          }
          if (f.x > width + 20) f.x = -16;
          else if (f.x < -20) f.x = width + 16;
        }
        ctx.globalAlpha = f.alpha;
        const half = f.size * 0.5;
        ctx.drawImage(sprites[f.spriteIdx], f.x - half, f.y - half, f.size, f.size);
      }

      if (sparkles.length) {
        for (let i = 0; i < sparkles.length; i++) {
          const s = sparkles[i];
          s.life += s.speed * dt;
          if (s.life > Math.PI) {
            s.life = -Math.random() * 2.2;
            s.x = Math.random() * width;
            s.y = Math.random() * height;
          }
          drawSparkle(s);
        }
      }
      ctx.globalAlpha = 1;

      if (!reducedMotion && !paused && active) {
        animId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused && !reducedMotion && active) {
        lastTime = performance.now();
        window.cancelAnimationFrame(animId);
        animId = window.requestAnimationFrame(renderFrame);
      }
    };

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);

    if (active) {
      renderFrame(performance.now());
    }

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [active, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className={`xmas-snow-canvas ${active ? "is-visible" : ""}`}
      aria-hidden="true"
    />
  );
};

export default ChristmasSnowfall;
