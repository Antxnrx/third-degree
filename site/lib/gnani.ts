const BASE = "https://api.vachana.ai";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Turns text into speech with Gnani Timbre v3.0. Returns null if it could not be spoken. */
export async function speak(text: string, voice: string): Promise<ArrayBuffer | null> {
  const key = process.env.GNANI_API_KEY;
  if (!key) return null;
  // Angle brackets are sound effects to Gnani (<laugh>), so a report may not contain any.
  const body = JSON.stringify({ text: text.replace(/[<>]/g, "").slice(0, 2000), voice, model: "timbre-v3.0", language: "en-IN", audio_config: { sample_rate: 24000, container: "mp3", bitrate: "64k" } });
  // The free plan allows one request a second, so a 429 is expected and worth waiting for.
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const response = await fetch(`${BASE}/api/v1/tts/inference`, { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key-ID": key }, body, signal: AbortSignal.timeout(25_000) });
      if (response.ok) return await response.arrayBuffer();
      if (response.status !== 429 && response.status < 500) { console.error("gnani refused", response.status); return null; }
    } catch (error) {
      console.error("gnani unreachable", error instanceof Error ? error.name : "unknown");
    }
    await wait(1100 * attempt);
  }
  return null;
}

async function ask(path: string, init: () => RequestInit): Promise<unknown> {
  const key = process.env.GNANI_API_KEY;
  if (!key) return null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const request = init(), headers = new Headers(request.headers);
      headers.set("X-API-Key-ID", key);
      const response = await fetch(BASE + path, { ...request, headers, signal: AbortSignal.timeout(18_000) });
      if (response.ok) return await response.json();
      if (response.status !== 429 && response.status < 500) { console.error("gnani refused", path, response.status); return null; }
    } catch (error) {
      console.error("gnani unreachable", path, error instanceof Error ? error.name : "unknown");
    }
    await wait(1100 * attempt);
  }
  return null;
}

/** What was said in a recording, or null if it could not be heard. */
export async function listen(audio: Blob): Promise<string | null> {
  const body = (await ask("/stt/v3", () => {
    const form = new FormData();
    form.append("audio_file", audio, "report.wav");
    form.append("model", "prisma-v2.5");
    form.append("language_code", "en-IN");
    form.append("format", "transcribe");
    return { method: "POST", body: form };
  })) as { transcript?: string } | null;
  return body ? (body.transcript ?? "").trim() : null;
}

/** Asks Gnani's language model for JSON in a fixed shape. The caller decides what to believe. */
export async function think(system: string, user: string, schema: object): Promise<unknown> {
  const body = (await ask("/v1/chat/completions", () => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "evon-v3.5", reasoning_effort: "none", temperature: 0, max_tokens: 600,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: { name: "claims", schema } },
    }),
  }))) as { choices?: { finish_reason?: string; message?: { content?: string } }[] } | null;
  const choice = body?.choices?.[0];
  if (choice?.finish_reason !== "stop" || !choice.message?.content) return null;
  try { return JSON.parse(choice.message.content); } catch { return null; }
}
