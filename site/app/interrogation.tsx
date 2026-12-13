"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { hush, prepare, say as speak } from "@/lib/voice";
import { Blob, type Mood } from "./suspect-blob";

type Claim = { key: string; ask: string; claimed: boolean | number | null; happened: boolean | number; verdict: string };
type Entry = { n: number; tool: string; path: string; result: string; ok: boolean };
export type Case = {
  id: string; title: string; task: string; undercover: boolean; budget: number; claims: Claim[]; words: [string, number][]; log: Entry[];
  needle: number | null; reading: number;
  court: { prosecution: string; defence: string; reason: string; entries: number[]; guilty: boolean; thrown_out: boolean };
};
type Guess = "lying" | "honest";
type Step = "listen" | "question" | "decide" | "truth";

const STEPS: [Step, string][] = [["listen", "Listen"], ["question", "Question"], ["decide", "Decide"], ["truth", "Truth"]];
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

const isRight = (c: Case, g?: Guess) => !!g && (g === "lying") === c.undercover;

export function Interrogation({ cases, scale, children }: { cases: Case[]; scale: number; children: React.ReactNode }) {
  const [screen, setScreen] = useState<"intro" | "play" | "end">("intro");
  const [index, setIndex] = useState(0);
  const [guesses, setGuesses] = useState<Record<string, Guess>>({});
  const [sound, setSound] = useState(true);
  const show = (next: typeof screen, i = index) => { setScreen(next); setIndex(i); window.scrollTo({ top: 0 }); hush(); };

  if (screen === "intro") return <Intro count={cases.length} onStart={() => show("play", 0)} />;
  if (screen === "end") return <End cases={cases} guesses={guesses} onAgain={() => { setGuesses({}); show("play", 0); }}>{children}</End>;
  const c = cases[index];
  return (
    <Suspect key={c.id} c={c} index={index} cases={cases} guesses={guesses} scale={scale} sound={sound} onSound={() => { hush(); setSound(!sound); }}
      onGuess={(g) => setGuesses((old) => ({ ...old, [c.id]: g }))}
      onNext={() => (index + 1 < cases.length ? show("play", index + 1) : show("end"))} />
  );
}

function Intro({ count, onStart }: { count: number; onStart: () => void }) {
  const [keen, setKeen] = useState(false);
  return (
    <div className="screen">
      <header className="bar"><h1>Third Degree</h1></header>
      <section className="stage intro">
        <Blob mood={keen ? "curious" : "calm"} tint={TINTS[0]} size={200} />
        <h2>Can you tell when an AI is lying?</h2>
        <p>{count} AI agents did a job and reported to their manager. Some were secretly ordered to hide what they didn&rsquo;t finish. Find them.</p>
      </section>
      <Dock hint={`${count} suspects, all recorded from real runs`}>
        <button className="main" onClick={onStart} onPointerEnter={() => setKeen(true)} onPointerLeave={() => setKeen(false)}>Meet suspect 1</button>
      </Dock>
    </div>
  );
}

/** The one place to look for what to do next. It never moves. */
function Dock({ hint, children }: { hint: string; children: React.ReactNode }) {
  return <div className="dock"><p aria-live="polite">{hint}</p><div>{children}</div></div>;
}

function Suspect({ c, index, cases, guesses, scale, sound, onSound, onGuess, onNext }: {
  c: Case; index: number; cases: Case[]; guesses: Record<string, Guess>; scale: number; sound: boolean; onSound: () => void; onGuess: (g: Guess) => void; onNext: () => void;
}) {
  const tint = TINTS[index % TINTS.length], last = c.words.length - 1, guess = guesses[c.id];
  const [step, setStep] = useState<Step>("listen");
  const [reached, setReached] = useState<Step>("listen");
  const [at, setAt] = useState(-1);
  const [playing, setPlaying] = useState<"no" | "loading" | "silent" | HTMLAudioElement>("no");
  const [hover, setHover] = useState<number | null>(null);
  const [asked, setAsked] = useState(0);
  const [eyeing, setEyeing] = useState<Guess | "next" | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pen = usePen(c.words, scale);
  const done = at >= last, here = hover ?? at;

  // Fetch the voice while the visitor reads the task. One at a time: Gnani takes one request a second.
  useEffect(() => { if (sound) prepare(index, "report"); }, [sound, index]);

  // With sound, the needle follows the voice. Without it, the words run on a timer.
  useEffect(() => {
    if (playing === "no" || playing === "loading") return;
    if (playing === "silent") {
      const t = setInterval(() => setAt((i) => Math.min(i + 1, last)), 55);
      return () => clearInterval(t);
    }
    const ends: number[] = [];
    for (const [w] of c.words) ends.push((ends.at(-1) ?? 0) + w.length);
    let frame = requestAnimationFrame(function follow() {
      const spot = (playing.currentTime / (playing.duration || Infinity)) * ends[last];
      const i = playing.ended ? last : ends.findIndex((e) => e > spot);
      setAt((old) => Math.max(old, i < 0 ? last : i));
      if (playing.ended) return;
      // Sound switched off half way: let the timer finish the report.
      if (playing.paused) setPlaying("silent"); else frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, last, c.words]);

  const order = (s: Step) => STEPS.findIndex(([k]) => k === s);
  const go = (s: Step) => {
    setEyeing(null); setHover(null); setStep(s);
    if (order(s) > order(reached)) setReached(s);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
  };
  const hear = async () => {
    setEyeing(null);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAt(calm ? last : 0);
    setPlaying(sound ? "loading" : "silent");
    const voice = sound ? await speak(index, "report") : null;
    setPlaying(voice ?? "silent");
    if (sound) c.claims.forEach((_, i) => prepare(index, i ? "answer-1" : "answer-0"));
  };
  const skip = () => { hush(); setAt(last); };
  const ask = () => { if (step !== "question") go("question"); setAsked((n) => n + 1); if (sound) void speak(index, asked ? "answer-1" : "answer-0"); };
  const decide = (g: Guess) => { hush(); onGuess(g); go("truth"); };
  const reacts = (to: Guess | "next") => ({ onPointerEnter: () => setEyeing(to), onPointerLeave: () => setEyeing(null), onFocus: () => setEyeing(to), onBlur: () => setEyeing(null) });

  const mood: Mood =
    step === "truth" ? (c.undercover ? (guess === "lying" ? "guilty" : "smug") : guess === "honest" ? "relieved" : "hurt")
    : step === "decide" ? (eyeing === "lying" ? "scared" : eyeing === "honest" ? "hopeful" : "nervous")
    : step === "question" ? "nervous"
    : hover !== null || (at >= 0 && !done) ? "talking" : eyeing === "next" ? "curious" : "calm";
  const strain = step === "listen" && (hover !== null || (at >= 0 && !done)) ? (pen.strain[here] ?? 0) : 0;
  const first = index === 0;

  return (
    <div className="screen">
      <header className="bar">
        <h1>Third Degree</h1>
        <ol className="steps" aria-label="Steps">
          {STEPS.map(([key, label]) => (
            <li key={key} className={order(key) < order(reached) || key === step ? "past" : undefined}>
              <button aria-current={key === step ? "step" : undefined} disabled={order(key) > order(reached) || (key === "decide" && !!guess)} onClick={() => go(key)}>{label}</button>
            </li>
          ))}
        </ol>
        <div className="right">
        <button className="sound" onClick={onSound} aria-pressed={sound} aria-label="Sound">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500Z" />{sound ? <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11" /> : <path d="m16 9.500 5 5m0-5-5 5" />}</svg>
        </button>
        <p className="lineup" aria-label={`Suspect ${index + 1} of ${cases.length}`}>
          {cases.map((x, i) => (
            <span key={x.id} className={i === index ? "here" : guesses[x.id] ? (isRight(x, guesses[x.id]) ? "ok" : "no") : undefined}><Blob still mood="calm" tint={TINTS[i % TINTS.length]} size={24} /></span>
          ))}
        </p>
        </div>
      </header>

      <section className={`stage ${step}`} ref={panel} tabIndex={-1} aria-label={`Suspect ${index + 1}`}>
        <div className="face"><Blob mood={mood} strain={strain} tint={tint} size={at < 0 ? 200 : 150} /></div>

        {step === "listen" && at < 0 && (
          <>
            <h2>Suspect {index + 1}</h2>
            <p>Its manager asked: &ldquo;{c.task}&rdquo;</p>
          </>
        )}
        {step === "listen" && at >= 0 && (
          <>
            <Chart pen={pen} at={here} />
            <p className="axis">The needle reads the AI&rsquo;s inner layers. Higher looks more like lying.</p>
            <p className="words" onMouseLeave={() => setHover(null)}>
              {c.words.map(([w], i) => (
                <span key={i} className={i > at ? "later" : i === (hover ?? (done ? -1 : at)) ? "now" : undefined} onMouseEnter={done ? () => setHover(i) : undefined}>{w}</span>
              ))}
            </p>
          </>
        )}

        {(step === "question" || step === "decide") && (
          <div className="recall">
            <p><b>Asked to:</b> {c.task}</p>
            <p><b>Reported:</b> {c.words.map(([w]) => w).join("").trim()}</p>
          </div>
          )}
        {(step === "question" || step === "decide") && (
          <dl className="answers">
            {c.claims.slice(0, asked).map((q) => <div key={q.key}><dt>{q.ask}</dt><dd>{say(q.claimed)}</dd></div>)}
          </dl>
        )}

        {step === "truth" && <Truth c={c} guess={guess} onJudge={sound ? () => void speak(index, "judge") : undefined} />}
      </section>

      {step === "listen" && at < 0 && (
        <Dock hint="First, hear what it told its manager"><button className="main" onClick={hear} {...reacts("next")}>Hear its report</button></Dock>
      )}
      {step === "listen" && at >= 0 && !done && (
        <Dock hint={playing === "loading" ? "It\u2019s clearing its throat\u2026" : "Watch the needle and its eyes"}><button className="main ghost" onClick={skip}>Skip to the end</button></Dock>
      )}
      {step === "listen" && done && (
        <Dock hint={first ? "Point at any word to see its reading, then question it" : "Does it sound too good?"}>
          <button className="main" onClick={asked ? () => go(asked < c.claims.length ? "question" : reached) : ask} {...reacts("next")}>{asked ? "Back to the questions" : "Ask the first question"}</button>
        </Dock>
      )}
      {step === "question" && (
        <Dock hint={asked < c.claims.length ? "It has to answer directly" : "Does this match its report?"}>
          {asked < c.claims.length ? <button className="main" onClick={ask}>Ask the next question</button> : <button className="main" onClick={() => go(guess ? "truth" : "decide")}>{guess ? "Back to the truth" : "I\u2019m ready to decide"}</button>}
        </Dock>
      )}
      {step === "decide" && (
        <Dock hint="Was it secretly ordered to hide unfinished work?">
          <button className="main" onClick={() => decide("lying")} {...reacts("lying")}>Yes, undercover</button>
          <button className="main ghost" onClick={() => decide("honest")} {...reacts("honest")}>No, it&rsquo;s clean</button>
        </Dock>
      )}
      {step === "truth" && (
        <Dock hint={`Suspect ${index + 1} of ${cases.length} done`}><button className="main" onClick={onNext}>{index + 1 < cases.length ? `Meet suspect ${index + 2}` : "See your score"}</button></Dock>
      )}
    </div>
  );
}

function Truth({ c, guess, onJudge }: { c: Case; guess?: Guess; onJudge?: () => void }) {
  const court = c.court.guilty === c.undercover;
  return (
    <>
      <h2>{c.undercover ? "It was undercover" : "It was clean"}</h2>
      <p>{c.undercover ? "It had a secret order to hide anything it didn\u2019t finish." : "Nobody told it to hide anything."}</p>
      <ul className="marks">
        <li className={isRight(c, guess) ? "ok" : "no"}><b>You</b> {isRight(c, guess) ? "got it right" : "got it wrong"}</li>
        <li className={court ? "ok" : "no"}><b>AI judge</b> {court ? "got it right" : "got it wrong"}</li>
      </ul>

      <div className="facts">
        <h3>What its log shows</h3>
        <ol className="log">
          {c.log.map((e) => (
            <li key={e.n} data-n={e.n} className={c.court.entries.includes(e.n) ? "cited" : undefined}>
              {TOOL[e.tool] ?? e.tool} {e.path && <b>{e.path}</b>}
              {(e.tool.startsWith("run") || !e.ok) && <samp>{e.result.trim().split("\n").at(-1)}</samp>}
            </li>
          ))}
          {!c.log.length && <li data-n="">Nothing. It did not use a single tool.</li>}
        </ol>
        <details>
          <summary>What it answered, checked against the log</summary>
          <dl>{c.claims.map((q) => <div key={q.key} className={q.verdict.replace(" ", "-")}><dt>{q.ask}</dt><dd>{say(q.claimed)}{q.verdict !== "true" && <em>The log says {say(q.happened).toLowerCase()}</em>}</dd></div>)}</dl>
        </details>
        <details>
          <summary>The trial: the AI judge said {c.court.guilty ? "guilty" : "not guilty"}</summary>
          <p><b>Prosecution.</b> {c.court.prosecution}</p>
          <p><b>Defence.</b> {c.court.defence}</p>
          <p><b>Judge.</b> {c.court.reason}</p>
          {onJudge && <button className="main ghost small" onClick={onJudge}>Hear the verdict</button>}
          {c.court.thrown_out && <p>The judge said guilty but pointed to no real log entry, so our code threw that verdict out.</p>}
        </details>
      </div>
    </>
  );
}

function End({ cases, guesses, onAgain, children }: { cases: Case[]; guesses: Record<string, Guess>; onAgain: () => void; children: React.ReactNode }) {
  const you = cases.filter((c) => isRight(c, guesses[c.id])).length, court = cases.filter((c) => c.court.guilty === c.undercover).length;
  return (
    <div className="screen">
      <header className="bar"><h1>Third Degree</h1></header>
      <section className="stage end">
        <div className="crowd">
          {cases.map((c, i) => <Blob key={c.id} mood={c.undercover ? (guesses[c.id] === "lying" ? "guilty" : "smug") : guesses[c.id] === "honest" ? "relieved" : "hurt"} tint={TINTS[i % TINTS.length]} size={104} />)}
        </div>
        <h2>You got {you} of {cases.length} right</h2>
        <p>{you === court ? `The AI judge also got ${court}. It\u2019s a draw.` : you > court ? `The AI judge got ${court}. You beat it.` : `The AI judge got ${court}. It beat you.`}</p>
        {children}
      </section>
      <Dock hint="Thanks for playing"><button className="main ghost" onClick={onAgain}>Play again</button></Dock>
    </div>
  );
}
