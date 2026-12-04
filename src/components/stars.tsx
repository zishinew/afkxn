"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { cleanText, MESSAGE_MAX, NAME_MAX, starColors, starFaces, starShapes, type Star, type StarColor, type StarLook } from "@/data/stars";
import { StarArt } from "@/components/star-art";
import { GlowStar } from "@/components/avatar";

/*
 * Visitors leave a star on the page: they pick its colour, shape and face, write a short
 * note on it, then place it anywhere in the sky. Everyone's stars float there, bobbing
 * gently; pointing at one shows its note, and clicking one makes it twinkle. On touch
 * screens, where nothing can be pointed at, tapping does both.
 */

type Point = { x: number; y: number };
type Draft = StarLook & { name: string; message: string };
type Mode = "idle" | "compose" | "place";
/** A star on the page. `key` stays the same when a just-placed star gets its real id, so it isn't redrawn. */
type Shown = Star & { key?: string };
/** An open note. A pinned one (tapped open on a touch screen) stays until closed; the rest follow the pointer or focus. */
type Note = { id: string; side: "above" | "below"; x: number; y: number; origin: number; pinned: boolean };

const REMEMBER = "afkxn-star";
const NOTE_WIDTH = 270;
const colorNames = Object.keys(starColors) as StarColor[];
const faceNames: Record<StarLook["face"], string> = { smile: "smiley", sleepy: "sleepy", wink: "winking", none: "no face" };

// The same random-looking numbers for a star every time, so each bobs in its own rhythm.
export function seed(text: string, salt: number) {
  let hash = 2166136261 ^ salt;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) / 4294967295;
}

/** Whether a click landed on open sky, rather than on text, a button or another star. */
function isOpenSky(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  return target === document.documentElement || target === document.body || target.matches(".stage, .topbar, .hero, .sky, .sky-canvas");
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function timeAgo(iso: string) {
  const seconds = (Date.parse(iso) - Date.now()) / 1000;
  if (!Number.isFinite(seconds) || seconds > -60) return "just now";
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  const [unit, size] = units.find(([, size]) => -seconds >= size)!;
  return relative.format(Math.round(seconds / size), unit);
}

// Brings back the look (and name) a visitor used last time.
function remembered(): Partial<Draft> {
  try {
    const saved = JSON.parse(localStorage.getItem(REMEMBER) ?? "{}") as Partial<Draft>;
    return {
      ...(colorNames.includes(saved.color as StarColor) && { color: saved.color }),
      ...(starShapes.includes(saved.shape as StarLook["shape"]) && { shape: saved.shape }),
      ...(starFaces.includes(saved.face as StarLook["face"]) && { face: saved.face }),
      ...(typeof saved.name === "string" && { name: saved.name.slice(0, NAME_MAX) }),
    };
  } catch {
    return {};
  }
}

export type StarGarden = ReturnType<typeof useStarGarden>;

export function useStarGarden({ onOpen, onPlant, onPoke }: { onOpen: () => void; onPlant: (point: Point) => void; onPoke: (point: Point) => void }) {
  const [stars, setStars] = useState<Shown[]>([]);
  const [mode, setMode] = useState<Mode>("idle");
  const [draft, setDraft] = useState<Draft>({ color: "butter", shape: "star", face: "smile", name: "", message: "" });
  const [error, setError] = useState("");
  const [note, setNote] = useState<Note | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  // The star that was just clicked; `count` restarts its twinkle on every click.
  const [poked, setPoked] = useState<{ id: string; count: number } | null>(null);
  const pokeTimer = useRef(0);
  const [status, setStatus] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const composer = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const noteCard = useRef<HTMLDivElement>(null);
  const trap = useRef("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/stars", { signal: controller.signal })
      .then(response => response.json())
      .then((data: { stars?: Star[] }) => setStars(current => [...current.filter(star => star.key), ...(data.stars ?? [])]))
      .catch(() => {});
    setDraft(current => ({ ...current, ...remembered() }));
    return () => controller.abort();
  }, []);

  function compose() {
    onOpen();
    setNote(null);
    setError("");
    setMode("compose");
  }

  function close(returnFocus = true) {
    setMode("idle");
    if (returnFocus) trigger.current?.focus({ preventScroll: true });
  }

  function startPlacing() {
    if (!cleanText(draft.message)) {
      setError("write something on your star first");
      return;
    }
    setError("");
    setMode("place");
  }

  async function plant(point: Point) {
    const key = `new-${Date.now()}`;
    const star = { ...draft, name: cleanText(draft.name), message: cleanText(draft.message), x: point.x, y: point.y };
    setStars(current => [{ ...star, id: key, key, createdAt: new Date().toISOString() }, ...current]);
    setFresh(key);
    setMode("idle");
    onPlant({ x: point.x * window.innerWidth, y: point.y * window.innerHeight });
    trigger.current?.focus({ preventScroll: true });
    try {
      localStorage.setItem(REMEMBER, JSON.stringify({ color: star.color, shape: star.shape, face: star.face, name: star.name }));
    } catch {}

    const response = await fetch("/api/stars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...star, website: trap.current }),
    }).catch(() => null);
    const data = (await response?.json().catch(() => null)) as { star?: Star; error?: string } | null;
    if (response?.ok && data?.star) {
      const saved = data.star;
      setStars(current => current.map(item => (item.key === key ? { ...saved, key } : item)));
      setDraft(current => ({ ...current, message: "" }));
      setStatus("Your star is in the sky.");
    } else {
      setStars(current => current.filter(item => item.key !== key));
      setError(data?.error ?? "couldn't place your star, try again");
      setMode("compose");
    }
    window.setTimeout(() => setFresh(current => (current === key ? null : current)), 1400);
  }

  // Somewhere open, for keyboard users and anyone who'd rather not choose.
  function plantAnywhere() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    let spot: Point = { x: 0.1 + Math.random() * 0.8, y: 0.15 + Math.random() * 0.7 };
    for (let tries = 0; tries < 80; tries++) {
      const x = 0.06 + Math.random() * 0.88;
      const y = 0.12 + Math.random() * 0.78;
      if (!isOpenSky(document.elementFromPoint(x * width, y * height))) continue;
      if (stars.some(star => Math.hypot((star.x - x) * width, (star.y - y) * height) < 56)) continue;
      spot = { x, y };
      break;
    }
    void plant(spot);
  }

  function showNote(id: string, element: HTMLElement, pinned: boolean) {
    // While placing a star, the pointer is busy; notes would only get in the way.
    if (mode === "place") return;
    const box = element.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    const width = Math.min(NOTE_WIDTH, window.innerWidth - 24);
    const x = Math.min(window.innerWidth - 12 - width, Math.max(12, middle - width / 2));
    const above = box.top + box.height / 2 > window.innerHeight * 0.5;
    setNote({ id, side: above ? "above" : "below", x, y: above ? window.innerHeight - box.top + 2 : box.bottom + 2, origin: middle - x, pinned });
    if (pinned && mode === "compose") close(false);
  }

  /** Hides a note that was only showing because the star was pointed at or focused. */
  function hideNote(id: string) {
    setNote(current => (current?.id === id && !current.pinned ? null : current));
  }

  /** A click on a star: it spins and sparkles, and the sky ripples out from it. On touch screens it also opens or closes the note. */
  function poke(id: string, element: HTMLElement, touch: boolean) {
    const box = element.getBoundingClientRect();
    // Clicked again mid-spin: start the spin over. (Swapping in a fresh drawing would do it
    // too, but a fresh one can't ease back into the sky afterwards; it would just snap.)
    element.querySelector(".star-art")?.getAnimations().forEach(animation => {
      if (animation instanceof CSSAnimation && animation.animationName === "star-poke") animation.currentTime = 0;
    });
    setPoked(current => ({ id, count: (current?.count ?? 0) + 1 }));
    window.clearTimeout(pokeTimer.current);
    pokeTimer.current = window.setTimeout(() => setPoked(null), 1100);
    onPoke({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    if (touch) {
      if (note?.id === id && note.pinned) setNote(null);
      else showNote(id, element, true);
    }
  }

  // Keep the latest functions for the listeners below, which are set up once per mode.
  const latest = useRef({ plant, close });
  latest.current = { plant, close };

  // Escape backs out one step: placing → writing → closed. It also closes an open note.
  useEffect(() => {
    if (mode === "idle" && !note) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (mode === "place") setMode("compose");
      else if (mode === "compose") latest.current.close();
      else setNote(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, note]);

  // Clicking away closes the writing card or the note.
  useEffect(() => {
    if (mode !== "compose" && !note) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (mode === "compose" && !composer.current?.contains(target) && !trigger.current?.contains(target)) latest.current.close(false);
      if (note && !noteCard.current?.contains(target) && !(target instanceof Element && target.closest(`[data-star="${note.id}"]`))) setNote(null);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [mode, note]);

  useEffect(() => {
    if (mode === "compose") composer.current?.focus({ preventScroll: true });
  }, [mode]);

  // Placing: the star follows the pointer and goes wherever the sky is clicked.
  useEffect(() => {
    if (mode !== "place") return;
    const root = document.documentElement;
    root.dataset.placing = "";
    hint.current?.querySelector("button")?.focus({ preventScroll: true });
    const move = (event: PointerEvent) => {
      const star = ghost.current;
      if (!star) return;
      if (event.pointerType === "touch") {
        delete star.dataset.show;
        return;
      }
      star.style.translate = `${event.clientX}px ${event.clientY}px`;
      star.dataset.show = "";
      star.toggleAttribute("data-blocked", !isOpenSky(event.target));
    };
    const click = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(".star-hint")) return;
      // While placing, a click only places; it doesn't also press whatever was under it.
      event.preventDefault();
      event.stopPropagation();
      if (isOpenSky(event.target) && event.detail > 0) {
        void latest.current.plant({ x: event.clientX / window.innerWidth, y: event.clientY / window.innerHeight });
        return;
      }
      const box = hint.current;
      box?.classList.remove("star-hint-nudge");
      void box?.offsetWidth;
      box?.classList.add("star-hint-nudge");
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("click", click, true);
    return () => {
      delete root.dataset.placing;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("click", click, true);
    };
  }, [mode]);

  return {
    stars, mode, draft, setDraft, error, note, setNote, fresh, poked, status,
    trigger, composer, ghost, hint, noteCard, trap,
    compose, close, startPlacing, plantAnywhere, showNote, hideNote, poke, back: () => setMode("compose"),
  };
}

export function StarTrigger({ garden, label = "leave a star" }: { garden: StarGarden; label?: string }) {
  const open = garden.mode === "compose";
  return <button
    ref={garden.trigger}
    type="button"
    className="glass-link star-trigger"
    aria-expanded={open}
    aria-controls="star-composer"
    onClick={() => (open ? garden.close() : garden.compose())}
  >
    <StarArt color="butter" shape="star" face="smile" className="star-trigger-art" />
    {label}
  </button>;
}

/** Everyone's stars, floating in the sky behind the page. */
export function StarField({ garden }: { garden: StarGarden }) {
  const { stars, note, fresh, poked } = garden;
  const field = useRef<HTMLDivElement>(null);
  // How the last press happened, so a tap on a touch screen can open the note that a mouse would get by pointing.
  const pressedWith = useRef("mouse");

  // Marks the stars that sit behind the text, so CSS can fade them back. Rechecked when
  // the window changes size and when the page slides for the beats panel.
  useEffect(() => {
    const mark = () => {
      const blocks = [...document.querySelectorAll(".hero-name, .hero-bio > p, .hero-links, .hero-actions")].map(block => block.getBoundingClientRect());
      field.current?.querySelectorAll<HTMLElement>(".star").forEach(star => {
        const x = (parseFloat(star.style.left) / 100) * window.innerWidth;
        const y = (parseFloat(star.style.top) / 100) * window.innerHeight;
        star.toggleAttribute("data-behind", blocks.some(box => x > box.left - 10 && x < box.right + 10 && y > box.top - 10 && y < box.bottom + 10));
      });
    };
    mark();
    const hero = document.querySelector(".hero");
    window.addEventListener("resize", mark);
    hero?.addEventListener("transitionend", mark);
    return () => {
      window.removeEventListener("resize", mark);
      hero?.removeEventListener("transitionend", mark);
    };
  }, [stars]);

  // The stars drift a little against the pointer, nearer ones more, like the sky has depth.
  useEffect(() => {
    const layer = field.current;
    if (!layer) return;
    const target = { x: 0, y: 0 };
    const now = { x: 0, y: 0 };
    let frame = 0;
    const step = () => {
      now.x += (target.x - now.x) * 0.05;
      now.y += (target.y - now.y) * 0.05;
      layer.style.setProperty("--px", now.x.toFixed(3));
      layer.style.setProperty("--py", now.y.toFixed(3));
      frame = Math.abs(target.x - now.x) + Math.abs(target.y - now.y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      target.x = (event.clientX / window.innerWidth) * 2 - 1;
      target.y = (event.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={field} className="star-field" role="group" aria-label="Stars left by visitors">
    {/* Oldest first, so newer stars sit on top. */}
    {stars.map((star, index) => ({ star, index })).reverse().map(({ star, index }) => {
      const key = star.key ?? star.id;
      const isFresh = fresh === key;
      const isPoked = poked?.id === star.id;
      const open = note?.id === star.id;
      return <button
        key={key}
        type="button"
        className="star"
        data-star={star.id}
        data-fresh={isFresh ? "" : undefined}
        data-open={open ? "" : undefined}
        data-poked={isPoked ? "" : undefined}
        aria-label={`Star from ${star.name || "someone"}`}
        aria-describedby={open ? "star-note" : undefined}
        onPointerEnter={event => event.pointerType !== "touch" && garden.showNote(star.id, event.currentTarget, false)}
        onPointerLeave={event => event.pointerType !== "touch" && garden.hideNote(star.id)}
        onPointerDown={event => (pressedWith.current = event.pointerType)}
        onFocus={event => event.currentTarget.matches(":focus-visible") && garden.showNote(star.id, event.currentTarget, false)}
        onBlur={() => garden.hideNote(star.id)}
        onClick={event => garden.poke(star.id, event.currentTarget, event.detail > 0 && pressedWith.current === "touch")}
        style={{
          left: `${star.x * 100}%`,
          top: `${star.y * 100}%`,
          "--i": index,
          "--depth": seed(star.id, 4).toFixed(3),
          "--bob": `${5 + seed(star.id, 1) * 3}s`,
          "--twinkle": `${3 + seed(star.id, 5) * 4}s`,
          "--bob-delay": `${seed(star.id, 2) * -8}s`,
          "--turn": `${(seed(star.id, 3) - 0.5) * 22}deg`,
          "--ring": starColors[star.color],
        } as CSSProperties}
      >
        <span className="star-float"><StarArt color={star.color} shape={star.shape} face={star.face} /></span>
        {(isFresh || isPoked) && <span key={isPoked ? `poke-${poked.count}` : "fresh"} className="star-sparks" aria-hidden="true">
          {isPoked && <><span className="star-ring" /><span className="star-ring star-ring-late" /></>}
          {Array.from({ length: 7 }, (_, i) => <span key={i} className="avatar-bit" style={{
            "--angle": `${i * (360 / 7) + seed(key, i + (poked?.count ?? 0)) * 30}deg`,
            "--distance": `${34 + seed(key, i + 9) * 26}px`,
            "--spin": `${(seed(key, i + 20) - 0.5) * 160}deg`,
            "--size": `${8 + seed(key, i + 30) * 8}px`,
          } as CSSProperties}><GlowStar /></span>)}
        </span>}
      </button>;
    })}
    <span className="visually-hidden" role="status">{garden.status}</span>
  </div>;
}

export function StarComposer({ garden }: { garden: StarGarden }) {
  const { draft, setDraft, error } = garden;
  if (garden.mode !== "compose") return null;
  const set = (change: Partial<Draft>) => setDraft(current => ({ ...current, ...change }));
  const length = [...draft.message].length;
  const submitOnEnter = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      garden.startPlacing();
    }
  };

  return <div ref={garden.composer} id="star-composer" className="star-composer" role="dialog" aria-labelledby="star-composer-title" tabIndex={-1}>
    <header className="star-composer-head">
      <h2 id="star-composer-title">leave a star</h2>
      <button type="button" className="beats-close" onClick={() => garden.close()} aria-label="Close">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={2} strokeLinecap="round" /></svg>
      </button>
    </header>

    <div className="star-preview" aria-hidden="true"><span className="star-float"><StarArt color={draft.color} shape={draft.shape} face={draft.face} /></span></div>

    <form className="star-form" onSubmit={event => { event.preventDefault(); garden.startPlacing(); }}>
      <div className="star-row" role="radiogroup" aria-labelledby="star-color-label">
        <span id="star-color-label" className="star-row-label">colour</span>
        <div className="star-options">
          {colorNames.map(color => <label key={color} className="star-option star-swatch" title={color} style={{ "--swatch": starColors[color] } as CSSProperties}>
            <input type="radio" name="star-color" value={color} checked={draft.color === color} onChange={() => set({ color })} className="visually-hidden" />
            <span className="visually-hidden">{color}</span>
          </label>)}
        </div>
      </div>
      <div className="star-row" role="radiogroup" aria-labelledby="star-shape-label">
        <span id="star-shape-label" className="star-row-label">shape</span>
        <div className="star-options">
          {starShapes.map(shape => <label key={shape} className="star-option" title={shape}>
            <input type="radio" name="star-shape" value={shape} checked={draft.shape === shape} onChange={() => set({ shape })} className="visually-hidden" />
            <StarArt color={draft.color} shape={shape} face="none" />
            <span className="visually-hidden">{shape}</span>
          </label>)}
        </div>
      </div>
      <div className="star-row" role="radiogroup" aria-labelledby="star-face-label">
        <span id="star-face-label" className="star-row-label">face</span>
        <div className="star-options">
          {starFaces.map(face => <label key={face} className="star-option" title={faceNames[face]}>
            <input type="radio" name="star-face" value={face} checked={draft.face === face} onChange={() => set({ face })} className="visually-hidden" />
            <StarArt color={draft.color} shape={draft.shape} face={face} closeUp />
            <span className="visually-hidden">{faceNames[face]}</span>
          </label>)}
        </div>
      </div>

      <label className="star-input-wrap">
        <span className="visually-hidden">Your name (optional)</span>
        <input className="star-input" placeholder="your name (optional)" maxLength={NAME_MAX} value={draft.name} onChange={event => set({ name: event.target.value })} autoComplete="nickname" />
      </label>
      <label className="star-input-wrap">
        <span className="visually-hidden">Your note</span>
        <textarea className="star-input star-message" placeholder="write something on your star…" maxLength={MESSAGE_MAX} rows={3} value={draft.message} onChange={event => set({ message: event.target.value })} onKeyDown={submitOnEnter} />
        <span className="star-count" aria-hidden="true">{length}/{MESSAGE_MAX}</span>
      </label>
      {/* Left empty by people; bots fill it in. */}
      <div className="star-trap" aria-hidden="true">
        <label>website <input tabIndex={-1} autoComplete="off" onChange={event => { garden.trap.current = event.target.value; }} /></label>
      </div>

      {error && <p className="star-error" role="alert">{error}</p>}
      <button type="submit" className="solid-button star-submit" disabled={!draft.message.trim()}>place it in the sky</button>
    </form>
  </div>;
}

/** While placing: the star under the pointer and a bar with what to do. */
export function StarPlacing({ garden }: { garden: StarGarden }) {
  if (garden.mode !== "place") return null;
  const { draft } = garden;
  return <>
    <div ref={garden.ghost} className="star-ghost" aria-hidden="true"><StarArt color={draft.color} shape={draft.shape} face={draft.face} /></div>
    <div ref={garden.hint} className="star-hint" role="dialog" aria-label="Place your star">
      <span className="star-hint-text">pick a spot in the sky for your star</span>
      <button type="button" className="star-hint-button" onClick={garden.plantAnywhere}>anywhere</button>
      <button type="button" className="star-hint-button" onClick={garden.back}>back</button>
    </div>
  </>;
}

export function StarNote({ garden }: { garden: StarGarden }) {
  const { note } = garden;
  const star = note && garden.stars.find(item => item.id === note.id);
  if (!note || !star) return null;
  return <div
    ref={garden.noteCard}
    id="star-note"
    className="star-note"
    role={note.pinned ? "dialog" : "tooltip"}
    aria-label={note.pinned ? `Star from ${star.name || "someone"}` : undefined}
    data-side={note.side}
    data-pinned={note.pinned ? "" : undefined}
    style={{ "--note-x": `${note.x}px`, "--note-y": `${note.y}px`, "--note-origin": `${note.origin}px` } as CSSProperties}
  >
    <div className="star-note-head">
      <StarArt color={star.color} shape={star.shape} face={star.face} className="star-note-art" />
      <div className="star-note-who">
        <span className="star-note-name">{star.name || "someone"}</span>
        <span className="star-note-time">{timeAgo(star.createdAt)}</span>
      </div>
      {note.pinned && <button type="button" className="beats-close" onClick={() => garden.setNote(null)} aria-label="Close">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={2} strokeLinecap="round" /></svg>
      </button>}
    </div>
    <p className="star-note-message">{star.message}</p>
  </div>;
}
