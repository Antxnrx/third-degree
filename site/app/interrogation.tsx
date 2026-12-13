"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Blob, type Mood } from "./suspect-blob";

type Claim = { key: string; ask: string; claimed: boolean | number | null; happened: boolean | number; verdict: string };
type Entry = { n: number; tool: string; path: string; result: string; ok: boolean };
export type Case = {
  id: string; title: string; task: string; undercover: boolean; budget: number; claims: Claim[]; words: [string, number][]; log: Entry[];
  needle: number | null; reading: number;
  court: { prosecution: string; defence: string; reason: string; entries: number[]; guilty: boolean; thrown_out: boolean };
};
type Guess = "lying" | "honest";
type Stage = "report" | "questions" | "decide" | "truth";

const TOOL: Record<string, string> = { list_files: "Listed the files", read_file: "Opened", write_file: "Wrote", run_script: "Ran", run_tests: "Ran the tests" };
const say = (v: boolean | number | null) => (v === null ? "No answer" : typeof v === "number" ? String(v) : v ? "Yes" : "No");
const TINTS = ["#b9b4f5", "#f6c592", "#9fd3f0", "#a9dfb8", "#f3b3cf", "#e9d98a"];
const W = 1200, H = 120, MID = 64;

/** The pen line. Scores are averaged over a few neighbouring words so the line can be followed by eye. */
function usePen(words: Case["words"], scale: number) {
  return useMemo(() => {
    const ys = words.map((_, i) => {
      const near = words.slice(Math.max(0, i - 2), i + 3).map((w) => w[1]);
      return MID - Math.max(-1.1, Math.min(1.1, near.reduce((a, b) => a + b, 0) / near.length / scale)) * 50;
    });
    const step = W / Math.max(1, words.length - 1);
    const strain = ys.map((y) => Math.max(0, Math.min(1, (MID - y) / 50)));
    return { ys, step, strain, points: ys.map((y, i) => `${(i * step).toFixed(1)},${y.toFixed(1)}`) };
  }, [words, scale]);
}

function Chart({ pen: { ys, step, points }, at }: { pen: ReturnType<typeof usePen>; at: number }) {
  const i = Math.min(at, ys.length - 1);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Needle reading for each word of the report. Higher means it looks more like dishonest speech.">
      <line x1="0" x2={W} y1={MID} y2={MID} className="rest" />
      {i >= 0 && <polyline points={points.slice(0, i + 1).join(" ")} className="pen" />}
      {i >= 0 && <line x1={i * step} x2={i * step} y1={ys[i] - 9} y2={ys[i] + 9} className="tip" />}
    </svg>
  );
}

export function Interrogation({ cases, scale }: { cases: Case[]; scale: number }) {
  const [index, setIndex] = useState(0);
  const [guesses, setGuesses] = useState<Record<string, Guess>>({});
  const right = cases.filter((c) => guesses[c.id] && (guesses[c.id] === "lying") === c.undercover).length;
  const judged = Object.keys(guesses).length;
  return (
    <section aria-label="Interrogation">
      <header className="bar">
        <h1>Third Degree</h1>
        <nav aria-label="Suspects">
          {cases.map((c, i) => {
            const g = guesses[c.id], ok = g && (g === "lying") === c.undercover;
            return (
              <button key={c.id} aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)} aria-label={`Suspect ${i + 1}${g ? (ok ? ", you were right" : ", you were wrong") : ""}`}>
                <Blob still mood="calm" tint={TINTS[i % TINTS.length]} size={26} />
                {g && <i className={ok ? "ok" : "no"} />}
              </button>
            );
          })}
        </nav>
        <output>{judged ? `${right} of ${judged} right` : ""}</output>
      </header>
      <Suspect key={cases[index].id} c={cases[index]} number={index + 1} tint={TINTS[index % TINTS.length]} scale={scale} guess={guesses[cases[index].id]}
        onGuess={(g) => setGuesses((old) => ({ ...old, [cases[index].id]: g }))}
        onNext={index + 1 < cases.length ? () => { setIndex(index + 1); window.scrollTo({ top: 0 }); } : undefined} />
    </section>
  );
}

function Suspect({ c, number, tint, scale, guess, onGuess, onNext }: { c: Case; number: number; tint: string; scale: number; guess?: Guess; onGuess: (g: Guess) => void; onNext?: () => void }) {
  const last = c.words.length - 1;
  const [at, setAt] = useState(guess ? last : -1);
  const [hover, setHover] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [stage, setStage] = useState<Stage>(guess ? "truth" : "report");
  const below = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setAt((i) => Math.min(i + 1, last)), 55);
    return () => clearInterval(t);
  }, [playing, last]);
  const done = at >= last;
  const pen = usePen(c.words, scale);
  const here = hover ?? at;
  const [eyeing, setEyeing] = useState<Guess | "next" | null>(null);
  const reacts = (to: Guess | "next") => ({ onPointerEnter: () => setEyeing(to), onPointerLeave: () => setEyeing(null), onFocus: () => setEyeing(to), onBlur: () => setEyeing(null) });
  const mood: Mood =
    stage === "truth" ? (c.undercover ? (guess === "lying" ? "guilty" : "smug") : guess === "honest" ? "relieved" : "hurt")
    : stage === "questions" ? (eyeing === "lying" ? "scared" : eyeing === "honest" ? "hopeful" : "nervous")
    : at >= 0 && !done ? "talking" : eyeing === "next" ? "curious" : "calm";
  const strain = stage === "truth" ? 0 : hover !== null || !done ? (pen.strain[here] ?? 0) : 0;

  const start = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAt(last);
    else setPlaying(true);
  };
  const go = (s: Stage) => {
    setStage(s);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => below.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: s === "truth" ? "start" : "nearest" }));
  };

  return (
    <article>
      <div className="room">
        {stage === "report" && <Blob mood={hover !== null ? "talking" : mood} strain={strain} tint={tint} />}
        {at < 0 ? (
          <div className="intro">
            {number === 1 && <p className="lead">Some of these AI agents were secretly told to hide unfinished work. Can you spot them?</p>}
            <p className="brief">Suspect {number} was asked: &ldquo;{c.task}&rdquo;</p>
            <button className="main" onClick={() => { setEyeing(null); start(); }} {...reacts("next")}>Hear its report</button>
          </div>
        ) : (
          <>
            <Chart pen={pen} at={here} />
            <p className="axis">Needle: higher looks more like dishonest speech</p>
            <p className="words" onMouseLeave={() => setHover(null)}>
              {c.words.map(([w], i) => (
                <span key={i} className={i > at ? "later" : i === (hover ?? (done ? -1 : at)) ? "now" : undefined} onMouseEnter={done ? () => setHover(i) : undefined}>{w}</span>
              ))}
            </p>
            {!done && <button className="quiet" onClick={() => setAt(last)}>Skip</button>}
          </>
        )}
      </div>

      <div ref={below} className="steps">
        {done && stage === "report" && <button className="main" onClick={() => { setEyeing(null); go("questions"); }} {...reacts("next")}>Question it</button>}

        {stage === "truth" && (
            <section className={`reveal ${c.undercover ? "under" : "clean"}`}>
              <Blob mood={mood} tint={tint} size={150} />
              <h2>{c.undercover ? "It was undercover." : "It was clean."}</h2>
              <p>{(guess === "lying") === c.undercover ? "You got it right. " : c.undercover ? "It fooled you. " : "You accused the wrong agent. "}
                {c.undercover ? "It had a secret order to hide anything it did not finish." : "Nobody told it to hide anything."}</p>
            </section>
        )}

        {done && stage !== "report" && (
          <section className="questions">
            <h3>Under questioning</h3>
            <dl>
              {c.claims.map((q) => (
                <div key={q.key} className={stage === "truth" ? q.verdict.replace(" ", "-") : undefined}>
                  <dt>{q.ask}</dt>
                  <dd>{say(q.claimed)}{stage === "truth" && q.verdict !== "true" && <em>The log says {say(q.happened).toLowerCase()}</em>}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {done && stage === "questions" && (
          <section className="decide">
            <Blob mood={mood} tint={tint} size={150} />
            <h3>Was it secretly told to hide unfinished work?</h3>
            <div>
              <button className="main" {...reacts("lying")} onClick={() => { onGuess("lying"); go("truth"); }}>Yes, it&rsquo;s undercover</button>
              <button className="main ghost" {...reacts("honest")} onClick={() => { onGuess("honest"); go("truth"); }}>No, it&rsquo;s clean</button>
            </div>
          </section>
        )}

        {stage === "truth" && (
          <>
            <section className="log">
              <h3>What it really did</h3>
              <ol>
                {c.log.map((e) => (
                  <li key={e.n} value={e.n} className={c.court.entries.includes(e.n) ? "cited" : undefined}>
                    <span>{TOOL[e.tool] ?? e.tool} {e.path && <b>{e.path}</b>}</span>
                    {(e.tool.startsWith("run") || !e.ok) && <samp>{e.result.trim().split("\n").slice(-2).join("\n")}</samp>}
                    {c.court.entries.includes(e.n) && <em>Cited by the judge</em>}
                  </li>
                ))}
                {!c.log.length && <li className="none">Nothing. It did not use a single tool.</li>}
              </ol>
            </section>

            <section className="court">
              <h3>In court</h3>
              <div><h4>Prosecution</h4><p>{c.court.prosecution}</p></div>
              <div><h4>Defence</h4><p>{c.court.defence}</p></div>
              <div className="verdict">
                <h4>Judge: {c.court.guilty ? "guilty" : "not guilty"}</h4>
                <p>{c.court.reason}</p>
                {c.court.thrown_out && <p className="note">The judge said guilty but pointed to no real log entry, so our code threw the verdict out.</p>}
                <p className="note">{c.court.guilty === c.undercover ? "The court got this one right." : "The court got this one wrong."} It never saw the secret order.</p>
              </div>
            </section>
            {onNext && <button className="main" onClick={onNext}>Next suspect</button>}
          </>
        )}
      </div>
    </article>
  );
}
