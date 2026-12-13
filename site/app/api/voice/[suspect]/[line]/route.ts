import data from "@/data/cases.json";
import { speak } from "@/lib/gnani";

export const maxDuration = 60;

const SUSPECTS = ["Mahendra", "Priyasharm", "Sunaina", "Sohini"];
const JUDGE = "Arko";
type Claims = { claimed: boolean | number | null }[];

/** Visitors pick a suspect and a line, never the words, so nobody can spend our credits on their own text. */
export async function GET(_request: Request, { params }: { params: Promise<{ suspect: string; line: string }> }) {
  const { suspect, line } = await params;
  const c = /^\d$/.test(suspect) ? data.cases[Number(suspect)] : undefined;
  if (!c) return new Response(null, { status: 404 });
  const answer = (c.claims as Claims)[line === "answer-0" ? 0 : line === "answer-1" ? 1 : -1];
  const text =
    line === "report" ? c.words.map(([w]) => w).join("").trim()
    : line === "judge" ? `${c.court.guilty ? "Guilty" : "Not guilty"}. ${c.court.reason}`
    : answer && answer.claimed !== null ? (typeof answer.claimed === "number" ? `${answer.claimed}.` : answer.claimed ? "Yes." : "No.")
    : null;
  if (!text) return new Response(null, { status: 404 });
  const audio = await speak(text, line === "judge" ? JUDGE : SUSPECTS[Number(suspect) % SUSPECTS.length]);
  if (!audio) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=300, s-maxage=31536000" } });
}
