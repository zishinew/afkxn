"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

type Bit = { angle: number; distance: number; spin: number; size: number };

// A soft five-pointed star, like the glowing ones drifting in the background.
const STAR = "M0 -10 C1.6 -5.2 2.4 -3.6 9.5 -3.1 C4 1 3.6 2.4 5.9 8.1 C1.3 5.2 -1.3 5.2 -5.9 8.1 C-3.6 2.4 -4 1 -9.5 -3.1 C-2.4 -3.6 -1.6 -5.2 0 -10 Z";

export function GlowStar() {
  return <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d={STAR} fill="#fff" /></svg>;
}

/**
 * afkxn's avatar. No frame or backing: the art's cut edges fade into the sky and it
 * carries the same soft white glow as the background stars. It dozes on the entry
 * screen, nods along to the low end of whatever is playing, leans toward the pointer,
 * and throws out a few glowing stars when tapped.
 */
export function Avatar({ asleep, readLevel }: { asleep: boolean; readLevel: () => number }) {
  const root = useRef<HTMLSpanElement>(null);
  const [bursts, setBursts] = useState<{ id: number; bits: Bit[] }[]>([]);
  const timers = useRef(new Set<number>());
  const awake = useRef(!asleep);
  awake.current = !asleep;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let x = window.innerWidth / 2;
    let frame = 0;
    let beat = 0;
    let lean = 0;
    const move = (event: PointerEvent) => { x = event.clientX; };
    // One loop for the nod and the lean, written straight to CSS variables.
    const tick = () => {
      const target = awake.current ? readLevel() : 0;
      beat += (target - beat) * (target > beat ? 0.45 : 0.12);
      const rect = element.getBoundingClientRect();
      const reach = Math.max(-1, Math.min(1, (x - (rect.left + rect.width / 2)) / 500));
      lean += (reach - lean) * 0.06;
      element.style.setProperty("--beat", beat.toFixed(3));
      element.style.setProperty("--lean", lean.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", move, { passive: true });
    frame = requestAnimationFrame(tick);
    const pending = timers.current;
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
      pending.forEach(timer => window.clearTimeout(timer));
    };
  }, [readLevel]);

  function burst() {
    if (asleep) return;
    root.current?.querySelector(".avatar-art")?.animate([
      { translate: "0 0", scale: "1" },
      { translate: "0 -6%", scale: "1.04 0.97", offset: 0.35 },
      { translate: "0 0", scale: "1" },
    ], { duration: 520, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
    const id = Date.now();
    const reach = root.current?.offsetWidth ?? 160;
    const bits = Array.from({ length: 9 }, (_, i): Bit => ({
      angle: -200 + (i / 8) * 220 + (Math.random() - 0.5) * 18,
      distance: reach * (0.5 + Math.random() * 0.35),
      spin: (Math.random() - 0.5) * 140,
      size: 10 + Math.random() * 12,
    }));
    setBursts(current => [...current.slice(-2), { id, bits }]);
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setBursts(current => current.filter(item => item.id !== id));
    }, 1200);
    timers.current.add(timer);
  }

  return <span ref={root} className="avatar" data-asleep={asleep ? "" : undefined} onClick={burst}>
    <span className="avatar-art">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/afkxn.webp" alt="" width={640} height={640} draggable={false} />
    </span>
    {asleep && <span className="avatar-zzz" aria-hidden="true">
      {[0, 1, 2].map(i => <span key={i} style={{ "--i": i } as CSSProperties}>z</span>)}
    </span>}
    {bursts.map(item => <span key={item.id} className="avatar-burst" aria-hidden="true">
      {item.bits.map((bit, i) => <span key={i} className="avatar-bit" style={{
        "--angle": `${bit.angle}deg`, "--distance": `${bit.distance}px`, "--spin": `${bit.spin}deg`, "--size": `${bit.size}px`,
      } as CSSProperties}><GlowStar /></span>)}
    </span>)}
  </span>;
}
