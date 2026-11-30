"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { PlayIcon, SkipIcon } from "@/components/icons";
import { formatTime, usePlayer } from "@/components/player";

function Progress() {
  const player = usePlayer();
  const fill = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const dragging = useRef(false);
  const { audio } = player;

  // Redrawn every frame rather than through React, so it glides.
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const element = audio();
      const duration = element && Number.isFinite(element.duration) ? element.duration : 0;
      const time = element?.currentTime ?? 0;
      const fraction = duration ? Math.min(time / duration, 1) : 0;
      fill.current?.style.setProperty("--progress", `${fraction * 100}%`);
      if (clock.current) clock.current.textContent = `${formatTime(time)} / ${formatTime(duration || undefined)}`;
      if (track.current) {
        track.current.setAttribute("aria-valuenow", String(Math.round(time)));
        track.current.setAttribute("aria-valuemax", String(Math.round(duration)));
        track.current.setAttribute("aria-valuetext", `${formatTime(time)} of ${formatTime(duration || undefined)}`);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [audio]);

  const seekTo = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    player.seek((event.clientX - rect.left) / rect.width);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const element = audio();
    if (!element || !Number.isFinite(element.duration)) return;
    const by = event.key === "ArrowRight" || event.key === "ArrowUp" ? 5 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -5 : 0;
    if (!by) return;
    event.preventDefault();
    player.seek((element.currentTime + by) / element.duration);
  };

  return <>
    <div
      ref={track}
      className="progress"
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      onKeyDown={onKey}
      onPointerDown={event => { dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); seekTo(event); }}
      onPointerMove={event => { if (dragging.current) seekTo(event); }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }}
    >
      <span ref={fill} className="progress-track" aria-hidden="true"><span className="progress-thumb" /></span>
    </div>
    <span ref={clock} className="playbar-time">0:00 / –:––</span>
  </>;
}

export function PlayerBar() {
  const player = usePlayer();
  // Only shows once a beat from the list has been played; the site music never appears here.
  const beat = player.current;
  if (!beat) return null;
  const meta = [beat.bpm ? `${beat.bpm} bpm` : "", beat.key ?? ""].filter(Boolean).join(" · ");
  return <div className="playbar" role="region" aria-label="Player">
    <div className="flex items-center gap-0.5">
      <button type="button" className="playbar-button playbar-skip" onClick={player.previous} aria-label="Previous beat"><SkipIcon back /></button>
      <button type="button" className="playbar-button" onClick={player.toggle} aria-label={player.playing ? "Pause" : "Play"}><PlayIcon playing={player.playing} /></button>
      <button type="button" className="playbar-button playbar-skip" onClick={player.next} aria-label="Next beat"><SkipIcon /></button>
    </div>
    <div className="playbar-info">
      <span className="playbar-title">{beat.title}</span>
      {meta && <span className="playbar-meta">{meta}</span>}
    </div>
    <Progress />
  </div>;
}
