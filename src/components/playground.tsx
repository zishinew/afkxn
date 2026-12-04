"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import type { SkyLink } from "@/components/liquid-sky";
import { StarArt } from "@/components/star-art";
import { seed } from "@/components/stars";
import type { Star } from "@/data/stars";

/*
  The playground: the screen below the page. When it scrolls into view, the sky's four
  stars come loose (they start right where they were in the sky) and drift around,
  bouncing off the edges. The music moves them: they lurch on every kick and go faster
  when it's loud, and each star swells with its own part of the sound, like it did in the
  sky. The stars visitors left come along too, still faded and twinkling like on the page
  so they stay part of the background: each starts where it sits on the page above, goes
  under the sky's stars and bounces around with the rest, swelling a little with a part of
  the sound picked from its id.
  Grab one and throw it. Scrolling back up puts the stars back in the sky.

  afkxn stays put in the middle. He's cut into jointed pieces (public/afkxn-rig, laid out
  in RIG below), and each piece turns on its joint: his head, both hands and both feet
  drift like he's falling, wider when the track is loud, and flick out on every kick while
  he pops. People who ask for less motion get a slow drift, a smaller idle and no kicks.
*/

type Held = { pointer: number; offsetX: number; offsetY: number; trail: { x: number; y: number; t: number }[] };

type Body = {
  element: HTMLElement;
  /** Its blue pool (the sky's stars each sit in one). */
  pool: HTMLElement | null;
  /** Which of the sky's stars it is, or null for one a visitor left. */
  sky: number | null;
  /** The part of the sound it swells with: 0 is the kick, 3 the highs. */
  band: number;
  x: number;
  y: number;
  /** Which way it's heading (unit length) and how fast, in pixels a second, before the kick's lurch. */
  dx: number;
  dy: number;
  speed: number;
  /** Its own cruising pace, so they don't all move in step. */
  pace: number;
  /** Degrees, and degrees a second. */
  angle: number;
  spin: number;
  /** How close its middle gets to an edge before it bounces. */
  radius: number;
  /** 1 just after it hits an edge, then fading. */
  bonk: number;
  held: Held | null;
};

// The sky's star (see sdStar5 in src/components/liquid-sky.tsx): five points, the inner
// corners at 0.52 of the way out, rounded off. Drawn on a radius of 1.
const STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const reach = i % 2 ? 0.52 : 1;
  const turn = (i * Math.PI) / 5;
  return `${(reach * Math.sin(turn)).toFixed(4)},${(-reach * Math.cos(turn)).toFixed(4)}`;
}).join(" ");

// afkxn's pieces, in pixels of the 640 by 726 drawing, bottom piece first. Each piece but
// the body turns on its joint (pivot): it sways by up to `reach` degrees, `rate` radians a
// second, and swings `kick` degrees on a kick (the sign picks the way it flicks out).
const ART = { width: 640, height: 726 };
type Piece = { name: string; x: number; y: number; w: number; h: number; pivot?: [number, number]; reach?: number; rate?: number; phase?: number; kick?: number };
const RIG: Piece[] = [
  { name: "body", x: 80, y: 141, w: 487, h: 448 },
  { name: "footUp", x: 491, y: 190, w: 147, h: 224, pivot: [515, 318], reach: 5, rate: 1.5, phase: 0.3, kick: 7 },
  { name: "footDown", x: 264, y: 509, w: 211, h: 214, pivot: [378, 538], reach: 4, rate: 1.7, phase: 3.1, kick: -6 },
  { name: "head", x: 32, y: 3, w: 331, h: 290, pivot: [250, 288], reach: 3, rate: 1.3, phase: 0.9, kick: -4 },
  { name: "armUp", x: 308, y: 56, w: 223, h: 192, pivot: [392, 244], reach: 5, rate: 2.1, phase: 1.8, kick: 8 },
  { name: "handDown", x: 3, y: 344, w: 170, h: 199, pivot: [160, 445], reach: 6, rate: 1.9, phase: 4.4, kick: 9 },
];
const percent = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const pick = (from: number, to: number) => from + Math.random() * (to - from);
const randomSign = () => (Math.random() < 0.5 ? -1 : 1);

function heading(body: Body, angle: number) {
  body.dx = Math.cos(angle);
  body.dy = Math.sin(angle);
}

/** The same band for a visitor's star every time. */
function bandOf(id: string) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % 4;
}

/** A star a visitor left. `key` stays the same while a just-placed star gets its real id. */
type Visitor = Star & { key?: string };

export function Playground({ readBands, link, visitors }: { readBands: (now: number) => Float32Array; link: RefObject<SkyLink>; visitors: Visitor[] }) {
  const field = useRef<HTMLDivElement>(null);
  const read = useRef(readBands);
  read.current = readBands;
  // Set by the effect below: picks up visitors' stars that were added or taken away.
  const sync = useRef(() => {});

  useEffect(() => {
    const root = field.current;
    const section = root?.parentElement;
    const scroller = section?.parentElement;
    if (!root || !section || !scroller) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let bodies: Body[] = [];
    const figure = root.querySelector<HTMLElement>(".play-afkxn");
    const joints = RIG.flatMap(piece => {
      const element = piece.pivot ? root.querySelector<HTMLElement>(`[data-piece="${piece.name}"]`) : null;
      return element ? [{ piece, element }] : [];
    });

    let live = false;
    let frame = 0;
    let last = 0;
    let width = root.clientWidth;
    let height = root.clientHeight;
    const cruise = () => Math.min(width, height) * (calm ? 0.035 : 0.09);

    // The music, eased like the sky's: the kick quick, the rest slow.
    const bands = [0, 0, 0, 0];
    const rates = [[20, 5], [6, 2], [5, 2], [6, 2]];
    let energy = 0;
    let kick = 0;
    let armed = true;
    let lastKick = -1;
    // afkxn's own clock (it runs faster when the track is loud), and how far he's faded in.
    let clock = 0;
    let shown = 0;

    const draw = (body: Body) => {
      // Visitors' stars swell half as much, like the background they belong to.
      const swell = 1 + (bands[body.band] * 0.12 + kick * 0.08 + body.bonk * 0.05) * (body.sky === null ? 0.5 : 1);
      const at = `translate3d(${body.x.toFixed(1)}px, ${body.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      body.element.style.transform = `${at} rotate(${body.angle.toFixed(2)}deg) scale(${swell.toFixed(3)})`;
      if (body.pool) body.pool.style.transform = `${at} scale(${swell.toFixed(3)})`;
    };

    // afkxn stays where he is. He bobs and leans a little, pops on a kick, and each piece
    // turns on its joint: a slow sway with a quicker flutter on top, like air rushing past.
    const pose = (dt: number) => {
      if (!figure) return;
      const wide = (calm ? 0.35 : 1) * (1 + energy * 0.8);
      clock += dt * (1 + energy * 0.6);
      shown += (1 - shown) * ease(5, dt);
      const size = figure.offsetWidth;
      const bob = Math.sin(clock * 1.6) * size * 0.012 * wide;
      const lean = Math.sin(clock * 0.8) * 1.5 * wide;
      const pop = (0.9 + shown * 0.1) * (1 + kick * 0.07 + bands[0] * 0.03);
      figure.style.transform = `translate(-50%, -50%) translateY(${bob.toFixed(2)}px) rotate(${lean.toFixed(2)}deg) scale(${pop.toFixed(3)})`;
      for (const { piece, element } of joints) {
        const { reach = 0, rate = 1, phase = 0 } = piece;
        const sway = Math.sin(clock * rate + phase) + Math.sin(clock * rate * 2.7 + phase * 1.3) * 0.2;
        const turn = sway * reach * wide + kick * (piece.kick ?? 0);
        element.style.transform = `rotate(${turn.toFixed(2)}deg)`;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
      last = now;
      width = root.clientWidth;
      height = root.clientHeight;

      const levels = read.current(now);
      const goals = [levels[0], levels[1], levels[2], Math.max(levels[3], levels[4])].map(goal => (Number.isFinite(goal) ? goal : 0));
      goals.forEach((goal, i) => {
        const [up, down] = rates[i];
        bands[i] += (goal * (calm ? 0.35 : 1) - bands[i]) * ease(goal > bands[i] ? up : down, dt);
      });
      const loudness = (goals[0] + goals[1] + goals[2] + goals[3]) / 4;
      energy += (loudness - energy) * ease(loudness > energy ? 2 : 1, dt);
      // A kick: everyone lurches forward and veers a little.
      if (armed && goals[0] > 0.55 && now - lastKick > 250 && !calm) {
        kick = 1;
        lastKick = now;
        armed = false;
        for (const body of bodies) if (!body.held) heading(body, Math.atan2(body.dy, body.dx) + pick(-0.25, 0.25));
      } else if (goals[0] < 0.3) {
        armed = true;
      }
      kick *= Math.exp(-6 * dt);

      const base = cruise();
      for (const body of bodies) {
        body.bonk *= Math.exp(-8 * dt);
        if (!body.held) {
          const goal = base * body.pace * (1 + energy * 1.3);
          body.speed += (goal - body.speed) * ease(body.speed > goal ? 1.2 : 2, dt);
          const step = (body.speed + base * 2.4 * kick) * dt;
          body.x += body.dx * step;
          body.y += body.dy * step;
          // Bounces only when heading out, so a star left outside (after the window
          // shrinks) comes back in on its own.
          let hit = false;
          if ((body.x < body.radius && body.dx < 0) || (body.x > width - body.radius && body.dx > 0)) {
            body.dx = -body.dx;
            hit = true;
          }
          if ((body.y < body.radius && body.dy < 0) || (body.y > height - body.radius && body.dy > 0)) {
            body.dy = -body.dy;
            hit = true;
          }
          if (hit) {
            body.bonk = 1;
            body.spin = -body.spin;
          }
        }
        body.angle += body.spin * dt * (1 + energy * 1.5 + kick * 2);
        draw(body);
      }
      pose(dt);
      frame = requestAnimationFrame(tick);
    };

    // Sets a star off: the sky's from right where the sky drew it, a visitor's from where
    // it sits on the page above.
    const place = (body: Body) => {
      const base = cruise();
      body.held = null;
      body.bonk = 0;
      heading(body, pick(0, Math.PI * 2));
      body.speed = base * 2.5;
      if (body.sky === null) {
        const [x, y] = (body.element.dataset.spot ?? "").split(",").map(Number);
        body.x = (Number.isFinite(x) ? x : pick(0.15, 0.85)) * width;
        body.y = (Number.isFinite(y) ? y : pick(0.15, 0.85)) * height;
        body.angle = pick(-12, 12);
        body.radius = body.element.offsetWidth * 0.45;
        body.spin = randomSign() * pick(6, 16);
      } else {
        const star = link.current.stars[body.sky];
        const box = root.getBoundingClientRect();
        const radius = star?.radius ?? height * 0.07;
        body.x = star ? star.x - box.left : pick(0.15, 0.85) * width;
        body.y = star ? star.y - box.top : pick(0.15, 0.85) * height;
        body.angle = star ? (star.angle * 180) / Math.PI : pick(0, 72);
        body.radius = radius * 0.85;
        body.element.style.setProperty("--r", `${radius}px`);
        body.pool?.style.setProperty("--r", `${radius}px`);
        body.pool?.style.setProperty("--reach", `${height * 0.28}px`);
        body.spin = randomSign() * pick(8, 22);
      }
      draw(body);
    };

    // Keeps the list of stars in step with the page: new ones join (and set off at once
    // if the playground is already going), removed ones drop out.
    const collect = () => {
      const known = new Map(bodies.map(body => [body.element, body]));
      bodies = [...root.querySelectorAll<HTMLElement>("[data-body]")].map(element => {
        const existing = known.get(element);
        if (existing) return existing;
        const sky = element.dataset.sky === undefined ? null : Number(element.dataset.sky);
        const body: Body = {
          element, sky, band: sky ?? bandOf(element.dataset.body ?? ""),
          pool: sky === null ? null : root.querySelector<HTMLElement>(`[data-pool="${sky}"]`),
          x: 0, y: 0, dx: 1, dy: 0, speed: 0, pace: pick(0.8, 1.25), angle: 0, spin: 0, radius: 40, bonk: 0, held: null,
        };
        if (live) place(body);
        return body;
      });
    };
    sync.current = collect;
    collect();

    // The stars come loose; afkxn fades in.
    const start = () => {
      if (live) return;
      live = true;
      width = root.clientWidth;
      height = root.clientHeight;
      const sky = link.current;
      for (const body of bodies) place(body);
      sky.loose = true;
      root.dataset.live = "";
      clock = 0;
      shown = 0;
      pose(0);
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (!live) return;
      live = false;
      link.current.loose = false;
      delete root.dataset.live;
      cancelAnimationFrame(frame);
      frame = 0;
    };

    // Live only while the playground fills the screen.
    const observer = new IntersectionObserver(([entry]) => (entry.intersectionRatio > 0.97 ? start() : stop()), { root: scroller, threshold: [0, 0.5, 0.97, 1] });
    observer.observe(section);

    // Grab and throw: whatever's held follows the pointer, and flies off the way it was
    // moving when let go.
    const bodyAt = (event: PointerEvent) => {
      const element = event.target instanceof Element ? event.target.closest("[data-body]") : null;
      return element ? bodies.find(each => each.element === element) : undefined;
    };
    const grab = (event: PointerEvent) => {
      const body = bodyAt(event);
      if (!live || !body || body.held) return;
      event.preventDefault();
      body.element.setPointerCapture(event.pointerId);
      const box = root.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      body.held = { pointer: event.pointerId, offsetX: x - body.x, offsetY: y - body.y, trail: [{ x: body.x, y: body.y, t: event.timeStamp }] };
      body.element.dataset.held = "";
      root.dataset.grabbed = "";
    };
    const drag = (event: PointerEvent) => {
      const body = bodyAt(event);
      const held = body?.held;
      if (!body || !held || held.pointer !== event.pointerId) return;
      const box = root.getBoundingClientRect();
      body.x = Math.min(Math.max(event.clientX - box.left - held.offsetX, 0), width);
      body.y = Math.min(Math.max(event.clientY - box.top - held.offsetY, 0), height);
      held.trail.push({ x: body.x, y: body.y, t: event.timeStamp });
      while (held.trail.length > 2 && event.timeStamp - held.trail[0].t > 100) held.trail.shift();
    };
    const release = (event: PointerEvent) => {
      const body = bodyAt(event);
      const held = body?.held;
      if (!body || !held || held.pointer !== event.pointerId) return;
      const first = held.trail[0];
      const elapsed = Math.max((event.timeStamp - first.t) / 1000, 0.016);
      const vx = (body.x - first.x) / elapsed;
      const vy = (body.y - first.y) / elapsed;
      const speed = Math.hypot(vx, vy);
      if (speed > 30) {
        body.dx = vx / speed;
        body.dy = vy / speed;
        body.speed = Math.min(speed, 3500);
        body.spin = Math.sign(vx || 1) * Math.min(speed * 0.15, 540);
      }
      body.held = null;
      delete body.element.dataset.held;
      if (body.element.hasPointerCapture(event.pointerId)) body.element.releasePointerCapture(event.pointerId);
    };
    root.addEventListener("pointerdown", grab);
    root.addEventListener("pointermove", drag);
    root.addEventListener("pointerup", release);
    root.addEventListener("pointercancel", release);

    return () => {
      observer.disconnect();
      stop();
      sync.current = () => {};
      root.removeEventListener("pointerdown", grab);
      root.removeEventListener("pointermove", drag);
      root.removeEventListener("pointerup", release);
      root.removeEventListener("pointercancel", release);
    };
  }, [link]);

  useEffect(() => sync.current(), [visitors]);

  return <div ref={field} className="playground">
    <svg className="svg-defs" aria-hidden="true">
      {/* The sky's star look: a soft white core and a wide white glow, scaled with each star. */}
      <filter id="play-star-glow" filterUnits="userSpaceOnUse" x="-1.6" y="-1.6" width="3.2" height="3.2">
        <feGaussianBlur in="SourceGraphic" stdDeviation="0.04" result="core" />
        <feGaussianBlur in="SourceGraphic" stdDeviation="0.3" result="wide" />
        <feComponentTransfer in="wide" result="glow"><feFuncA type="linear" slope="0.55" /></feComponentTransfer>
        <feMerge><feMergeNode in="glow" /><feMergeNode in="core" /></feMerge>
      </filter>
    </svg>
    {[0, 1, 2, 3].map(star => <span key={star} className="play-pool" data-pool={star} aria-hidden="true" />)}
    {/* Under the sky's stars, oldest first so newer ones sit on top, like on the page. */}
    {[...visitors].reverse().map(star => {
      const id = star.key ?? star.id;
      return <div key={id} className="play-body play-visitor" data-body={id} data-spot={`${star.x},${star.y}`} aria-hidden="true" style={{
        "--depth": seed(star.id, 4).toFixed(3),
        "--twinkle": `${3 + seed(star.id, 5) * 4}s`,
        "--bob-delay": `${seed(star.id, 2) * -8}s`,
      } as CSSProperties}>
        <span className="play-visitor-art"><StarArt color={star.color} shape={star.shape} face={star.face} /></span>
      </div>;
    })}
    {[0, 1, 2, 3].map(star => <div key={star} className="play-body play-star" data-body={`sky-${star}`} data-sky={star} aria-hidden="true">
      <svg viewBox="-1.6 -1.6 3.2 3.2"><polygon points={STAR_POINTS} fill="#fff" stroke="#fff" strokeWidth={0.2} strokeLinejoin="round" filter="url(#play-star-glow)" /></svg>
    </div>)}
    <div className="play-afkxn" aria-hidden="true">
      {RIG.map(piece => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={piece.name} src={`/afkxn-rig/${piece.name}.webp`} alt="" draggable={false} data-piece={piece.name} style={{
          left: percent(piece.x, ART.width), top: percent(piece.y, ART.height), width: percent(piece.w, ART.width), height: percent(piece.h, ART.height),
          transformOrigin: piece.pivot ? `${percent(piece.pivot[0] - piece.x, piece.w)} ${percent(piece.pivot[1] - piece.y, piece.h)}` : undefined,
        }} />
      ))}
    </div>
    <p className="play-hint">grab a star and throw it</p>
  </div>;
}
