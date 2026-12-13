import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Third Degree, home">
      <svg viewBox="0 0 200 190" width="26" height="25" aria-hidden="true">
        <path fill="currentColor" d="M100 16C148 16 180 58 180 108C180 154 150 176 100 176C50 176 20 154 20 108C20 58 52 16 100 16Z" />
        <g fill="#fff"><ellipse cx="72" cy="92" rx="19" ry="24" /><ellipse cx="128" cy="92" rx="19" ry="24" /></g>
        <g fill="#0a0a0a"><circle cx="78" cy="94" r="10" /><circle cx="134" cy="94" r="10" /></g>
      </svg>
      Third Degree
    </Link>
  );
}
