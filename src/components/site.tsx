"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import type { Beat } from "@/data/beats";
import { linkTarget, type SiteContent } from "@/data/site";
import { BeatsPanel } from "@/components/beats-panel";
import { ExternalIcon, LinkIcon, SketchFilters, SoundIcon } from "@/components/icons";
import { LiquidSky, type SkyLink } from "@/components/liquid-sky";
import { Playground } from "@/components/playground";
import { PlayerBar } from "@/components/player-bar";
import { PlayerProvider, usePlayer } from "@/components/player";
import { Avatar } from "@/components/avatar";
import { SpeedLines } from "@/components/speed-lines";
import { StarComposer, StarField, StarNote, StarPlacing, StarTrigger, useStarGarden } from "@/components/stars";
import { Wordmark } from "@/components/wordmark";
import { useSlideMotion } from "@/lib/use-slide-motion";
import { useVisualizer } from "@/lib/use-visualizer";

/** The page. Its text, links and entry music come from /admin (see src/lib/site-settings.ts). */
export function Site({ beats, content, music }: { beats: Beat[]; content: SiteContent; music: string }) {
  return <PlayerProvider beats={beats} music={music}>
    <SketchFilters />
    <Stage content={content} />
  </PlayerProvider>;
}

function Stage({ content }: { content: SiteContent }) {
  const player = usePlayer();
  const [entered, setEntered] = useState(false);
  const [ripple, setRipple] = useState<{ x: number; y: number } | null>(null);
  const [beatsOpen, setBeatsOpen] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const hero = useRef<HTMLElement>(null);
  const slot = useRef<HTMLSpanElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const beatsButton = useRef<HTMLButtonElement>(null);
  const elsewhere = useRef<HTMLAnchorElement>(null);
  // Which link just copied something; `count` restarts the "copied" note on every click.
  const [copied, setCopied] = useState<{ label: string; text: string; count: number } | null>(null);
  const copiedTimer = useRef(0);
  const beatsPanel = useRef<HTMLElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const pageOne = useRef<HTMLDivElement>(null);
  // Where the sky's stars are, and whether they've come loose into the playground.
  const skyLink = useRef<SkyLink>({ loose: false, stars: [] });
  // Visitors' stars: writing one closes the beats panel, and placing or clicking one ripples the sky.
  const garden = useStarGarden({ onOpen: () => closeBeats(), onPlant: point => setRipple(point), onPoke: point => setRipple(point) });
  useVisualizer(stage, player.readBands, entered && player.playing && Boolean(player.current));

  // The avatar glides from the middle of the entry screen into its spot above the name,
  // and keeps to that spot as the window changes size.
  useLayoutEffect(() => {
    const frame = stage.current;
    const target = slot.current;
    const avatar = dock.current;
    if (!frame || !target || !avatar) return;
    const place = () => {
      // Layout offsets rather than the on-screen box, so the hero's slide when the beats
      // panel opens isn't counted twice (the dock follows that slide by itself in CSS).
      let x = target.offsetWidth / 2;
      let y = target.offsetHeight / 2;
      let node: HTMLElement | null = target;
      while (node && node !== frame) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      // Measured from the first page, which the dock is laid out against, so it's right even scrolled down.
      const base = frame.getBoundingClientRect();
      const origin = pageOne.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
      avatar.style.setProperty("--dock-x", `${base.left - origin.left + x}px`);
      avatar.style.setProperty("--dock-y", `${base.top - origin.top + y}px`);
      avatar.style.setProperty("--dock-size", `${target.offsetWidth}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(target);
    // The hero shrinks when the player bar appears, which moves the slot without resizing it.
    if (hero.current) observer.observe(hero.current);
    observer.observe(document.documentElement);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);

  // Space plays and pauses, unless a control has focus.
  useEffect(() => {
    if (!entered) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const focused = document.activeElement;
      if (focused instanceof HTMLButtonElement || focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement || focused?.getAttribute("role") === "slider") return;
      event.preventDefault();
      if (player.current) player.toggle();
      else player.toggleMusic();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entered, player]);

  // A star's note is pinned to the screen, so it goes when the page scrolls.
  const { setNote } = garden;
  useEffect(() => {
    const scroller = pages.current;
    if (!scroller) return;
    const onScroll = () => setNote(null);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [setNote]);

  useEffect(() => {
    if (!beatsOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeBeats(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [beatsOpen]);

  // Everything that slides leans into the move, blurs a little and trails speed lines
  // while it's fast, and settles back upright with one small swing. Each lean has its own
  // spring: the avatar is the loosest, the wide bio the stiffest.
  useSlideMotion(beatsOpen, () => {
    const page = hero.current;
    const panel = beatsPanel.current;
    return {
      lean: [
        { element: dock.current, follows: page, gain: 4.5, stiffness: 450, damping: 0.26, max: 8 },
        { element: page?.querySelector(".hero-name"), follows: page, gain: 4.5, stiffness: 500, damping: 0.28, max: 7 },
        { element: page?.querySelector(".hero-bio"), follows: page, gain: 2, stiffness: 560, damping: 0.32, max: 3 },
        { element: page?.querySelector(".hero-links"), follows: page, gain: 4.5, stiffness: 500, damping: 0.28, max: 7 },
        { element: elsewhere.current, follows: page, gain: 4.5, stiffness: 460, damping: 0.26, max: 8 },
        { element: beatsButton.current, follows: page, gain: 4.5, stiffness: 480, damping: 0.27, max: 8 },
        { element: panel?.querySelector(".beats-panel"), follows: panel, gain: 1.6, stiffness: 550, damping: 0.3, max: 4.5 },
      ],
      streak: [
        { element: page, follows: page, filter: "whoosh-hero", gain: 2.5, max: 5 },
        { element: dock.current, follows: page, filter: "whoosh-avatar", gain: 2.5, max: 5 },
        { element: panel?.querySelector(".beats-panel"), follows: panel, filter: "whoosh-panel", gain: 1.2, max: 6 },
      ],
      whoosh: [
        { element: page?.querySelector(".hero-name"), follows: page, full: 1 },
        { element: dock.current, follows: page, full: 1 },
        { element: panel, follows: panel, full: 2.4 },
      ],
    };
  });

  function openBeats() {
    setBeatsOpen(true);
    // Keyboard users land in the panel; the slide carries on underneath.
    requestAnimationFrame(() => beatsPanel.current?.querySelector<HTMLElement>(".beats-close")?.focus({ preventScroll: true }));
  }

  function closeBeats() {
    const hadFocus = beatsPanel.current?.contains(document.activeElement);
    setBeatsOpen(false);
    if (hadFocus) beatsButton.current?.focus({ preventScroll: true });
  }

  // The email link still opens the mail app, but not everyone has one set up, so it
  // also copies the address and says so. The Discord button only copies.
  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(last => ({ label, text, count: (last?.count ?? 0) + 1 }));
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(null), 1800);
  }

  // Clicking empty sky sends a ripple through it, like the one on the way in.
  function rippleSky(event: MouseEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (target !== event.currentTarget && target !== hero.current && !target.classList.contains("topbar")) return;
    setRipple({ x: event.clientX, y: event.clientY });
  }

  function enter(event: MouseEvent<HTMLButtonElement>) {
    if (entered) return;
    // Has to start inside the click, or the browser blocks the sound.
    player.startMusic();
    // A keyboard "click" has no position, so the ripple starts from the avatar.
    const fromKeyboard = event.detail === 0;
    setRipple({ x: fromKeyboard ? window.innerWidth / 2 : event.clientX, y: fromKeyboard ? window.innerHeight * 0.44 : event.clientY });
    setEntered(true);
  }

  return <div className="site" data-beats-open={beatsOpen ? "" : undefined}>
    <LiquidSky entered={entered} ripple={ripple} readBands={player.readBands} link={skyLink} />

    {/* Two screens that snap: the page, and the playground below it. Scrolling waits until the visitor is in, and stops while the beats or a star are open. */}
    <div
      ref={pages}
      className="pages"
      data-entered={entered ? "" : undefined}
      data-locked={beatsOpen || garden.mode !== "idle" ? "" : undefined}
    >
      <div ref={pageOne} className="page page-one">
        <main ref={stage} className="stage" data-entered={entered ? "" : undefined} inert={!entered} onClick={rippleSky}>
          <div className="topbar">
            <button type="button" className="icon-button" onClick={player.toggleMusic} aria-pressed={player.musicOn} aria-label={player.musicOn ? "Pause music" : "Play music"}>
              <SoundIcon muted={!player.musicOn} />
            </button>
            <StarTrigger garden={garden} label={content.labels.star} />
          </div>

          <section ref={hero} className="hero">
            <span ref={slot} className="avatar-slot" aria-hidden="true" />
            <h1 className="hero-name"><span className="visually-hidden">{content.name}</span><Wordmark text={content.name} /><SpeedLines set="wordmark" /></h1>
            <div className="hero-bio">{content.bio.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
            <nav className="hero-links" aria-label="Links">
              {content.links.map((link, index) => {
                const { href, copy, label } = linkTarget(link);
                const id = String(index);
                const onClick = copy ? () => void copyText(id, copy) : undefined;
                return <span key={index} className="hero-link">
                  {href
                    ? <a
                      className="icon-button"
                      href={href}
                      aria-label={label}
                      target={href.startsWith("http") ? "_blank" : undefined}
                      rel="noreferrer"
                      onClick={onClick}
                    >
                      <LinkIcon kind={link.kind} />
                    </a>
                    : <button type="button" className="icon-button" aria-label={label} title={copy ?? undefined} onClick={onClick}>
                      <LinkIcon kind={link.kind} />
                    </button>}
                  {/* A link shows where it goes; a copy-only button doesn't, so its note says what was copied. */}
                  {copied?.label === id && <span key={copied.count} className="copied-note" aria-hidden="true">{href ? "copied" : `copied ${copied.text}`}</span>}
                </span>;
              })}
              <span className="visually-hidden" role="status">{copied ? `${copied.text} copied` : ""}</span>
            </nav>
            <div className="hero-actions">
              {content.elsewhere.label && <a
                ref={elsewhere}
                className="glass-link hero-elsewhere"
                href={content.elsewhere.href || "#"}
                target={content.elsewhere.href ? "_blank" : undefined}
                rel="noreferrer"
              >
                {content.elsewhere.label}
                {/* Two arrows: on hover one flies out and the other comes in behind it. */}
                <span className="glass-link-arrow" aria-hidden="true"><ExternalIcon /><ExternalIcon /></span>
                <span className="visually-hidden"> (opens another site)</span>
              </a>}
              <button
                ref={beatsButton}
                type="button"
                className="solid-button hero-beats-button"
                aria-expanded={beatsOpen}
                aria-controls="beats"
                onClick={() => (beatsOpen ? closeBeats() : openBeats())}
              >{content.labels.beats}</button>
            </div>
          </section>

          {beatsOpen && <button type="button" className="sheet-backdrop" aria-label="Close beats" tabIndex={-1} onClick={closeBeats} />}
          <aside ref={beatsPanel} id="beats" className="beats-wrap" data-open={beatsOpen ? "" : undefined} inert={!beatsOpen}>
            <BeatsPanel title={content.labels.beats} onClose={closeBeats} />
            <SpeedLines set="panel" />
          </aside>

          <StarField garden={garden} />

          <PlayerBar />
        </main>

        {/* The avatar lives outside the page so it can glide from the entry screen to its spot. */}
        <div ref={dock} className="avatar-dock" data-entered={entered ? "" : undefined}>
          <Avatar asleep={!entered} readLevel={player.readLevel} />
          <SpeedLines set="avatar" />
        </div>

        {!entered && <div className="entry">
          <button type="button" className="entry-target" onClick={enter} aria-label={`Enter ${content.name}'s site with sound`}>
            <span className="entry-prompt">
              <span className="entry-text">{content.labels.enter}</span>
              {content.labels.enterHint && <span className="entry-hint">{content.labels.enterHint}</span>}
            </span>
          </button>
        </div>}
        <div className="entry-leaving" data-gone={entered ? "" : undefined} aria-hidden="true" />

        <button
          type="button"
          className="scroll-cue"
          aria-label="Scroll down to the playground"
          onClick={() => pages.current?.scrollTo({ top: pages.current.clientHeight, behavior: "smooth" })}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>

      <section className="page page-two" aria-label="Playground" inert={!entered}>
        <Playground readBands={player.readBands} link={skyLink} visitors={garden.stars} />
      </section>
    </div>

    <StarComposer garden={garden} />
    <StarNote garden={garden} />
    <StarPlacing garden={garden} />
  </div>;
}
