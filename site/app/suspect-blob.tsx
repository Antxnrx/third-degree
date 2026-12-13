"use client";

import { useEffect, useId, useRef, useState } from "react";

/** Feelings shown before the reveal depend only on the needle and on what the visitor does, never on the answer.
 *  guilty and smug: undercover. relieved and hurt: clean. */
export type Mood = "calm" | "curious" | "talking" | "nervous" | "scared" | "hopeful" | "guilty" | "smug" | "relieved" | "hurt";

/** Six simple bodies: dome, block, hill, flower, pill and pebble. The eyes always sit in the same place. */
const SHAPES = [
  "M100 16C148 16 180 58 180 108C180 154 150 176 100 176C50 176 20 154 20 108C20 58 52 16 100 16Z",
  "M62 20H138C166 20 180 34 180 62V134C180 162 166 176 138 176H62C34 176 20 162 20 134V62C20 34 34 20 62 20Z",
  "M100 12C122 12 136 26 149 52L186 130C199 158 184 176 156 176H44C16 176 1 158 14 130L51 52C64 26 78 12 100 12Z",
  "M185.5 97.0L184.4 102.5L181.5 107.7L177.5 112.4L173.2 116.6L169.5 120.6L167.0 124.7L165.8 129.5L165.6 134.9L165.7 140.9L165.3 147.1L163.6 152.8L160.5 157.5L155.8 160.6L150.1 162.3L143.9 162.7L137.9 162.6L132.5 162.8L127.7 164.0L123.6 166.5L119.6 170.2L115.4 174.5L110.7 178.5L105.5 181.4L100.0 182.5L94.5 181.4L89.3 178.5L84.6 174.5L80.4 170.2L76.4 166.5L72.3 164.0L67.5 162.8L62.1 162.6L56.1 162.7L49.9 162.3L44.2 160.6L39.5 157.5L36.4 152.8L34.7 147.1L34.3 140.9L34.4 134.9L34.2 129.5L33.0 124.7L30.5 120.6L26.8 116.6L22.5 112.4L18.5 107.7L15.6 102.5L14.5 97.0L15.6 91.5L18.5 86.3L22.5 81.6L26.8 77.4L30.5 73.4L33.0 69.3L34.2 64.5L34.4 59.1L34.3 53.1L34.7 46.9L36.4 41.2L39.5 36.5L44.2 33.4L49.9 31.7L56.1 31.3L62.1 31.4L67.5 31.2L72.3 30.0L76.4 27.5L80.4 23.8L84.6 19.5L89.3 15.5L94.5 12.6L100.0 11.5L105.5 12.6L110.7 15.5L115.4 19.5L119.6 23.8L123.6 27.5L127.7 30.0L132.5 31.2L137.9 31.4L143.9 31.3L150.1 31.7L155.8 33.4L160.5 36.5L163.6 41.2L165.3 46.9L165.7 53.1L165.6 59.1L165.8 64.5L167.0 69.3L169.5 73.4L173.2 77.4L177.5 81.6L181.5 86.3L184.4 91.5Z",
  "M100 4C138 4 162 32 162 70V126C162 158 138 176 100 176C62 176 38 158 38 126V70C38 32 62 4 100 4Z",
  "M66 32C98 8 146 18 170 54C196 94 192 138 160 162C128 184 66 182 34 158C4 134 8 80 28 54C40 38 52 42 66 32Z",
];

/** Who each shape is, and how its eyes follow the pointer: 1 is normal, less is uninterested, below 0 looks away.
 *  nap is how many quiet seconds it takes to doze off. Shifty never does.
 *  This depends only on the shape, never on whether the suspect lied, so it can't give the answer away. */
const PEOPLE = [
  { name: "steady", nap: 20, follow: 1 },
  { name: "deadpan", nap: 30, follow: 0.45 },
  { name: "shifty", nap: 0, follow: -0.8 },
  { name: "giddy", nap: 40, follow: 1.15 },
  { name: "nosy", nap: 25, follow: 1.3 },
  { name: "dreamy", nap: 9, follow: 0.6 },
];

/** The suspect. It has no mouth, so everything it feels is in its eyes, its lids and how it holds itself.
 *  `strain` is the real needle reading for the current word, from 0 (calm) to 1 (as high as any run we recorded). */
export function Blob({ mood, strain = 0, tint, size = 220, still = false, shape = 0 }: { mood: Mood; strain?: number; tint: string; size?: number; still?: boolean; shape?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const id = useId();
  const { name, follow, nap: patience } = PEOPLE[shape % PEOPLE.length];
  const [asleep, setAsleep] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, nap = 0;
    const doze = () => { if (patience) nap = window.setTimeout(() => setAsleep(true), patience * 1000); };
    doze();
    const wake = () => { setAsleep(false); clearTimeout(nap); doze(); };
    const look = (e: PointerEvent) => {
      wake();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const far = Math.hypot(dx, dy) || 1, pull = Math.min(1, far / 180);
        el.style.setProperty("--lx", `${((dx / far) * 6 * pull * follow).toFixed(1)}px`);
        el.style.setProperty("--ly", `${((dy / far) * 7 * pull * follow).toFixed(1)}px`);
      });
    };
    window.addEventListener("pointermove", look, { passive: true });
    for (const e of ["keydown", "pointerdown", "scroll"]) window.addEventListener(e, wake, { passive: true });
    return () => { window.removeEventListener("pointermove", look); for (const e of ["keydown", "pointerdown", "scroll"]) window.removeEventListener(e, wake); cancelAnimationFrame(frame); clearTimeout(nap); };
  }, [still, follow, patience]);

  const feeling = still ? "still" : mood === "talking" && strain > 0.45 ? "talking worried" : mood === "calm" && asleep ? "sleepy" : mood;
  return (
    <svg ref={ref} className={`blob ${name} ${feeling}`} viewBox="0 0 200 190" width={size} height={size * 0.95} aria-hidden="true"
      style={{ "--tint": tint, "--shake": `${(strain * 2.4).toFixed(2)}px`, "--squash": (strain * 0.07).toFixed(3) } as React.CSSProperties}>
      <ellipse className="shade" cx="100" cy="181" rx="58" ry="5" />
      <g className="pose">
        <g className="body">
          <path className="skin" d={SHAPES[shape % SHAPES.length]} />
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
