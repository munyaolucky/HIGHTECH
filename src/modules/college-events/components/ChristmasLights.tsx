import React from "react";

const COLORS = ["#EF4444", "#F59E0B", "#22C55E", "#3B82F6", "#A855F7"];

export function ChristmasLights() {
  const bulbs = Array.from({ length: 48 }, (_, i) => i);
  return (
    <div className="christmas-lights" aria-hidden="true">
      {bulbs.map((i) => (
        <span key={i} className="christmas-lights__bulb" style={{ backgroundColor: COLORS[i % COLORS.length], animationDelay: `${(i % 8) * 0.15}s` }} />
      ))}
    </div>
  );
}
export default ChristmasLights;
