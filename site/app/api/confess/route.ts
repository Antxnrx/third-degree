import { check, RULES, schema } from "@/lib/check";
import { listen, think } from "@/lib/gnani";
import { SCENES } from "@/lib/scenes";

export const maxDuration = 60;

// 30 seconds of 16 kHz mono 16-bit sound, plus the form around it.
const MAX_BYTES = 30 * 32_000 + 4_096, MAX_TEXT = 600;
const hits = new Map<string, { count: number; until: number }>();

/** Slows down one visitor using up the credits. It is per server, not a hard quota. */
function tooMany(request: Request) {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local", now = Date.now();
  if (hits.size > 5000) for (const [k, h] of hits) if (h.until < now) hits.delete(k);
  const hit = hits.get(who);
  if (!hit || hit.until < now) { hits.set(who, { count: 1, until: now + 60_000 }); return false; }
  return ++hit.count > 12;
}
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Hears a spoken report, finds the claims in it, and checks them against the log. Nothing is stored. */
export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return reply({ error: "forbidden" }, 403);
  const length = Number(request.headers.get("content-length"));
  if (!length || length > MAX_BYTES) return reply({ error: "too_large" }, 413);
  if (tooMany(request)) return reply({ error: "busy" }, 429);

  const form = await request.formData().catch(() => null);
  const scene = SCENES.find((s) => s.id === form?.get("scene")), audio = form?.get("audio"), typed = form?.get("text");
  if (!scene) return reply({ error: "bad_request" }, 400);

  let text: string | null;
  if (audio instanceof Blob) {
    const head = new TextDecoder("latin1").decode(await audio.slice(0, 12).arrayBuffer());
    if (audio.size > MAX_BYTES || !head.startsWith("RIFF") || !head.endsWith("WAVE")) return reply({ error: "bad_audio" }, 400);
    text = await listen(audio);
  } else text = typeof typed === "string" ? typed.trim() : "";
  if (text === null) return reply({ error: "unavailable" }, 503);
  if (!text) return reply({ error: "silence" }, 422);
  text = text.slice(0, MAX_TEXT);

  const items = scene.facts.map((f) => `${f.key} (${f.kind}): ${f.find}`).join("\n");
  const found = await think(RULES, `Items:\n${items}\n\n<report>\n${text.replace(/[<>]/g, " ")}\n</report>`, schema(scene));
  if (!found) return reply({ error: "unavailable", text }, 503);
  return reply({ text, ...check(scene, text, found) });
}
