"use client";

import type { CSSProperties } from "react";
import type { Beat } from "@/data/beats";
import { formatTime, usePlayer } from "@/components/player";

// Gives each beat without cover art its own steady colours.
function seed(text: string) {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) / 4294967295;
}

function Cover({ beat }: { beat: Beat }) {
  if (beat.coverUrl) {
    // A plain img so covers can come from any storage host without image config.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={beat.coverUrl} alt="" className="beat-cover" />;
  }
  const n = seed(beat.id);
  return <span className="beat-cover beat-cover-blank" style={{ "--tilt": `${120 + n * 120}deg`, "--spot": `${25 + n * 50}%` } as CSSProperties} aria-hidden="true" />;
}

export function BeatsPanel({ title = "beats", onClose }: { title?: string; onClose?: () => void }) {
  const player = usePlayer();
  const { beats } = player;
  return <section className="beats-panel" aria-labelledby="beats-title">
    <header className="beats-head">
      <h2 id="beats-title">{title}</h2>
      {beats.length > 0 && <span className="beats-count">{beats.length} {beats.length === 1 ? "beat" : "beats"}</span>}
      {onClose && <button type="button" className="beats-close" onClick={onClose} aria-label="Close beats">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={2} strokeLinecap="round" /></svg>
      </button>}
    </header>
    <ol className="beats-list">
      {beats.map((beat, index) => {
        const current = player.current?.id === beat.id;
        const playing = current && player.playing;
        const meta = [beat.bpm ? `${beat.bpm} bpm` : "", beat.key ?? "", ...(beat.tags ?? [])].filter(Boolean).join(" · ");
        return <li key={beat.id} style={{ "--i": index } as CSSProperties}>
          <button
            type="button"
            className="beat-row"
            data-current={current ? "" : undefined}
            aria-pressed={playing}
            aria-label={`${playing ? "Pause" : "Play"} ${beat.title}`}
            onClick={() => player.play(beat)}
          >
            <Cover beat={beat} />
            <span className="beat-name">
              <span className="beat-title">{beat.title}</span>
              {meta && <span className="beat-meta">{meta}</span>}
            </span>
            <span className="beat-time">{formatTime(beat.durationSeconds)}</span>
            <span className="beat-state" aria-hidden="true">{playing ? "pause" : "play"}</span>
          </button>
        </li>;
      })}
      {beats.length === 0 && <li className="beats-empty">beats coming soon</li>}
    </ol>
  </section>;
}
