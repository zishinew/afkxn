"use client";

import { useEffect, useRef } from "react";

type Spring = { y: number; vy: number; r: number; vr: number };

// How hard a brushed letter is kicked, and how much of that reaches the letters beside it.
const HOP = 3.2; // em/s upward
const SPIN = 170; // deg/s
const SPREAD = [1, 0.4, 0.14];
const STIFFNESS = 260;
const FRICTION = 2 * 0.32 * Math.sqrt(STIFFNESS);

/**
 * The name, one span per letter so each can move on its own. Brushing over a letter (or
 * tapping it) kicks it up with a little spin and its neighbours get a smaller kick, so
 * running the pointer across the name sends a wave through it. Each letter settles back
 * on a spring, like the rest of the page's motion.
 */
export function Wordmark({ text }: { text: string }) {
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  const springs = useRef<Spring[]>([]);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function step(now: number, last: number) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    let moving = false;
    springs.current.forEach((spring, i) => {
      spring.vy += (-STIFFNESS * spring.y - FRICTION * spring.vy) * dt;
      spring.y += spring.vy * dt;
      spring.vr += (-STIFFNESS * spring.r - FRICTION * spring.vr) * dt;
      spring.r += spring.vr * dt;
      const settled = Math.abs(spring.y) < 0.0005 && Math.abs(spring.vy) < 0.005 && Math.abs(spring.r) < 0.05 && Math.abs(spring.vr) < 0.5;
      if (settled) Object.assign(spring, { y: 0, vy: 0, r: 0, vr: 0 });
      else moving = true;
      const letter = letters.current[i];
      if (!letter) return;
      if (settled) {
        letter.style.removeProperty("--hop-y");
        letter.style.removeProperty("--hop-r");
      } else {
        letter.style.setProperty("--hop-y", spring.y.toFixed(4));
        letter.style.setProperty("--hop-r", spring.r.toFixed(2));
      }
    });
    frame.current = moving ? requestAnimationFrame(next => step(next, now)) : 0;
  }

  function kick(index: number) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < text.length; i++) {
      const share = SPREAD[Math.abs(i - index)];
      if (!share) continue;
      const spring = (springs.current[i] ??= { y: 0, vy: 0, r: 0, vr: 0 });
      spring.vy = Math.max(-HOP * 1.6, spring.vy - HOP * share);
      // The brushed letter spins either way; its neighbours tip away from it.
      spring.vr += (i === index ? side : Math.sign(i - index)) * SPIN * share;
    }
    if (!frame.current) {
      const now = performance.now();
      frame.current = requestAnimationFrame(next => step(next, now));
    }
  }

  return <span className="wordmark" aria-hidden="true">
    {[...text].map((char, i) => <span
      key={i}
      ref={element => { letters.current[i] = element; }}
      className="wordmark-letter"
      data-text={char}
      onPointerEnter={() => kick(i)}
      onPointerDown={() => kick(i)}
    >{char}</span>)}
  </span>;
}
