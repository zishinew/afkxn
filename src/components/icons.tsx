"use client";

import { useSyncExternalStore } from "react";

const reducedMotion = (onChange: () => void) => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/**
 * A gentle hand-drawn wobble for the name, redrawn a few times a second like a cartoon.
 * Rendered once, used by id.
 */
export function SketchFilters() {
  const still = useSyncExternalStore(reducedMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
  return <svg className="svg-defs" width="0" height="0" aria-hidden="true" focusable="false">
    <filter id="boil-soft" x="-6%" y="-20%" width="112%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="5">
        {!still && <animate attributeName="seed" values="5;8;11;14" dur="0.5s" calcMode="discrete" repeatCount="indefinite" />}
      </feTurbulence>
      <feDisplacementMap in="SourceGraphic" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    {/* Sideways motion blur for things that slide; src/lib/use-slide-motion.ts sets the amount each frame. */}
    {/* The avatar's region is wider so its speed lines, which stick out past it, aren't clipped. */}
    {([["whoosh-hero", "-15%", "130%"], ["whoosh-avatar", "-70%", "240%"], ["whoosh-panel", "-15%", "130%"]] as const).map(([id, x, width]) =>
      <filter key={id} id={id} x={x} y="-10%" width={width} height="120%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation="0 0" />
      </filter>)}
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

export function LinkIcon({ label }: { label: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (label === "instagram") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" /></svg>;
  if (label === "tiktok") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M13.6 3.8v10.9a3.7 3.7 0 1 1-3.7-3.7" /><path d="M13.6 3.8c.3 2.6 2.1 4.3 4.8 4.5" /></svg>;
  if (label === "email") return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="5.5" width="18" height="13" rx="3" /><path d="M3.8 7l8.2 6 8.2-6" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>;
}
