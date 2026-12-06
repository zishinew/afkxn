"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type InputHTMLAttributes } from "react";
import { AUDIO_MAX_BYTES, audioTypes, checkUpload, COLLABORATORS_MAX, coverTypes, KEY_MAX, NOTES_MAX, parseBeatDetails, TITLE_MAX, type AdminBeat, type UploadKind } from "@/data/beats";
import { newPasswordProblem, PASSWORD_MIN } from "@/data/password";
import { defaultContent, limits, linkKindNames, linkKinds, parseSiteContent, type LinkKind, type SiteContent, type SiteLink } from "@/data/site";
import { STARS_SHOWN, type AdminStar } from "@/data/stars";
import { ExternalIcon, LinkIcon, PlayIcon, SketchFilters } from "@/components/icons";
import { LiquidSky } from "@/components/liquid-sky";
import { StarArt } from "@/components/star-art";
import { Wordmark } from "@/components/wordmark";
import { shrinkWav } from "@/lib/shrink-wav";
import { wavToMp3 } from "@/lib/to-mp3";

/**
 * afkxn's admin page: sign in with the admin password, upload beats (audio plus optional
 * cover) and show, hide, edit or delete them; change the site's text, links, button
 * labels and entry music; take down visitors' stars; and change the password. Files go
 * straight from the browser to Supabase Storage through one-time links from
 * /api/admin/uploads.
 */

type EntryMusic = { url: string; title: string; path: string | null };
type Settings = { content: SiteContent; music: EntryMusic };

class SignedOut extends Error {}

async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && url !== "/api/admin/session") throw new SignedOut(data.error);
  if (!response.ok) throw new Error(data.error ?? "something went wrong, try again");
  return data as T;
}

// Some systems leave the type off certain files; fall back to the extension.
const extensionTypes: Record<string, string> = { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/x-m4a", aac: "audio/aac", ogg: "audio/ogg", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const typeOf = (file: File) => file.type || extensionTypes[file.name.split(".").pop()?.toLowerCase() ?? ""] || "";

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const isWav = (file: File) => audioTypes[typeOf(file)] === "wav";
const needsShrinking = (file: File) => file.size > AUDIO_MAX_BYTES && isWav(file);

/** A WAV over the limit is written again at a lower bit depth so it fits (src/lib/shrink-wav.ts). Anything else is left as it is. */
async function fitAudio(file: File): Promise<{ file: File; note: string } | { error: string }> {
  if (!needsShrinking(file)) return { file, note: "" };
  try {
    const shrunk = await shrinkWav(file, AUDIO_MAX_BYTES);
    if (!shrunk) return { error: "that wav is too long to fit in 50 MB, even at 16-bit. export it as an mp3 instead" };
    return { file: shrunk.file, note: `shrunk from ${megabytes(file.size)} to ${shrunk.bits}-bit, ${shrunk.sampleRate / 1000} kHz so it fits` };
  } catch {
    return { error: "couldn't shrink that wav. export it as an mp3, or as a 16-bit wav" };
  }
}

/**
 * The entry music downloads for everyone who clicks in, and Supabase charges for every
 * byte it sends, so a WAV goes up as an mp3 (src/lib/to-mp3.ts). Anything else is
 * already compressed and goes up as it is.
 */
async function compactTrack(file: File, onProgress: (share: number) => void): Promise<{ file: File; note: string } | { error: string }> {
  if (!isWav(file)) return fitAudio(file);
  try {
    const mp3 = await wavToMp3(file, onProgress);
    return { file: mp3, note: `made into a ${megabytes(mp3.size)} mp3 from the ${megabytes(file.size)} wav, so it loads fast` };
  } catch {
    // A wav the browser can't read goes up as it is, if it fits.
    const fitted = await fitAudio(file);
    return "error" in fitted ? fitted : { file: fitted.file, note: "couldn't make it an mp3, so it went up as the wav" };
  }
}

function readDuration(file: File) {
  return new Promise<number | null>(resolve => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => done(null);
    audio.src = url;
  });
}

/** Uploads a file to storage, reporting progress from 0 to 1. Returns where it was saved. */
async function uploadFile(kind: UploadKind, file: File, onProgress: (share: number) => void) {
  const type = typeOf(file);
  const link = await api<{ path: string; uploadUrl: string }>("/api/admin/uploads", "POST", { kind, type, size: file.size });
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", link.uploadUrl);
    request.setRequestHeader("Content-Type", type);
    // Supabase sends this header with the file, so browsers and its CDN keep a copy instead
    // of downloading it from storage every time. Safe for a year: every upload gets a new
    // path, so a file never changes under its address.
    request.setRequestHeader("Cache-Control", "max-age=31536000");
    request.upload.onprogress = event => event.lengthComputable && onProgress(event.loaded / event.total);
    request.onload = () => {
      if (request.status < 300) return resolve();
      let message = "the upload didn't go through, try again";
      try {
        const reason = JSON.parse(request.responseText) as { message?: string };
        if (reason.message?.toLowerCase().includes("size")) message = "that file is too big";
        else if (reason.message?.toLowerCase().includes("mime")) message = "that file type isn't allowed";
      } catch {}
      reject(new Error(message));
    };
    request.onerror = () => reject(new Error("the upload stopped, check your connection and try again"));
    request.send(file);
  });
  onProgress(1);
  return link.path;
}

const formatTime = (seconds?: number) => (seconds ? `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}` : "");
const titleFrom = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim().slice(0, TITLE_MAX);

const tabs = { beats: "beats", site: "site", stars: "stars", password: "password" } as const;
type Tab = keyof typeof tabs;

export function Admin({ name }: { name: string }) {
  const [state, setState] = useState<"loading" | "signed-out" | "signed-in">("loading");
  const [problem, setProblem] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("beats");
  const [beats, setBeats] = useState<AdminBeat[]>([]);
  const [listError, setListError] = useState("");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [settingsError, setSettingsError] = useState("");
  // Signing in sends a ripple through the sky from where the click landed, like entering the site.
  const [ripple, setRipple] = useState<{ x: number; y: number } | null>(null);
  const lastPress = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const press = (event: PointerEvent) => {
      lastPress.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointerdown", press, { passive: true });
    return () => window.removeEventListener("pointerdown", press);
  }, []);

  async function loadSettings() {
    try {
      setSettings(await api<Settings>("/api/admin/site"));
      setSettingsError("");
    } catch (error) {
      if (error instanceof SignedOut) return setState("signed-out");
      setSettingsError((error as Error).message);
    }
  }

  function loadAll() {
    void loadBeats();
    void loadSettings();
  }

  async function loadBeats() {
    try {
      setBeats((await api<{ beats: AdminBeat[] }>("/api/admin/beats")).beats);
      setListError("");
    } catch (error) {
      if (error instanceof SignedOut) return setState("signed-out");
      setListError((error as Error).message);
    }
  }

  useEffect(() => {
    api<{ signedIn: boolean; problem: string | null }>("/api/admin/session")
      .then(session => {
        setProblem(session.problem);
        setState(session.signedIn ? "signed-in" : "signed-out");
        if (session.signedIn) loadAll();
      })
      .catch(() => setState("signed-out"));
  }, []);

  // Any request that finds the session gone drops back to the sign-in form.
  const onSignedOut = () => setState("signed-out");

  async function signOut() {
    await api("/api/admin/session", "DELETE").catch(() => {});
    preview?.pause();
    setBeats([]);
    setSettings(null);
    setState("signed-out");
  }

  return <div className="admin">
    <SketchFilters />
    <LiquidSky entered ripple={ripple} />
    <header className="admin-top">
      <a href="/" className="admin-brand">
        <span className="visually-hidden">{name} admin, back to the site</span>
        <Wordmark text={name} />
        <span className="admin-tag" aria-hidden="true">admin</span>
      </a>
      {state === "signed-in" && <nav className="admin-top-links" aria-label="account">
        <a className="glass-link" href="/" target="_blank" rel="noreferrer">
          view site
          <span className="glass-link-arrow" aria-hidden="true"><ExternalIcon /><ExternalIcon /></span>
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
        <button type="button" className="glass-link" onClick={() => void signOut()}>sign out</button>
      </nav>}
    </header>

    <main className="admin-main">
      {state === "loading" && <p className="admin-quiet">loading…</p>}
      {state === "signed-out" && <SignIn problem={problem} onSignedIn={() => {
        setRipple(lastPress.current ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 });
        setState("signed-in");
        loadAll();
      }} />}
      {state === "signed-in" && <nav className="admin-tabs" aria-label="what to change">
        {(Object.keys(tabs) as Tab[]).map(each => <button key={each} type="button" className="glass-link admin-tab" aria-pressed={tab === each} onClick={() => setTab(each)}>{tabs[each]}</button>)}
      </nav>}
      {/* Every tab stays mounted while signed in, so switching tabs keeps unsaved edits. */}
      {state === "signed-in" && <div className="admin-panel" hidden={tab !== "site"}>
        {settingsError && <p className="admin-card admin-error" role="alert">{settingsError}</p>}
        {!settings && !settingsError && <p className="admin-quiet">loading…</p>}
        {settings && <>
          <EntryMusicCard
            music={settings.music}
            beats={beats}
            onChange={music => setSettings(current => current && { ...current, music })}
            onSignedOut={onSignedOut}
          />
          <SiteEditor
            saved={settings.content}
            onSaved={content => setSettings(current => current && { ...current, content })}
            onSignedOut={onSignedOut}
          />
        </>}
      </div>}
      {state === "signed-in" && <div className="admin-panel" hidden={tab !== "beats"}>
        <Uploader onAdded={beat => setBeats(list => [beat, ...list])} onSignedOut={onSignedOut} />
        <section className="admin-card" aria-labelledby="admin-beats-title">
          <h2 id="admin-beats-title">beats <span className="admin-count">{beats.length}</span></h2>
          {listError && <p className="admin-error" role="alert">{listError}</p>}
          {!listError && !beats.length && <p className="admin-quiet">nothing uploaded yet. your first beat goes above.</p>}
          <ul className="admin-beats">
            {beats.map(beat => <BeatRow
              key={beat.id}
              beat={beat}
              onChange={next => setBeats(list => list.map(item => (item.id === next.id ? next : item)))}
              onDelete={() => setBeats(list => list.filter(item => item.id !== beat.id))}
              onSignedOut={onSignedOut}
            />)}
          </ul>
        </section>
      </div>}
      {state === "signed-in" && <div className="admin-panel" hidden={tab !== "stars"}>
        <StarsCard onSignedOut={onSignedOut} />
      </div>}
      {state === "signed-in" && <div className="admin-panel" hidden={tab !== "password"}>
        <PasswordCard onSignedOut={onSignedOut} />
      </div>}
    </main>
  </div>;
}

function SignIn({ problem, onSignedIn }: { problem: string | null; onSignedIn: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/session", "POST", { password });
      setPassword("");
      onSignedIn();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="admin-card admin-sign-in" onSubmit={submit}>
    <h1>sign in</h1>
    {problem
      ? <p className="admin-error" role="alert">admin is switched off: {problem}. see the README.</p>
      : <>
        <label className="admin-field">
          <span>password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required autoFocus />
        </label>
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button type="submit" className="admin-button" disabled={busy || !password}>{busy ? "checking…" : "sign in"}</button>
      </>}
  </form>;
}

function Uploader({ onAdded, onSignedOut }: { onAdded: (beat: AdminBeat) => void; onSignedOut: () => void }) {
  const [audio, setAudio] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [duration, setDuration] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [bpm, setBpm] = useState("");
  const [key, setKey] = useState("");
  const [tags, setTags] = useState("");
  const [collaborators, setCollaborators] = useState("");
  const [notes, setNotes] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [dragging, setDragging] = useState(false);
  const [shrinking, setShrinking] = useState(false);
  const [audioNote, setAudioNote] = useState("");
  const audioInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const busy = progress !== null || saving || shrinking;

  useEffect(() => () => {
    if (coverPreview) URL.revokeObjectURL(coverPreview);
  }, [coverPreview]);

  async function pickAudio(file: File | undefined) {
    if (!file) return;
    setError("");
    setDone("");
    setShrinking(needsShrinking(file));
    const fitted = await fitAudio(file);
    setShrinking(false);
    if ("error" in fitted) return setError(fitted.error);
    const problem = checkUpload("audio", typeOf(fitted.file), fitted.file.size);
    if (problem) return setError(problem);
    setAudio(fitted.file);
    setAudioNote(fitted.note);
    if (!title) setTitle(titleFrom(file.name));
    setDuration(await readDuration(fitted.file));
  }

  function pickCover(file: File | undefined) {
    if (!file) return;
    const problem = checkUpload("cover", typeOf(file), file.size);
    setError(problem ?? "");
    if (problem) return;
    setCover(file);
    setCoverPreview(URL.createObjectURL(file));
  }

  function clearCover() {
    setCover(null);
    setCoverPreview("");
    if (coverInput.current) coverInput.current.value = "";
  }

  function reset() {
    setAudio(null);
    setAudioNote("");
    clearCover();
    setDuration(null);
    setTitle("");
    setBpm("");
    setKey("");
    setTags("");
    setCollaborators("");
    setNotes("");
    if (audioInput.current) audioInput.current.value = "";
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const files = [...event.dataTransfer.files];
    void pickAudio(files.find(file => typeOf(file).startsWith("audio/")));
    pickCover(files.find(file => typeOf(file).startsWith("image/")));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!audio) return setError("pick the beat's audio file first");
    const parsed = parseBeatDetails({ title, bpm, key, tags, collaborators, notes, durationSeconds: duration });
    if ("error" in parsed) return setError(parsed.error);
    setError("");
    setDone("");
    const uploaded: string[] = [];
    try {
      // Audio counts for most of the bar; the cover is small.
      const share = cover ? 0.9 : 1;
      setProgress(0);
      const audioPath = await uploadFile("audio", audio, part => setProgress(part * share));
      uploaded.push(audioPath);
      const coverPath = cover ? await uploadFile("cover", cover, part => setProgress(share + part * (1 - share))) : null;
      if (coverPath) uploaded.push(coverPath);
      setProgress(null);
      setSaving(true);
      const { beat } = await api<{ beat: AdminBeat }>("/api/admin/beats", "POST", { ...parsed.details, audioPath, coverPath });
      onAdded(beat);
      setDone(`“${beat.title}” is up. it's on the site now.`);
      reset();
    } catch (failure) {
      if (uploaded.length) void api("/api/admin/uploads", "DELETE", { paths: uploaded }).catch(() => {});
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    } finally {
      setProgress(null);
      setSaving(false);
    }
  }

  return <form className="admin-card" onSubmit={submit} aria-labelledby="admin-upload-title">
    <h2 id="admin-upload-title">upload a beat</h2>
    <div
      className="admin-drop"
      data-dragging={dragging ? "" : undefined}
      data-filled={audio ? "" : undefined}
      onDragOver={event => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <label className="admin-drop-audio">
        <input ref={audioInput} type="file" accept={Object.keys(audioTypes).join(",") + ",.mp3,.wav,.m4a,.aac,.ogg"} onChange={event => void pickAudio(event.target.files?.[0])} disabled={busy} />
        {shrinking
          ? <><strong>shrinking the wav…</strong><span>it's over 50 MB, so it's being rewritten at a lower bit depth to fit. this takes a few seconds.</span></>
          : audio
            ? <><strong>{audio.name}</strong><span>{[formatTime(duration ?? undefined), megabytes(audio.size)].filter(Boolean).join(" · ")} · click to swap</span>{audioNote && <span>{audioNote}</span>}</>
            : <><strong>drop the audio here</strong><span>or click to pick a file · mp3, wav, m4a or ogg, up to 50 MB (bigger wavs get shrunk to fit)</span></>}
      </label>
      <div className="admin-drop-cover">
        <label className="admin-cover-pick" aria-label={cover ? "change cover" : "add a cover (optional)"}>
          <input ref={coverInput} type="file" accept={Object.keys(coverTypes).join(",")} onChange={event => pickCover(event.target.files?.[0])} disabled={busy} />
          {coverPreview ? <img src={coverPreview} alt="" /> : <span>cover<br />(optional)</span>}
        </label>
        {cover && <button type="button" className="admin-link" onClick={clearCover} disabled={busy}>remove</button>}
      </div>
    </div>

    <div className="admin-grid">
      <label className="admin-field admin-wide">
        <span>title</span>
        <input value={title} onChange={event => setTitle(event.target.value)} maxLength={TITLE_MAX} required disabled={busy} />
      </label>
      <label className="admin-field">
        <span>bpm</span>
        <input value={bpm} onChange={event => setBpm(event.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="148" maxLength={3} disabled={busy} />
      </label>
      <label className="admin-field">
        <span>key</span>
        <input value={key} onChange={event => setKey(event.target.value)} placeholder="F# minor" maxLength={KEY_MAX} disabled={busy} />
      </label>
      <label className="admin-field admin-wide">
        <span>tags <em>comma between each, up to 4</em></span>
        <input value={tags} onChange={event => setTags(event.target.value)} placeholder="dark, plugg" disabled={busy} />
      </label>
      <label className="admin-field admin-wide">
        <span>made with <em>optional · comma between each, up to {COLLABORATORS_MAX}</em></span>
        <input value={collaborators} onChange={event => setCollaborators(event.target.value)} placeholder="ziova, prod.heal" disabled={busy} />
      </label>
      <NotesField value={notes} onChange={setNotes} disabled={busy} />
    </div>

    {progress !== null && <div className="admin-progress">
      <progress max={1} value={progress} aria-label="upload progress" />
      <span>uploading… {Math.round(progress * 100)}%</span>
    </div>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    <p className="admin-done" role="status">{done}</p>
    <button type="submit" className="admin-button" disabled={busy || !audio}>
      {progress !== null ? "uploading…" : saving ? "saving…" : "upload beat"}
    </button>
  </form>;
}

/** Notes about a beat, with how much room is left once it's nearly full. */
function NotesField({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const left = NOTES_MAX - [...value].length;
  return <label className="admin-field admin-wide">
    <span>notes <em>optional · shown under the beat while it plays{left <= 100 ? ` · ${left} left` : ""}</em></span>
    <textarea value={value} onChange={event => onChange(event.target.value)} rows={3} maxLength={NOTES_MAX} placeholder="detune 0.3 on the lead, 808 tuned to F#, made in one night…" disabled={disabled} />
  </label>;
}

/** One small player for the whole page, so only one track plays at a time. */
let preview: HTMLAudioElement | null = null;

function playPreview(url: string, setPlaying: (playing: boolean) => void, onError: () => void) {
  preview?.pause();
  preview = new Audio(url);
  const player = preview;
  player.onpause = player.onended = () => setPlaying(false);
  void player.play().then(() => setPlaying(true), onError);
  return player;
}

function BeatRow({ beat, onChange, onDelete, onSignedOut }: { beat: AdminBeat; onChange: (beat: AdminBeat) => void; onDelete: () => void; onSignedOut: () => void }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [draft, setDraft] = useState({
    title: beat.title,
    bpm: beat.bpm ? String(beat.bpm) : "",
    key: beat.key ?? "",
    tags: (beat.tags ?? []).join(", "),
    collaborators: (beat.collaborators ?? []).join(", "),
    notes: beat.notes ?? "",
  });

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (failure) {
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const toggle = () => run(async () => onChange((await api<{ beat: AdminBeat }>(`/api/admin/beats/${beat.id}`, "PATCH", { published: !beat.published })).beat));

  const save = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseBeatDetails(draft);
    if ("error" in parsed) return setError(parsed.error);
    void run(async () => {
      onChange((await api<{ beat: AdminBeat }>(`/api/admin/beats/${beat.id}`, "PATCH", parsed.details)).beat);
      setEditing(false);
    });
  };

  const remove = () => {
    if (!confirming) return setConfirming(true);
    void run(async () => {
      await api(`/api/admin/beats/${beat.id}`, "DELETE");
      if (playing) preview?.pause();
      onDelete();
    });
  };

  function play() {
    if (playing) return preview?.pause();
    playPreview(beat.audioUrl, setPlaying, () => setError("couldn't play that file"));
  }

  const meta = [formatTime(beat.durationSeconds), beat.bpm ? `${beat.bpm} bpm` : "", beat.key ?? "", beat.collaborators ? `with ${beat.collaborators.join(", ")}` : "", ...(beat.tags ?? [])].filter(Boolean).join(" · ");

  return <li className="admin-beat" data-hidden={beat.published ? undefined : ""}>
    <div className="admin-beat-row">
      <button type="button" className="admin-play" onClick={play} aria-label={playing ? `pause ${beat.title}` : `play ${beat.title}`}>
        {beat.coverUrl && <img src={beat.coverUrl} alt="" />}
        <span><PlayIcon playing={playing} /></span>
      </button>
      <div className="admin-beat-text">
        <strong>{beat.title}</strong>
        <span>{meta || "no details"}{beat.published ? "" : " · hidden"}</span>
        {beat.notes && <span className="admin-beat-notes">{beat.notes}</span>}
      </div>
      <div className="admin-beat-actions">
        <button type="button" onClick={() => void toggle()} disabled={busy}>{beat.published ? "hide" : "show"}</button>
        <button type="button" onClick={() => setEditing(open => !open)} disabled={busy} aria-expanded={editing}>edit</button>
        <button type="button" onClick={remove} disabled={busy} data-danger={confirming ? "" : undefined}>{confirming ? "delete for good?" : "delete"}</button>
      </div>
    </div>
    {editing && <form className="admin-grid admin-edit" onSubmit={save}>
      <label className="admin-field admin-wide"><span>title</span><input value={draft.title} maxLength={TITLE_MAX} onChange={event => setDraft({ ...draft, title: event.target.value })} required /></label>
      <label className="admin-field"><span>bpm</span><input value={draft.bpm} inputMode="numeric" maxLength={3} onChange={event => setDraft({ ...draft, bpm: event.target.value.replace(/\D/g, "") })} /></label>
      <label className="admin-field"><span>key</span><input value={draft.key} maxLength={KEY_MAX} onChange={event => setDraft({ ...draft, key: event.target.value })} /></label>
      <label className="admin-field admin-wide"><span>tags</span><input value={draft.tags} onChange={event => setDraft({ ...draft, tags: event.target.value })} /></label>
      <label className="admin-field admin-wide"><span>made with <em>comma between each</em></span><input value={draft.collaborators} onChange={event => setDraft({ ...draft, collaborators: event.target.value })} /></label>
      <NotesField value={draft.notes} onChange={notes => setDraft({ ...draft, notes })} />
      <div className="admin-edit-actions admin-wide">
        <button type="submit" className="admin-button" disabled={busy}>save</button>
        <button type="button" className="admin-link" onClick={() => setEditing(false)}>cancel</button>
      </div>
    </form>}
    {error && <p className="admin-error" role="alert">{error}</p>}
  </li>;
}

/** The track that loops once someone clicks into the site: the original, one of the beats, or one uploaded just for this. */
function EntryMusicCard({ music, beats, onChange, onSignedOut }: { music: EntryMusic; beats: AdminBeat[]; onChange: (music: EntryMusic) => void; onSignedOut: () => void }) {
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [playing, setPlaying] = useState(false);
  const [converting, setConverting] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const fromBeat = music.path ? beats.find(beat => beat.audioUrl === music.url) : undefined;
  const source = !music.path ? "the original track" : fromBeat ? "one of your beats" : "a track you uploaded for this";

  // A new track means the preview of the old one is out of date.
  useEffect(() => () => player.current?.pause(), [music.url]);

  async function change(body: object, message: string) {
    setBusy(true);
    setError("");
    setDone("");
    try {
      onChange((await api<{ music: EntryMusic }>("/api/admin/entry-music", "PUT", body)).music);
      setChoice("");
      setDone(message);
    } catch (failure) {
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    setDone("");
    setError("");
    setBusy(true);
    if (isWav(file)) setConverting(0);
    const fitted = await compactTrack(file, setConverting);
    setConverting(null);
    const problem = "error" in fitted ? fitted.error : checkUpload("audio", typeOf(fitted.file), fitted.file.size);
    if (problem || "error" in fitted) {
      setBusy(false);
      return setError(problem ?? "");
    }
    let path = "";
    try {
      setProgress(0);
      path = await uploadFile("audio", fitted.file, setProgress);
      setProgress(null);
      const title = titleFrom(file.name) || "your track";
      onChange((await api<{ music: EntryMusic }>("/api/admin/entry-music", "PUT", { audioPath: path, title })).music);
      setDone(`“${title}” plays on entry now.${fitted.note ? ` (${fitted.note}.)` : ""}`);
    } catch (failure) {
      if (path) void api("/api/admin/uploads", "DELETE", { paths: [path] }).catch(() => {});
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  function play() {
    if (playing) return preview?.pause();
    player.current = playPreview(music.url, setPlaying, () => setError("couldn't play that file"));
  }

  const picked = beats.find(beat => beat.id === choice);

  return <section className="admin-card" aria-labelledby="admin-music-title">
    <div className="admin-card-head">
      <h2 id="admin-music-title">entry music</h2>
      <p className="admin-quiet">loops in the background once someone clicks in.</p>
    </div>
    <div className="admin-beat-row admin-music-now">
      <button type="button" className="admin-play" onClick={play} aria-label={playing ? `pause ${music.title}` : `play ${music.title}`}>
        {fromBeat?.coverUrl && <img src={fromBeat.coverUrl} alt="" />}
        <span><PlayIcon playing={playing} /></span>
      </button>
      <div className="admin-beat-text">
        <strong>{music.title}</strong>
        <span>{source}</span>
      </div>
      {music.path && <div className="admin-beat-actions">
        <button type="button" onClick={() => void change({ reset: true }, "back to the original track.")} disabled={busy}>use the original</button>
      </div>}
    </div>
    <div className="admin-music-pick">
      <label className="admin-field">
        <span>play one of your beats instead</span>
        <select value={choice} onChange={event => setChoice(event.target.value)} disabled={busy || !beats.length}>
          <option value="">{beats.length ? "pick a beat" : "no beats uploaded yet"}</option>
          {beats.map(beat => <option key={beat.id} value={beat.id} disabled={beat.audioUrl === music.url}>
            {beat.title}{beat.audioUrl === music.url ? " (playing now)" : beat.published ? "" : " (hidden)"}
          </option>)}
        </select>
      </label>
      <button type="button" className="admin-button" onClick={() => picked && void change({ beatId: picked.id }, `“${picked.title}” plays on entry now.`)} disabled={busy || !picked}>use it</button>
    </div>
    <div className="admin-music-upload">
      <label className="admin-light-button" data-disabled={busy ? "" : undefined}>
        <input ref={fileInput} type="file" accept={Object.keys(audioTypes).join(",") + ",.mp3,.wav,.m4a,.aac,.ogg"} onChange={event => void upload(event.target.files?.[0])} disabled={busy} />
        or upload a track
      </label>
      <span>mp3, m4a or ogg up to 50 MB, or a wav (it's made into an mp3 first, so it loads fast for visitors). it won't show in your beats.</span>
    </div>
    {converting !== null && <div className="admin-progress">
      <progress max={1} value={converting} aria-label="mp3 progress" />
      <span>making it an mp3… {Math.round(converting * 100)}%</span>
    </div>}
    {progress !== null && <div className="admin-progress">
      <progress max={1} value={progress} aria-label="upload progress" />
      <span>uploading… {Math.round(progress * 100)}%</span>
    </div>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    <p className="admin-done" role="status">{done}</p>
  </section>;
}

type LinkDraft = SiteLink & { id: number };
/** The content as the form holds it: the about text as one box, and links with ids so React can follow them as they move. */
type Draft = Omit<SiteContent, "bio" | "links"> & { about: string; links: LinkDraft[] };

let linkIds = 0;
const toDraft = (content: SiteContent): Draft => ({
  ...content,
  elsewhere: { ...content.elsewhere },
  labels: { ...content.labels },
  about: content.bio.join("\n\n"),
  links: content.links.map(link => ({ ...link, id: ++linkIds })),
});
const fromDraft = ({ about, links, ...rest }: Draft): SiteContent => ({
  ...rest,
  bio: about.split(/\n\s*\n/),
  links: links.map(({ kind, value }) => ({ kind, value })),
});

const linkHints: Record<LinkKind, { placeholder: string; field: string; note?: string }> = {
  instagram: { placeholder: "https://www.instagram.com/…", field: "web address" },
  tiktok: { placeholder: "https://www.tiktok.com/@…", field: "web address" },
  youtube: { placeholder: "https://www.youtube.com/@…", field: "web address" },
  soundcloud: { placeholder: "https://soundcloud.com/…", field: "web address" },
  spotify: { placeholder: "https://open.spotify.com/artist/…", field: "web address" },
  discord: { placeholder: "username", field: "username", note: "clicking the icon copies your username" },
  email: { placeholder: "you@example.com", field: "address", note: "opens their email app and copies the address" },
  link: { placeholder: "https://…", field: "web address" },
};

function Field({ label, note, wide, ...input }: { label: string; note?: string; wide?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className={wide ? "admin-field admin-wide" : "admin-field"}>
    <span>{label}{note && <em> {note}</em>}</span>
    <input {...input} />
  </label>;
}

/** Name, about text, links and button labels. Nothing changes on the site until "save changes". */
function SiteEditor({ saved, onSaved, onSignedOut }: { saved: SiteContent; onSaved: (content: SiteContent) => void; onSignedOut: () => void }) {
  const [draft, setDraft] = useState(() => toDraft(saved));
  const [added, setAdded] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const dirty = useMemo(() => {
    const parsed = parseSiteContent(fromDraft(draft));
    return "error" in parsed || JSON.stringify(parsed.content) !== JSON.stringify(saved);
  }, [draft, saved]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function edit(change: (draft: Draft) => Draft) {
    setDraft(change);
    setError("");
    setDone("");
  }
  const set = (changes: Partial<Draft>) => edit(current => ({ ...current, ...changes }));
  const setLabel = (key: keyof SiteContent["labels"], value: string) => edit(current => ({ ...current, labels: { ...current.labels, [key]: value } }));
  const setElsewhere = (key: keyof SiteContent["elsewhere"], value: string) => edit(current => ({ ...current, elsewhere: { ...current.elsewhere, [key]: value } }));
  const setLink = (id: number, changes: Partial<SiteLink>) => edit(current => ({ ...current, links: current.links.map(link => (link.id === id ? { ...link, ...changes } : link)) }));
  const removeLink = (id: number) => edit(current => ({ ...current, links: current.links.filter(link => link.id !== id) }));
  const moveLink = (index: number, by: number) => edit(current => {
    const links = [...current.links];
    const [link] = links.splice(index, 1);
    links.splice(index + by, 0, link);
    return { ...current, links };
  });
  function addLink() {
    const id = ++linkIds;
    setAdded(id);
    edit(current => ({ ...current, links: [...current.links, { id, kind: "link", value: "" }] }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const parsed = parseSiteContent(fromDraft(draft));
    if ("error" in parsed) return setError(parsed.error);
    setBusy(true);
    setError("");
    try {
      const { content } = await api<{ content: SiteContent }>("/api/admin/site", "PUT", { content: parsed.content });
      onSaved(content);
      setDraft(toDraft(content));
      setDone("saved. it's on the site now.");
    } catch (failure) {
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="admin-panel" onSubmit={save} aria-label="site text and links">
    <section className="admin-card" aria-labelledby="admin-about-title">
      <h2 id="admin-about-title">name &amp; about</h2>
      <div className="admin-grid">
        <Field label="name" note="the big letters up top" value={draft.name} maxLength={limits.name} onChange={event => set({ name: event.target.value })} />
        <Field label="role" note="after your name in the browser tab" value={draft.role} maxLength={limits.role} onChange={event => set({ role: event.target.value })} />
        <label className="admin-field admin-wide">
          <span>about you <em>an empty line starts a new paragraph, up to {limits.paragraphs}</em></span>
          <textarea rows={7} value={draft.about} onChange={event => set({ about: event.target.value })} />
        </label>
        <label className="admin-field admin-wide">
          <span>search description <em>what Google and shared links show under the title</em></span>
          <textarea rows={2} value={draft.description} maxLength={limits.description} onChange={event => set({ description: event.target.value })} />
        </label>
      </div>
    </section>

    <section className="admin-card" aria-labelledby="admin-links-title">
      <div className="admin-card-head">
        <h2 id="admin-links-title">links <span className="admin-count">{draft.links.length}</span></h2>
        <p className="admin-quiet">the icons under your about text, in this order.</p>
      </div>
      {!draft.links.length && <p className="admin-quiet">no links. add one below.</p>}
      <ul className="admin-links">
        {draft.links.map((link, index) => {
          const hint = linkHints[link.kind];
          const name = linkKindNames[link.kind];
          const note = hint.note ?? (link.value ? undefined : "no address yet, so the icon shows but goes nowhere");
          return <li key={link.id} className="admin-link-row">
            <span className="admin-link-icon"><LinkIcon kind={link.kind} /></span>
            <select aria-label={`link ${index + 1}: what it is`} value={link.kind} onChange={event => setLink(link.id, { kind: event.target.value as LinkKind })} autoFocus={link.id === added}>
              {linkKinds.map(kind => <option key={kind} value={kind}>{linkKindNames[kind]}</option>)}
            </select>
            <input
              aria-label={`${name} ${hint.field}`}
              value={link.value}
              placeholder={hint.placeholder}
              maxLength={limits.linkValue}
              inputMode={link.kind === "email" ? "email" : link.kind === "discord" ? "text" : "url"}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={event => setLink(link.id, { value: event.target.value })}
            />
            <div className="admin-mini">
              <button type="button" onClick={() => moveLink(index, -1)} disabled={index === 0} aria-label={`move ${name} up`}>↑</button>
              <button type="button" onClick={() => moveLink(index, 1)} disabled={index === draft.links.length - 1} aria-label={`move ${name} down`}>↓</button>
              <button type="button" onClick={() => removeLink(link.id)} aria-label={`remove ${name}`}>×</button>
            </div>
            {note && <span className="admin-link-note">{note}</span>}
          </li>;
        })}
      </ul>
      <button type="button" className="admin-light-button" onClick={addLink} disabled={draft.links.length >= limits.links}>
        {draft.links.length >= limits.links ? `${limits.links} links at most` : "add a link"}
      </button>
    </section>

    <section className="admin-card" aria-labelledby="admin-buttons-title">
      <h2 id="admin-buttons-title">buttons</h2>
      <div className="admin-grid">
        <Field label="beats button" value={draft.labels.beats} maxLength={limits.label} onChange={event => setLabel("beats", event.target.value)} />
        <Field label="star button" value={draft.labels.star} maxLength={limits.label} onChange={event => setLabel("star", event.target.value)} />
        <Field label="other-site button" note="empty hides it" value={draft.elsewhere.label} maxLength={limits.elsewhereLabel} onChange={event => setElsewhere("label", event.target.value)} />
        <Field
          label="where it goes"
          value={draft.elsewhere.href}
          placeholder="https://…"
          maxLength={limits.linkValue}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={event => setElsewhere("href", event.target.value)}
        />
        <Field label="entry screen" note="the big words before someone clicks in" value={draft.labels.enter} maxLength={limits.label} onChange={event => setLabel("enter", event.target.value)} />
        <Field label="entry screen hint" note="empty hides it" value={draft.labels.enterHint} maxLength={limits.label} onChange={event => setLabel("enterHint", event.target.value)} />
      </div>
    </section>

    <div className="admin-save-bar" data-dirty={dirty ? "" : undefined}>
      <button type="submit" className="admin-button" disabled={busy || !dirty}>{busy ? "saving…" : "save changes"}</button>
      {dirty && !busy && <button type="button" className="admin-link" onClick={() => edit(() => toDraft(saved))}>undo changes</button>}
      {error
        ? <p className="admin-error" role="alert">{error}</p>
        : <p className={dirty ? "admin-quiet" : "admin-done"} role="status">{dirty ? "unsaved changes" : done}</p>}
    </div>
    <button type="button" className="admin-link admin-start-over" onClick={() => edit(() => toDraft(defaultContent))}>
      start over from the original text
    </button>
  </form>;
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Visitors' stars, newest first: take one down from the sky, put it back, or delete it. */
function StarsCard({ onSignedOut }: { onSignedOut: () => void }) {
  const [stars, setStars] = useState<AdminStar[] | null>(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      setStars((await api<{ stars: AdminStar[] }>("/api/admin/stars")).stars);
      setError("");
    } catch (failure) {
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    }
  }

  useEffect(() => {
    void load();
    // Loads once when admin opens; "refresh" picks up stars left since.
  }, []);

  // Only the newest few that aren't hidden make it into the sky.
  const inSky = new Set((stars ?? []).filter(star => !star.hidden).slice(0, STARS_SHOWN).map(star => star.id));
  const shown = inSky.size;

  return <section className="admin-card" aria-labelledby="admin-stars-title">
    <div className="admin-card-head">
      <div className="admin-card-title">
        <h2 id="admin-stars-title">stars <span className="admin-count">{stars?.length ?? ""}</span></h2>
        <button type="button" className="admin-link" onClick={() => void load()}>refresh</button>
      </div>
      <p className="admin-quiet">what visitors left in the sky, newest first. {stars ? `${shown} ${shown === 1 ? "is" : "are"} in the sky now` : ""}{stars && shown >= STARS_SHOWN ? ` (only the newest ${STARS_SHOWN} show)` : ""}{stars ? "." : ""}</p>
    </div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {!stars && !error && <p className="admin-quiet">loading…</p>}
    {stars && !stars.length && <p className="admin-quiet">no stars yet.</p>}
    <ul className="admin-beats">
      {(stars ?? []).map(star => <StarRow
        key={star.id}
        star={star}
        inSky={inSky.has(star.id)}
        onChange={next => setStars(list => list && list.map(item => (item.id === next.id ? next : item)))}
        onDelete={() => setStars(list => list && list.filter(item => item.id !== star.id))}
        onSignedOut={onSignedOut}
      />)}
    </ul>
  </section>;
}

function StarRow({ star, inSky, onChange, onDelete, onSignedOut }: { star: AdminStar; inSky: boolean; onChange: (star: AdminStar) => void; onDelete: () => void; onSignedOut: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (failure) {
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const toggle = () => run(async () => onChange((await api<{ star: AdminStar }>(`/api/admin/stars/${star.id}`, "PATCH", { hidden: !star.hidden })).star));
  const remove = () => {
    if (!confirming) return setConfirming(true);
    void run(async () => {
      await api(`/api/admin/stars/${star.id}`, "DELETE");
      onDelete();
    });
  };

  const meta = [star.name || "no name", when(star.createdAt), star.hidden ? "hidden" : inSky ? "" : "too old to show"].filter(Boolean).join(" · ");

  return <li className="admin-beat admin-star" data-hidden={star.hidden ? "" : undefined}>
    <div className="admin-beat-row">
      <span className="admin-star-art"><StarArt color={star.color} shape={star.shape} face={star.face} /></span>
      <div className="admin-beat-text">
        <strong>{star.message}</strong>
        <span>{meta}</span>
      </div>
      <div className="admin-beat-actions">
        <button type="button" onClick={() => void toggle()} disabled={busy}>{star.hidden ? "show" : "hide"}</button>
        <button type="button" onClick={remove} disabled={busy} data-danger={confirming ? "" : undefined}>{confirming ? "delete for good?" : "delete"}</button>
      </div>
    </div>
    {error && <p className="admin-error" role="alert">{error}</p>}
  </li>;
}

/** Changes the admin password. Every other signed-in device is signed out. */
function PasswordCard({ onSignedOut }: { onSignedOut: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = newPasswordProblem(next, current) ?? (next !== again ? "the two new passwords don't match" : null);
    setDone("");
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/password", "PUT", { current, next });
      setCurrent("");
      setNext("");
      setAgain("");
      setDone("password changed. you're still signed in here; everywhere else is signed out.");
    } catch (failure) {
      if (failure instanceof SignedOut) return onSignedOut();
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const typed = (set: (value: string) => void) => (event: { target: { value: string } }) => {
    set(event.target.value);
    setError("");
    setDone("");
  };

  return <form className="admin-card" onSubmit={submit} aria-labelledby="admin-password-title">
    <div className="admin-card-head">
      <h2 id="admin-password-title">change password</h2>
      <p className="admin-quiet">at least {PASSWORD_MIN} characters. every other device that's signed in gets signed out.</p>
    </div>
    {/* Lets password managers tell which account this is for. */}
    <input className="visually-hidden" type="text" name="username" autoComplete="username" value="afkxn admin" readOnly tabIndex={-1} aria-hidden="true" />
    <div className="admin-grid">
      <Field wide label="current password" type="password" name="current-password" autoComplete="current-password" value={current} onChange={typed(setCurrent)} disabled={busy} />
      <Field label="new password" type="password" name="new-password" autoComplete="new-password" value={next} onChange={typed(setNext)} disabled={busy} />
      <Field label="new password again" type="password" name="new-password-again" autoComplete="new-password" value={again} onChange={typed(setAgain)} disabled={busy} />
    </div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <p className="admin-done" role="status">{done}</p>
    <button type="submit" className="admin-button" disabled={busy || !current || !next || !again}>{busy ? "changing…" : "change password"}</button>
    <p className="admin-quiet admin-small">forgot it? in Supabase, delete the row in the <code>admin_auth</code> table, and the password goes back to ADMIN_PASSWORD.</p>
  </form>;
}
