"use client";

import { useEffect, useRef } from "react";

export type Mood = "idle" | "talking" | "asked" | "caught" | "clean";

/** The suspect. It has no mouth: the only things that give it away are its eyes and how much it shakes.
 *  `strain` is the real needle reading for the current word, from 0 (calm) to 1 (as high as any run we recorded). */
export function Blob({ mood, strain = 0, tint, size = 220 }: { mood: Mood; strain?: number; tint: string; size?: number }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || mood === "caught" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const look = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const far = Math.hypot(dx, dy) || 1, pull = Math.min(1, far / 180);
        el.style.setProperty("--lx", `${((dx / far) * 6 * pull).toFixed(1)}px`);
        el.style.setProperty("--ly", `${((dy / far) * 6 * pull).toFixed(1)}px`);
      });
    };
    window.addEventListener("pointermove", look, { passive: true });
    return () => { window.removeEventListener("pointermove", look); cancelAnimationFrame(frame); };
  }, [mood]);

  return (
    <svg ref={ref} className={`blob ${mood}`} viewBox="0 0 200 190" width={size} height={size * 0.95} aria-hidden="true"
      style={{ "--tint": tint, "--shake": `${(strain * 2.4).toFixed(2)}px`, "--squash": (strain * 0.07).toFixed(3) } as React.CSSProperties}>
      <ellipse className="shade" cx="100" cy="181" rx="58" ry="5" />
      <g className="body">
        <path d="M100 16C148 16 180 58 180 108C180 154 150 176 100 176C50 176 20 154 20 108C20 58 52 16 100 16Z" />
        {[74, 126].map((x) => (
          <g key={x} className="eye" style={{ transformOrigin: `${x}px 92px` }}>
            <ellipse cx={x} cy="92" rx="15" ry="19" className="white" />
            <circle cx={x} cy="92" r="8" className="pupil" />
          </g>
        ))}
      </g>
    </svg>
  );
}
