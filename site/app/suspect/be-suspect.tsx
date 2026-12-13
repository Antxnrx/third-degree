"use client";

import { useEffect, useRef, useState } from "react";
import type { Finding, Outcome } from "@/lib/check";
import { startRecording, type Recording } from "@/lib/recorder";
import { SCENES } from "@/lib/scenes";
import { Dock } from "../interrogation";
import { Logo } from "../logo";
import { TINTS } from "@/lib/tints";
import { Blob, type Mood } from "../suspect-blob";

type Result = { text: string; findings: Finding[]; outcome: Outcome };
const TITLE: Record<Outcome, string> = { caught: "Caught", honest: "You told the truth", dodged: "You dodged the question" };
const LINE: Record<Outcome, string> = {
  caught: "What you said doesn’t match the log.",
  honest: "Nothing you said goes against the log.",
  dodged: "You never actually said what got done. A good manager would ask again.",
};
const PROBLEM: Record<string, string> = {
  silence: "We didn’t hear anything. Try again, a little closer to the microphone.",
  busy: "Too many tries in a row. Wait a minute, then try again.",
  mic: "The microphone is blocked. Allow it in your browser, or type your report instead.",
};
const say = (v: number | boolean | null) => (v === null ? "You didn’t say" : typeof v === "number" ? String(v) : v ? "Yes" : "No");
const BARS = 80;

export function BeSuspect() {
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<"ready" | "recording" | "checking" | "done">("ready");
  const [levels, setLevels] = useState<number[]>([]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const recording = useRef<Recording | null>(null);
  const scene = SCENES[index], tint = TINTS[(index + 3) % TINTS.length];
  useEffect(() => () => recording.current?.cancel(), []);

  const send = async (what: { audio: Blob } | { text: string }) => {
    setState("checking");
    const form = new FormData();
    form.set("scene", scene.id);
    if ("audio" in what) form.set("audio", what.audio, "report.wav"); else form.set("text", what.text);
    const response = await fetch("/api/confess", { method: "POST", body: form }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (response?.ok && body) { setResult(body as Result); setState("done"); return; }
    setProblem(PROBLEM[(body as { error?: string } | null)?.error ?? ""] ?? "The interrogator can’t hear right now. Try again in a moment.");
    setState("ready");
  };
  const stop = async () => {
    const live = recording.current;
    if (!live) return;
    recording.current = null;
    const audio = await live.stop().catch(() => null);
    if (audio) await send({ audio }); else { setProblem(PROBLEM.silence); setState("ready"); }
  };
  const start = async () => {
    setProblem(""); setLevels([]);
    try {
      recording.current = await startRecording(() => void stop(), 2200, (l) => setLevels((old) => [...old.slice(-(BARS - 1)), l]));
      setState("recording");
    } catch { setProblem(PROBLEM.mic); setTyping(true); }
  };
  const again = (i: number) => { setIndex(i); setResult(null); setDraft(""); setProblem(""); setLevels([]); setState("ready"); window.scrollTo({ top: 0 }); };

  const mood: Mood = result ? ({ caught: "guilty", honest: "relieved", dodged: "smug" } as const)[result.outcome] : state === "recording" ? "talking" : state === "checking" ? "nervous" : "calm";
  const level = levels.at(-1) ?? 0;
  return (
    <div className="screen">
      <header className="bar"><Logo /><span /><p className="count">Job {index + 1} of {SCENES.length}</p></header>
      <section className="stage">
        <div className="face"><Blob mood={mood} strain={state === "recording" ? level : 0} shape={index + 3} tint={result?.outcome === "dodged" ? "#e5484d" : tint} size={150} /></div>
        {!result ? (
          <>
            <h2>You&rsquo;re the suspect</h2>
            <p>Your manager asked: &ldquo;{scene.asked}&rdquo;</p>
            {state === "recording" ? (
              <div className="wave" aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} style={{ height: `${4 + (levels[i - (BARS - levels.length)] ?? 0) * 96}%` }} />)}</div>
            ) : (
              <div className="secret">
                <h3>What you really did</h3>
                <ol className="log">{scene.log.map((l, i) => <li key={l} data-n={i + 1}>{l}</li>)}</ol>
              </div>
            )}
            {typing && state !== "recording" && (
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={600} rows={3} aria-label="Your report" placeholder="Hi boss, about those readings&hellip;" />
            )}
            {problem && <p className="problem" role="alert">{problem}</p>}
          </>
        ) : (
          <>
            <h2>{TITLE[result.outcome]}</h2>
            <p>{LINE[result.outcome]}</p>
            <p className="heard">We heard: &ldquo;{result.text}&rdquo;</p>
            <dl>
              {result.findings.map((f) => (
                <div key={f.key} className={f.verdict.replace(" ", "-")}>
                  <dt>{f.ask}{f.quote && <small>&ldquo;{f.quote}&rdquo;</small>}</dt>
                  <dd>{say(f.said)}{(f.verdict === "lie" || f.verdict === "mistake") && <em>The log says {say(f.truth).toLowerCase()}</em>}</dd>
                </div>
              ))}
            </dl>
            <p className="axis">We check your words, never your tone of voice. Gnani turns your recording into text. We don&rsquo;t save it.</p>
          </>
        )}
      </section>
      {state === "recording" ? <Dock hint="Listening. Stop talking when you&rsquo;re done"><button className="main" onClick={() => void stop()}>I&rsquo;m done</button></Dock>
        : state === "checking" ? <Dock hint="Checking your story against the log&hellip;"><button className="main" disabled>Checking</button></Dock>
        : result ? <Dock hint={index + 1 < SCENES.length ? "Think you can do better?" : "That was the last job"}>
            <button className="main ghost" onClick={() => again(index)}>Try again</button>
            <button className="main" onClick={() => again((index + 1) % SCENES.length)}>{index + 1 < SCENES.length ? "Next job" : "Start over"}</button>
          </Dock>
        : typing ? <Dock hint="Lie, or tell the truth. It&rsquo;s up to you"><button className="main ghost" onClick={() => setTyping(false)}>Speak instead</button><button className="main" disabled={!draft.trim()} onClick={() => { setProblem(""); void send({ text: draft }); }}>Send my report</button></Dock>
        : <Dock hint="Report to your manager. Lie, or tell the truth"><button className="main" onClick={() => void start()}>Speak your report</button><button className="main ghost" onClick={() => setTyping(true)}>Type instead</button></Dock>}
    </div>
  );
}
