import type { CSSProperties } from "react";

/** One stroke: where it sits (top, % of the parent's height), where it starts and how long it is (% of the reach), and how fast things must go before it shows (0–1). */
type Line = { top: number; start: number; length: number; from: number };

const sets = {
  wordmark: [
    { top: 30, start: 8, length: 62, from: 0.2 },
    { top: 52, start: 0, length: 100, from: 0 },
    { top: 74, start: 14, length: 48, from: 0.4 },
  ],
  avatar: [
    { top: 34, start: 12, length: 58, from: 0.25 },
    { top: 50, start: 0, length: 92, from: 0 },
    { top: 66, start: 18, length: 46, from: 0.45 },
  ],
  panel: [
    { top: 22, start: 14, length: 52, from: 0.3 },
    { top: 40, start: 0, length: 100, from: 0 },
    { top: 60, start: 8, length: 72, from: 0.12 },
    { top: 78, start: 22, length: 40, from: 0.5 },
  ],
} satisfies Record<string, Line[]>;

/**
 * Cartoon motion lines that trail whatever they're inside while it slides. They stay
 * hidden until `--whoosh` (0–1, set by use-slide-motion.ts) rises, sit on the side the
 * thing is moving away from (`--whoosh-dir`), and the shorter ones only show at full speed.
 */
export function SpeedLines({ set }: { set: keyof typeof sets }) {
  return <span className={`speed-lines speed-lines-${set}`} aria-hidden="true">
    {sets[set].map((line, i) => <span key={i} className="speed-line" style={{
      "--top": `${line.top}%`, "--start": `${line.start}%`, "--length": `${line.length}%`, "--from": line.from,
    } as CSSProperties} />)}
  </span>;
}
