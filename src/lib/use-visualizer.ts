import { useEffect, useRef, type RefObject } from "react";

/**
 * While a beat plays, the name's letters, the link icons and the buttons nudge along
 * with it (the background does the big moves, in src/components/liquid-sky.tsx): each
 * gets its own slice of the sound, low end on the left of the name through to the highs
 * on the right, the buttons on the kick. Writes a --viz level (0 to 1) to each element
 * every frame; CSS turns that into movement. Eases in when a beat starts and settles
 * when it stops. Off for people who ask for less motion.
 */

const BAND_COUNT = 5;

type Target = { element: HTMLElement; band: number; env: number };

export function useVisualizer(root: RefObject<HTMLElement | null>, readBands: (now: number) => Float32Array, active: boolean) {
  const loop = useRef({ active, frame: 0 });
  loop.current.active = active;

  useEffect(() => {
    const page = root.current;
    if (!active || loop.current.frame || !page) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const spread = (elements: HTMLElement[]) => elements.map((element, i) => ({ element, band: Math.min(BAND_COUNT - 1, Math.floor((i * BAND_COUNT) / elements.length)), env: 0 }));
    const targets: Target[] = [
      ...spread([...page.querySelectorAll<HTMLElement>(".hero-name .wordmark-letter")]),
      ...spread([...page.querySelectorAll<HTMLElement>(".hero-link > :is(a, button)")]),
      ...[...page.querySelectorAll<HTMLElement>(".hero-actions > :is(a, button), .star-trigger")].map(element => ({ element, band: 0, env: 0 })),
    ];

    let gate = 0;
    let last = performance.now();
    const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
      last = now;
      const on = loop.current.active;
      const levels = readBands(now);
      gate += ((on ? 1 : 0) - gate) * ease(on ? 6 : 3, dt);
      for (const target of targets) {
        const goal = on ? levels[target.band] : 0;
        target.env += (goal - target.env) * ease(goal > target.env ? 32 : 9, dt);
        target.element.style.setProperty("--viz", (target.env * gate).toFixed(3));
      }
      if (!on && gate < 0.01) {
        for (const target of targets) target.element.style.removeProperty("--viz");
        loop.current.frame = 0;
        return;
      }
      loop.current.frame = requestAnimationFrame(tick);
    };
    loop.current.frame = requestAnimationFrame(tick);
  }, [active, readBands, root]);

  useEffect(() => {
    const state = loop.current;
    return () => cancelAnimationFrame(state.frame);
  }, []);
}
