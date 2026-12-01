"use client";
import type { LinkKind } from "@/data/site";

import { StarDefs } from "@/components/star-art";

/**
 * A gentle hand-drawn wobble for the name, redrawn a few times a second like a cartoon.
 * Rendered once, used by id.
 */
export function SketchFilters() {
  return <svg className="svg-defs" width="0" height="0" aria-hidden="true" focusable="false">
    <filter id="boil-soft" x="-6%" y="-20%" width="112%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="5">
        <animate attributeName="seed" values="5;8;11;14" dur="0.5s" calcMode="discrete" repeatCount="indefinite" />
      </feTurbulence>
      <feDisplacementMap in="SourceGraphic" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    {/* Sideways motion blur for things that slide; src/lib/use-slide-motion.ts sets the amount each frame. */}
    {/* The avatar's region is wider so its speed lines, which stick out past it, aren't clipped. */}
    {([["whoosh-hero", "-15%", "130%"], ["whoosh-avatar", "-70%", "240%"], ["whoosh-panel", "-15%", "130%"]] as const).map(([id, x, width]) =>
      <filter key={id} id={id} x={x} y="-10%" width={width} height="120%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation="0 0" />
      </filter>)}
    <StarDefs />
  </svg>;
}

export function PlayIcon({ playing }: { playing: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    {playing
      ? <g fill="currentColor"><rect x="6.5" y="5" width="3.8" height="14" rx="1.2" /><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" /></g>
      : <path d="M8 5.6v12.8c0 .9 1 1.4 1.7.9l9.4-6.4c.6-.4.6-1.3 0-1.8L9.7 4.7C9 4.2 8 4.7 8 5.6Z" fill="currentColor" />}
  </svg>;
}

export function SkipIcon({ back = false }: { back?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" style={back ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M6 6.4v11.2c0 .8.9 1.3 1.6.8l7.6-5.6c.5-.4.5-1.2 0-1.6L7.6 5.6C6.9 5.1 6 5.6 6 6.4Z" fill="currentColor" />
    <rect x="16" y="5.5" width="2.4" height="13" rx="1.1" fill="currentColor" />
  </svg>;
}

export function SoundIcon({ muted }: { muted: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" />
    {muted
      ? <path d="M16 9.5l5 5M21 9.5l-5 5" />
      : <><path d="M15.6 9.2a4 4 0 0 1 0 5.6" /><path d="M18.4 6.6a7.6 7.6 0 0 1 0 10.8" /></>}
  </svg>;
}

/** A small up-and-right arrow: this goes to another site. */
export function ExternalIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17L17 7" /><path d="M8.5 7H17v8.5" />
  </svg>;
}

/** One icon per kind of link in src/data/site.ts; any other site gets a chain link. */
export function LinkIcon({ kind }: { kind: LinkKind }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (kind === "instagram") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" /></svg>;
  if (kind === "tiktok") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M13.6 3.8v10.9a3.7 3.7 0 1 1-3.7-3.7" /><path d="M13.6 3.8c.3 2.6 2.1 4.3 4.8 4.5" /></svg>;
  if (kind === "youtube") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="2.8" y="5.5" width="18.4" height="13" rx="4" /><path d="M10.2 9.4v5.2l4.4-2.6z" fill="currentColor" /></svg>;
  if (kind === "soundcloud") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M10 17.5V8.6a5 5 0 0 1 9.2 2.5a3.2 3.2 0 0 1-.2 6.4z" /><path d="M7 17.5v-7" /><path d="M4 17.5v-4.5" /></svg>;
  if (kind === "spotify") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="12" cy="12" r="9" /><path d="M7.3 9.6c3.3-1 6.8-.7 9.6.9" /><path d="M7.9 12.6c2.7-.7 5.4-.4 7.7.9" /><path d="M8.5 15.4c2-.5 4-.3 5.7.7" /></svg>;
  if (kind === "discord") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M15.5 17c0 1 1.5 3 2 3c1.5 0 2.8-1.7 3.5-3c.7-1.7.5-5.8-1.5-11.5c-1.5-1-3-1.3-4.5-1.5l-1 1.9a12 12 0 0 0-4 0L9 4c-1.5.2-3 .5-4.5 1.5C2.5 11.2 2.3 15.3 3 17c.7 1.3 2 3 3.5 3c.5 0 2-2 2-3" /><path d="M7 16.5c3.5 1 6.5 1 10 0" /><circle cx="9" cy="12" r="1" fill="currentColor" /><circle cx="15" cy="12" r="1" fill="currentColor" /></svg>;
  if (kind === "email") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="5.5" width="18" height="13" rx="3" /><path d="M3.8 7l8.2 6 8.2-6" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>;
}
