import { existsSync } from "node:fs";
import path from "node:path";

const SLOTS = [
  { file: "demo.mp4", alt: "A walkthrough of Third Degree", wide: true },
  { file: "photo-1.jpg", alt: "Third Degree in use" },
  { file: "photo-2.jpg", alt: "Building Third Degree" },
];

/** Drop files with these names into public/media. Empty places show only while developing, never to visitors. */
export function Media() {
  const slots = SLOTS.map((s) => ({ ...s, there: existsSync(path.join(process.cwd(), "public", "media", s.file)) }));
  const shown = process.env.NODE_ENV === "development" ? slots : slots.filter((s) => s.there);
  if (!shown.length) return null;
  return (
    <section className="block">
      <h2>See it in action</h2>
      <div className="media">
        {shown.map((s) => (
          <div key={s.file} className={s.wide ? "wide" : undefined}>
            {!s.there ? <p>Add <b>site/public/media/{s.file}</b></p>
              : s.file.endsWith(".mp4") ? <video src={`/media/${s.file}`} controls playsInline preload="metadata" aria-label={s.alt} />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={`/media/${s.file}`} alt={s.alt} loading="lazy" />}
          </div>
        ))}
      </div>
    </section>
  );
}
