"use client";

import { useEffect, useRef, useState } from "react";

/** Marks its content once it scrolls into view, so a graph draws itself when someone is looking. */
export function Seen({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); watch.disconnect(); } }, { threshold: 0.35 });
    if (ref.current) watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return <div ref={ref} className={`${className}${seen ? " seen" : ""}`}>{children}</div>;
}
