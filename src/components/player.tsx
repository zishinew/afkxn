"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Beat } from "@/data/beats";

type Player = {
  beats: Beat[];
  /** The beat in the player bar; null until a visitor plays one from the list. */
  current: Beat | null;
  playing: boolean;
  /** Whether the looping site music is playing. */
  musicOn: boolean;
  /** Starts the site music. Must be called from a click. */
  startMusic: () => void;
  toggleMusic: () => void;
  /** Plays a beat from the top, or pauses/resumes it if it's already the current one. */
  play: (beat: Beat) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (fraction: number) => void;
  /** The beat's audio element, for things that redraw every frame (the progress line). */
  audio: () => HTMLAudioElement | null;
  /** The low end of whatever is playing right now, 0 to 1. Cheap enough to call every frame. */
  readLevel: () => number;
  /**
   * How hard each part of whatever is playing is hitting right now, 0 to 1, in five bands:
   * kick and 808, bass, mids, upper mids, highs (all zero when nothing plays). Each band is
   * measured against its own recent quiet and loud, so a quiet mix still moves and a loud
   * one doesn't sit at the top. Pass the animation frame's timestamp: everything drawing
   * in the same frame gets the same reading. Overwritten every frame, so read it straight away.
   */
  readBands: (now: number) => Float32Array;
};

// Spectrum steps (about 94 Hz each) for each band of readBands.
const BANDS: [number, number][] = [[1, 2], [3, 6], [7, 18], [19, 48], [49, 120]];

const PlayerContext = createContext<Player | null>(null);

export function usePlayer() {
  const player = useContext(PlayerContext);
  if (!player) throw new Error("usePlayer must be used inside PlayerProvider");
  return player;
}

function makeAudio(src?: string) {
  const audio = new Audio();
  // Nothing downloads until it plays. Supabase charges for every byte it sends, and the
  // entry music used to download on every visit, even for people who never clicked in.
  audio.preload = "none";
  // Lets the level meter read files from Supabase Storage later (it sends CORS headers).
  audio.crossOrigin = "anonymous";
  if (src) audio.src = src;
  return audio;
}

/**
 * Two sources: the site music, which loops from the moment the visitor clicks in and
 * never shows in the player, and the beats from the list, which do. Playing a beat
 * pauses the music, and turning the music back on pauses the beat.
 */
export function PlayerProvider({ beats, music, children }: { beats: Beat[]; music: string; children: ReactNode }) {
  const beatRef = useRef<HTMLAudioElement | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const graph = useRef<{ context: AudioContext; analyser: AnalyserNode; bins: Uint8Array<ArrayBuffer>; spectrum: AnalyserNode; spectrumBins: Float32Array<ArrayBuffer>; wired: WeakSet<HTMLAudioElement> } | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const latest = useRef({ beats, currentId });
  latest.current = { beats, currentId };

  // Browsers only allow audio graphs after a click, so it's built on the first play.
  const wire = useCallback((element: HTMLAudioElement) => {
    try {
      if (!graph.current) {
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.6;
        // A second, quicker meter for readBands. Sound passes through both unchanged.
        const spectrum = context.createAnalyser();
        spectrum.fftSize = 512;
        spectrum.smoothingTimeConstant = 0.3;
        analyser.connect(spectrum);
        spectrum.connect(context.destination);
        graph.current = { context, analyser, bins: new Uint8Array(analyser.frequencyBinCount), spectrum, spectrumBins: new Float32Array(spectrum.frequencyBinCount), wired: new WeakSet() };
      }
      const current = graph.current;
      if (current.context.state === "suspended") void current.context.resume();
      if (!current.wired.has(element)) {
        current.context.createMediaElementSource(element).connect(current.analyser);
        current.wired.add(element);
      }
    } catch {
      // No meter, but the sound still plays straight from the element.
    }
  }, []);

  const start = useCallback((beat: Beat) => {
    const audio = beatRef.current;
    if (!audio) return;
    wire(audio);
    if (!audio.src.endsWith(beat.audioUrl)) audio.src = beat.audioUrl;
    audio.currentTime = 0;
    setCurrentId(beat.id);
    void audio.play().catch(() => setPlaying(false));
  }, [wire]);

  useEffect(() => {
    const beat = makeAudio();
    const loop = makeAudio(music);
    loop.loop = true;
    beatRef.current = beat;
    musicRef.current = loop;
    const onBeatPlay = () => { setPlaying(true); loop.pause(); };
    const onBeatPause = () => setPlaying(false);
    const onBeatEnded = () => {
      const { beats: list, currentId: id } = latest.current;
      if (list.length < 2) return;
      const index = list.findIndex(item => item.id === id);
      start(list[(index + 1) % list.length]);
    };
    const onMusicPlay = () => { setMusicOn(true); beat.pause(); };
    const onMusicPause = () => setMusicOn(false);
    beat.addEventListener("play", onBeatPlay);
    beat.addEventListener("pause", onBeatPause);
    beat.addEventListener("ended", onBeatEnded);
    loop.addEventListener("play", onMusicPlay);
    loop.addEventListener("pause", onMusicPause);
    return () => {
      beat.pause();
      loop.pause();
      beat.removeEventListener("play", onBeatPlay);
      beat.removeEventListener("pause", onBeatPause);
      beat.removeEventListener("ended", onBeatEnded);
      loop.removeEventListener("play", onMusicPlay);
      loop.removeEventListener("pause", onMusicPause);
      void graph.current?.context.close();
      graph.current = null;
    };
  }, [music, start]);

  const startMusic = useCallback(() => {
    const loop = musicRef.current;
    if (!loop) return;
    wire(loop);
    void loop.play().catch(() => setMusicOn(false));
  }, [wire]);

  const toggleMusic = useCallback(() => {
    const loop = musicRef.current;
    if (!loop) return;
    if (loop.paused) startMusic();
    else loop.pause();
  }, [startMusic]);

  const play = useCallback((beat: Beat) => {
    const audio = beatRef.current;
    if (!audio) return;
    if (latest.current.currentId === beat.id) {
      wire(audio);
      if (audio.paused) void audio.play().catch(() => setPlaying(false));
      else audio.pause();
      return;
    }
    start(beat);
  }, [start, wire]);

  const toggle = useCallback(() => {
    const { beats: list, currentId: id } = latest.current;
    const beat = list.find(item => item.id === id);
    if (beat) play(beat);
  }, [play]);

  const step = useCallback((by: number) => {
    const { beats: list, currentId: id } = latest.current;
    if (!list.length) return;
    const index = list.findIndex(beat => beat.id === id);
    const audio = beatRef.current;
    // Going back partway through a beat restarts it first.
    if (by < 0 && audio && audio.currentTime > 3 && index >= 0) {
      audio.currentTime = 0;
      return;
    }
    start(list[(Math.max(index, 0) + by + list.length) % list.length]);
  }, [start]);

  const seek = useCallback((fraction: number) => {
    const audio = beatRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(Math.max(fraction, 0), 1) * audio.duration;
  }, []);

  const readLevel = useCallback(() => {
    const current = graph.current;
    const quiet = (beatRef.current?.paused ?? true) && (musicRef.current?.paused ?? true);
    if (!current || quiet) return 0;
    current.analyser.getByteFrequencyData(current.bins);
    // Roughly 40–200 Hz: the kick and the 808.
    let sum = 0;
    for (let i = 1; i < 6; i++) sum += current.bins[i];
    return Math.max(0, (sum / 5 / 255 - 0.35) / 0.65);
  }, []);

  const meter = useRef({ at: -1, levels: new Float32Array(BANDS.length), floor: BANDS.map(() => 255), peak: BANDS.map(() => 0) });
  const readBands = useCallback((now: number) => {
    const state = meter.current;
    if (now === state.at) return state.levels;
    const dt = state.at < 0 ? 1 / 60 : Math.min(Math.max((now - state.at) / 1000, 0), 0.1);
    state.at = now;
    const current = graph.current;
    const quiet = (beatRef.current?.paused ?? true) && (musicRef.current?.paused ?? true);
    if (!current || quiet) {
      state.levels.fill(0);
      return state.levels;
    }
    const bins = current.spectrumBins;
    current.spectrum.getFloatFrequencyData(bins);
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    // A held 808 settles between hits instead of holding the level up. Tuned against afkxn's beats.
    BANDS.forEach(([from, to], b) => {
      let sum = 0;
      for (let i = from; i <= to; i++) sum += Number.isFinite(bins[i]) ? Math.max(bins[i], -100) : -100;
      // Decibels (-100 to 0) on a 0 to 255 scale.
      const value = (sum / (to - from + 1) + 100) * 2.55;
      state.peak[b] = value > state.peak[b] ? value : state.peak[b] + (value - state.peak[b]) * ease(0.5);
      state.floor[b] += (value - state.floor[b]) * ease(value < state.floor[b] ? 8 : 2.5);
      const level = (value - state.floor[b]) / Math.max(state.peak[b] - state.floor[b], 20);
      state.levels[b] = Math.min(Math.max(level, 0), 1) ** 1.4;
    });
    return state.levels;
  }, []);

  const value = useMemo<Player>(() => ({
    beats,
    current: beats.find(beat => beat.id === currentId) ?? null,
    playing,
    musicOn,
    startMusic,
    toggleMusic,
    play,
    toggle,
    next: () => step(1),
    previous: () => step(-1),
    seek,
    audio: () => beatRef.current,
    readLevel,
    readBands,
  }), [beats, currentId, playing, musicOn, startMusic, toggleMusic, play, toggle, step, seek, readLevel, readBands]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function formatTime(seconds?: number) {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return "–:––";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
