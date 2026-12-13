"use client";

type Line = "report" | "answer-0" | "answer-1" | "judge";
const ready = new Map<string, HTMLAudioElement>();
let current: HTMLAudioElement | null = null;

/** Starts fetching a line early, so it plays without a pause. */
export function prepare(suspect: number, line: Line): HTMLAudioElement {
  const src = `/api/voice/${suspect}/${line}`;
  let audio = ready.get(src);
  if (!audio) { audio = new Audio(src); audio.preload = "auto"; ready.set(src, audio); }
  return audio;
}

export function hush() { current?.pause(); current = null; }

/** Says a line. Resolves to the playing sound, or null if it cannot be played within five seconds. */
export async function say(suspect: number, line: Line): Promise<HTMLAudioElement | null> {
  hush();
  const audio = prepare(suspect, line);
  current = audio;
  audio.currentTime = 0;
  const late = new Promise<false>((done) => setTimeout(() => done(false), 5000));
  const ok = await Promise.race([audio.play().then(() => true, () => false), late]);
  if (ok && current === audio) return audio;
  if (!ok) { audio.pause(); ready.delete(`/api/voice/${suspect}/${line}`); }
  return null;
}
