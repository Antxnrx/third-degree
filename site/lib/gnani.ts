const URL = "https://api.vachana.ai/api/v1/tts/inference";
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
      const response = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key-ID": key }, body, signal: AbortSignal.timeout(25_000) });
      if (response.ok) return await response.arrayBuffer();
      if (response.status !== 429 && response.status < 500) { console.error("gnani refused", response.status); return null; }
    } catch (error) {
      console.error("gnani unreachable", error instanceof Error ? error.name : "unknown");
    }
    await wait(1100 * attempt);
  }
  return null;
}
