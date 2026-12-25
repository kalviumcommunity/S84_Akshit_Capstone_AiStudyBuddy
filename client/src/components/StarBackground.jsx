import { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import './StarBackground.css';

function StarBackground() {
  const { isDarkMode } = useTheme();
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Dark mode subtle ambient graphite/dust particles
    const starCount = 90;
    const stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.1 + 0.4,
      baseAlpha: Math.random() * 0.4 + 0.15,
      twinkleSpeed: Math.random() * 0.015 + 0.005,
      phase: Math.random() * Math.PI * 2,
      vx: (Math.random() - 0.5) * 0.08,
      vy: (Math.random() - 0.5) * 0.08,
    }));

    // Light mode subtle warm paper flecks / motes
    const paperFlecks = Array.from({ length: 30 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.5 + 0.8,
      baseAlpha: Math.random() * 0.2 + 0.05,
      vx: (Math.random() - 0.5) * 0.1,
      vy: (Math.random() - 0.5) * 0.1,
      phase: Math.random() * Math.PI * 2,
    }));

    let time = 0;

    const render = () => {
      time += 0.012;
      ctx.clearRect(0, 0, width, height);

      if (isDarkMode) {
        // Deep Warm Espresso Subtle Ambient Gradient
        const g1 = ctx.createRadialGradient(width * 0.3, height * 0.2, 0, width * 0.3, height * 0.2, width * 0.7);
        g1.addColorStop(0, 'rgba(45, 37, 30, 0.45)');
        g1.addColorStop(0.7, 'rgba(32, 28, 23, 0.2)');
        g1.addColorStop(1, 'rgba(26, 24, 21, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, width, height);

        // Soft Warm Ambient Stars
        stars.forEach((star) => {
          star.x += star.vx;
          star.y += star.vy;
          if (star.x < 0) star.x = width;
          if (star.x > width) star.x = 0;
          if (star.y < 0) star.y = height;
          if (star.y > height) star.y = 0;

          const twinkle = Math.sin(time * star.twinkleSpeed * 100 + star.phase);
          const alpha = Math.max(0.06, star.baseAlpha + twinkle * 0.18);

          ctx.beginPath();
          ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(250, 249, 246, ${alpha})`;
          ctx.fill();
        });
      } else {
        // Light Mode: Warm Parchment Ambient Glow
        const gLight = ctx.createRadialGradient(width * 0.5, height * 0.25, 0, width * 0.5, height * 0.25, width * 0.7);
        gLight.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
        gLight.addColorStop(0.6, 'rgba(242, 239, 233, 0.2)');
        gLight.addColorStop(1, 'rgba(242, 239, 233, 0)');
        ctx.fillStyle = gLight;
        ctx.fillRect(0, 0, width, height);

        // Soft graphite dust motes
        paperFlecks.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;

          const pulse = Math.sin(time + p.phase) * 0.08 + p.baseAlpha;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(74, 63, 53, ${Math.max(0.03, pulse)})`;
          ctx.fill();
        });
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
    };
  }, [isDarkMode]);

  return (
    <div className="ambient-background-wrapper">
      <div className={`ambient-grid-overlay ${isDarkMode ? 'dark' : 'light'}`} />
      <canvas ref={canvasRef} className="star-background" />
    </div>
  );
}

export default StarBackground;
