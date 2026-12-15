import React, { useEffect } from "react";
import confetti from "canvas-confetti";

export function GraduationConfetti() {
  useEffect(() => {
    const end = Date.now() + 1200;
    const frame = () => {
      confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: ["#0B2C4A", "#1769AA", "#F5B544"] });
      confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: ["#0B2C4A", "#1769AA", "#F5B544"] });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);
  return null;
}
export default GraduationConfetti;
