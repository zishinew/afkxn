"use client";

import { useEffect, useRef } from "react";

type Target = Element | null | undefined;

/** Leans an element into its sideways movement; it springs back upright when the movement stops. */
export type Lean = {
  element: Target;
  /** What moves: the lean follows how fast this travels sideways. Must not itself be rotated by the lean. */
  follows: Target;
  /** Degrees of lean per px/ms of speed. */
  gain: number;
  /** Spring stiffness (per s²) and damping ratio; the lower the damping, the more it wobbles. */
  stiffness: number;
  damping: number;
  /** The most it ever leans, in degrees. */
  max: number;
};

/** Smears an element sideways while it moves fast, through one of the SVG blur filters in `SketchFilters`. */
export type Streak = {
  element: Target;
  follows: Target;
  /** Id of the `<filter>` whose `feGaussianBlur` this drives. */
  filter: string;
  /** Pixels of blur per px/ms of speed. */
  gain: number;
  /** The most blur, in pixels. */
  max: number;
};

/** Drives the `<SpeedLines>` inside an element: sets `--whoosh` (0–1) and `--whoosh-dir` (-1 left, 1 right) on it. */
export type Whoosh = {
  element: Target;
  follows: Target;
  /** Speed, in px/ms, at which the lines are at full length. */
  full: number;
};

type Spring = { angle: number; speed: number };

/**
 * Each time `trigger` changes, watches the things that slide and gives the move some
 * physicality: they lean into it and wobble back upright (`--tilt`, which CSS turns into a
 * rotation), blur sideways while they're going fast, and trail cartoon speed lines. It follows the real on-screen
 * speed rather than replaying a canned keyframe, so a slide reversed halfway through
 * swings smoothly the other way. Each lean has its own spring, so things don't move in lockstep.
 */
export function useSlideMotion(trigger: unknown, parts: () => { lean: Lean[]; streak: Streak[]; whoosh: Whoosh[] }) {
  const springs = useRef(new WeakMap<Element, Spring>());
  const blurs = useRef(new Map<string, number>());
  const whooshes = useRef(new WeakMap<Element, { amount: number; dir: number }>());
  const latest = useRef(parts);
  latest.current = parts;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Starts from where things are now, so a resize since the last run doesn't count as movement.
    const positions = new Map<Element, number>();
    const started = performance.now();
    let last = started;
    let quiet = 0;
    let frame = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const { lean, streak, whoosh } = latest.current();
      const leans = lean.filter((part): part is Lean & { element: HTMLElement; follows: Element } => part.element instanceof HTMLElement && !!part.follows);
      const streaks = streak.filter((part): part is Streak & { element: HTMLElement; follows: Element } => part.element instanceof HTMLElement && !!part.follows);
      const trails = whoosh.filter((part): part is Whoosh & { element: HTMLElement; follows: Element } => part.element instanceof HTMLElement && !!part.follows);

      // Read every position before writing anything, so the browser lays out once a frame.
      const velocity = new Map<Element, number>();
      for (const { follows } of [...leans, ...streaks, ...trails]) {
        if (velocity.has(follows)) continue;
        const x = follows.getBoundingClientRect().left;
        const before = positions.get(follows);
        velocity.set(follows, before === undefined || dt === 0 ? 0 : (x - before) / (dt * 1000));
        positions.set(follows, x);
      }

      let still = [...velocity.values()].every(v => Math.abs(v) < 0.002);
      for (const part of leans) {
        let spring = springs.current.get(part.element);
        if (!spring) {
          spring = { angle: 0, speed: 0 };
          springs.current.set(part.element, spring);
        }
        const target = Math.max(-part.max, Math.min(part.max, (velocity.get(part.follows) ?? 0) * part.gain));
        const friction = 2 * part.damping * Math.sqrt(part.stiffness);
        spring.speed += (part.stiffness * (target - spring.angle) - friction * spring.speed) * dt;
        spring.angle += spring.speed * dt;
        if (Math.abs(spring.angle) > 0.02 || Math.abs(spring.speed) > 0.1) still = false;
        part.element.style.setProperty("--tilt", spring.angle.toFixed(3));
      }
      for (const part of streaks) {
        const target = Math.min(part.max, Math.abs(velocity.get(part.follows) ?? 0) * part.gain);
        const previous = blurs.current.get(part.filter) ?? 0;
        // Comes on at once and eases off, so the smear trails the burst of speed.
        const amount = target > previous ? target : previous + (target - previous) * 0.35;
        blurs.current.set(part.filter, amount);
        const blur = document.querySelector(`#${part.filter} feGaussianBlur`);
        if (amount > 0.15) {
          still = false;
          blur?.setAttribute("stdDeviation", `${amount.toFixed(2)} 0`);
          part.element.style.filter = `url(#${part.filter})`;
        } else {
          blur?.setAttribute("stdDeviation", "0 0");
          part.element.style.removeProperty("filter");
        }
      }

      for (const part of trails) {
        const speed = velocity.get(part.follows) ?? 0;
        const state = whooshes.current.get(part.element) ?? { amount: 0, dir: -1 };
        const target = Math.min(1, Math.abs(speed) / part.full);
        // Shoot out at once, then draw back in as things slow, a little behind the slowdown.
        state.amount = target > state.amount ? target : state.amount + (target - state.amount) * 0.16;
        if (Math.abs(speed) > 0.05) state.dir = Math.sign(speed);
        whooshes.current.set(part.element, state);
        if (state.amount > 0.01) still = false;
        part.element.style.setProperty("--whoosh", state.amount.toFixed(3));
        part.element.style.setProperty("--whoosh-dir", String(state.dir));
      }

      quiet = still ? quiet + 1 : 0;
      if (quiet > 8 || now - started > 4000) {
        for (const part of leans) {
          part.element.style.removeProperty("--tilt");
          springs.current.set(part.element, { angle: 0, speed: 0 });
        }
        for (const part of streaks) {
          part.element.style.removeProperty("filter");
          blurs.current.set(part.filter, 0);
        }
        for (const part of trails) {
          part.element.style.removeProperty("--whoosh");
          whooshes.current.set(part.element, { amount: 0, dir: -1 });
        }
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [trigger]);
}
