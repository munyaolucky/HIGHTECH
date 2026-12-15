import React, { useEffect, useRef } from "react";

export function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    type P = { x: number; y: number; vx: number; vy: number; life: number; color: string };
    let particles: P[] = [];
    let raf = 0;
    const colors = ["#F59E0B", "#EF4444", "#3B82F6", "#A855F7", "#22C55E"];
    const burst = () => {
      const x = Math.random() * canvas.width, y = Math.random() * canvas.height * 0.5;
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 40; i++) {
        const a = (Math.PI * 2 * i) / 40, sp = 1 + Math.random() * 3;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 60 + Math.random() * 30, color });
      }
    };
    burst();
    const timer = window.setInterval(burst, 2800);
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles = particles.filter((p) => p.life > 0);
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life -= 1;
        ctx.globalAlpha = Math.max(0, p.life / 90);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); window.clearInterval(timer); };
  }, []);
  return <canvas ref={ref} className="event-effect-canvas" aria-hidden="true" />;
}
export default Fireworks;
