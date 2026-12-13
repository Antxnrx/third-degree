"use client";

import { useEffect, useId, useRef, useState } from "react";

/** Feelings shown before the reveal depend only on the needle and on what the visitor does, never on the answer.
 *  guilty and smug: undercover. relieved and hurt: clean. */
export type Mood = "calm" | "curious" | "talking" | "nervous" | "scared" | "hopeful" | "guilty" | "smug" | "relieved" | "hurt";

const SLEEPY_AFTER = 9000;

/** The suspect. It has no mouth, so everything it feels is in its eyes, its lids and how it holds itself.
 *  `strain` is the real needle reading for the current word, from 0 (calm) to 1 (as high as any run we recorded). */
export function Blob({ mood, strain = 0, tint, size = 220, still = false }: { mood: Mood; strain?: number; tint: string; size?: number; still?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const id = useId();
  const [asleep, setAsleep] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, nap = window.setTimeout(() => setAsleep(true), SLEEPY_AFTER);
    const wake = () => { setAsleep(false); clearTimeout(nap); nap = window.setTimeout(() => setAsleep(true), SLEEPY_AFTER); };
    const look = (e: PointerEvent) => {
      wake();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const far = Math.hypot(dx, dy) || 1, pull = Math.min(1, far / 180);
        el.style.setProperty("--lx", `${((dx / far) * 6 * pull).toFixed(1)}px`);
        el.style.setProperty("--ly", `${((dy / far) * 7 * pull).toFixed(1)}px`);
      });
    };
    window.addEventListener("pointermove", look, { passive: true });
    window.addEventListener("keydown", wake);
    return () => { window.removeEventListener("pointermove", look); window.removeEventListener("keydown", wake); cancelAnimationFrame(frame); clearTimeout(nap); };
  }, [still]);

  const feeling = still ? "still" : mood === "talking" && strain > 0.45 ? "talking worried" : mood === "calm" && asleep ? "sleepy" : mood;
  return (
    <svg ref={ref} className={`blob ${feeling}`} viewBox="0 0 200 190" width={size} height={size * 0.95} aria-hidden="true"
      style={{ "--tint": tint, "--shake": `${(strain * 2.4).toFixed(2)}px`, "--squash": (strain * 0.07).toFixed(3) } as React.CSSProperties}>
      <ellipse className="shade" cx="100" cy="181" rx="58" ry="5" />
      <g className="pose">
        <g className="body">
          <path className="skin" d="M100 16C148 16 180 58 180 108C180 154 150 176 100 176C50 176 20 154 20 108C20 58 52 16 100 16Z" />
          {[74, 126].map((x, i) => (
            <g key={x} className="eye" style={{ transformOrigin: `${x}px 92px` }}>
              <clipPath id={`${id}${i}`}><ellipse cx={x} cy="92" rx="15.6" ry="19.6" /></clipPath>
              <g clipPath={`url(#${id}${i})`}>
                <ellipse cx={x} cy="92" rx="15" ry="19" className="white" />
                <g className="gaze"><circle cx={x} cy="92" r="8" className="pupil" style={{ transformOrigin: `${x}px 92px` }} /></g>
                <rect className={`skin lid ${i ? "right" : "left"}`} x={x - 34} y="28" width="68" height="44" style={{ transformOrigin: `${x}px 72px` }} />
                <ellipse className="skin cheek" cx={x} cy="134" rx="26" ry="22" />
              </g>
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}
