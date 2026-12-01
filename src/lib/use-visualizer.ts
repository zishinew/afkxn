import { useEffect, useRef, type RefObject } from "react";

/**
 * While a beat plays, the name's letters, the link icons and the buttons move with it
 * like an equalizer: each gets its own slice of the sound, low end on the left of the
 * name through to the highs on the right, the buttons on the kick. Writes a --viz level
 * (0 to 1) to each element every frame; CSS turns that into movement. Eases in when a
 * beat starts and settles when it stops. Off for people who ask for less motion.
 */

// Spectrum steps (about 94 Hz each) for each band: kick and 808, bass, mids, upper mids, highs.
const BANDS: [number, number][] = [[1, 2], [3, 6], [7, 18], [19, 48], [49, 120]];

type Target = { element: HTMLElement; band: number; env: number };

export function useVisualizer(root: RefObject<HTMLElement | null>, readSpectrum: () => Float32Array | null, active: boolean) {
  const loop = useRef({ active, frame: 0 });
  loop.current.active = active;

  useEffect(() => {
    const page = root.current;
    if (!active || loop.current.frame || !page) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const spread = (elements: HTMLElement[]) => elements.map((element, i) => ({ element, band: Math.min(BANDS.length - 1, Math.floor((i * BANDS.length) / elements.length)), env: 0 }));
    const targets: Target[] = [
      ...spread([...page.querySelectorAll<HTMLElement>(".hero-name .wordmark-letter")]),
      ...spread([...page.querySelectorAll<HTMLElement>(".hero-link > :is(a, button)")]),
      ...[...page.querySelectorAll<HTMLElement>(".hero-actions > :is(a, button), .star-trigger")].map(element => ({ element, band: 0, env: 0 })),
    ];

    // Each band is measured against its own recent quiet and loud, so a quiet mix still
    // moves, a loud one doesn't pin everything at full, and a held 808 settles between
    // hits instead of holding the letters up. Tuned against afkxn's beats at 60 fps.
    const floor = BANDS.map(() => 255);
    const peak = BANDS.map(() => 0);
    const levels = BANDS.map(() => 0);
    let gate = 0;
    let last = performance.now();
    const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const bins = loop.current.active ? readSpectrum() : null;
      BANDS.forEach(([from, to], b) => {
        if (!bins) return void (levels[b] = 0);
        let sum = 0;
        for (let i = from; i <= to; i++) sum += Math.max(bins[i], -100);
        // Decibels (-100 to 0) on a 0 to 255 scale.
        const value = (sum / (to - from + 1) + 100) * 2.55;
        peak[b] = value > peak[b] ? value : peak[b] + (value - peak[b]) * ease(0.5, dt);
        floor[b] += (value - floor[b]) * ease(value < floor[b] ? 8 : 2.5, dt);
        const level = (value - floor[b]) / Math.max(peak[b] - floor[b], 20);
        levels[b] = Math.min(Math.max(level, 0), 1) ** 1.4;
      });
      gate += ((bins ? 1 : 0) - gate) * ease(bins ? 6 : 3, dt);
      for (const target of targets) {
        const goal = levels[target.band];
        target.env += (goal - target.env) * ease(goal > target.env ? 32 : 9, dt);
        target.element.style.setProperty("--viz", (target.env * gate).toFixed(3));
      }
      if (!loop.current.active && gate < 0.01) {
        for (const target of targets) target.element.style.removeProperty("--viz");
        loop.current.frame = 0;
        return;
      }
      loop.current.frame = requestAnimationFrame(tick);
    };
    loop.current.frame = requestAnimationFrame(tick);
  }, [active, readSpectrum, root]);

  useEffect(() => {
    const state = loop.current;
    return () => cancelAnimationFrame(state.frame);
  }, []);
}
