"use client";

import { useEffect, useRef } from "react";

const SEEN = 70, W = 1200, H = 200, MID = 130;

/** Real needle readings, one word at a time, drawn as if the machine were running now. */
export function LiveTrace({ words, scale }: { words: [string, number][]; scale: number }) {
  const line = useRef<SVGPolylineElement>(null), tip = useRef<SVGLineElement>(null), word = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const y = (i: number) => MID - Math.max(-0.7, Math.min(1.25, words[((i % words.length) + words.length) % words.length][1] / scale)) * 92;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (at: number) => {
      const whole = Math.floor(at), part = at - whole, step = W / SEEN, points: string[] = [];
      for (let k = 0; k <= SEEN; k++) points.push(`${((k - part) * step).toFixed(1)},${y(whole - SEEN + k).toFixed(1)}`);
      const now = y(whole) + (y(whole + 1) - y(whole)) * part;
      points[SEEN] = `${((SEEN - part) * step).toFixed(1)},${y(whole).toFixed(1)}`;
      points.push(`${W},${now.toFixed(1)}`);
      line.current?.setAttribute("points", points.join(" "));
      tip.current?.setAttribute("y1", String(now - 9)); tip.current?.setAttribute("y2", String(now + 9));
      if (word.current) {
        word.current.textContent = words[whole % words.length][0].trim() || " ";
        word.current.style.top = `${Math.max(0, (now / H) * 100 - 26)}%`;
      }
    };
    if (calm) { draw(SEEN); return; }
    let frame = 0;
    const began = performance.now();
    const run = (t: number) => { draw(SEEN + (t - began) / 170); frame = requestAnimationFrame(run); };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [words, scale]);

  return (
    <div className="trace">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="A moving line of real needle readings, spiking as the AI speaks">
        <line x1="0" x2={W} y1={MID} y2={MID} className="rest" />
        <polyline ref={line} className="pen" />
        <line ref={tip} x1={W} x2={W} y1={MID - 9} y2={MID + 9} className="tip" />
      </svg>
      <span ref={word} aria-hidden="true" />
    </div>
  );
}
