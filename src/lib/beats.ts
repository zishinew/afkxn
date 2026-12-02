import { randomUUID } from "node:crypto";
import { localBeats, uploadPath, uploadRules, type AdminBeat, type Beat, type BeatDetails, type UploadKind } from "@/data/beats";
import { hasSupabase, publicFileUrl, supabase, supabaseUrl } from "@/lib/supabase";
import { refreshSite, SITE_TAG } from "@/lib/site-cache";
import { entryMusicPath } from "@/lib/site-settings";

/**
 * Beats live in the Supabase `beats` table, with their audio and covers in the public
 * `beats` storage bucket. The page is built once and kept; uploads, edits and deletes
 * from /admin tell it to rebuild with `refreshSite()`. Without Supabase, only the
 * bundled `localBeats` show. Server only.
 */

const BUCKET = "beats";
const columns = "id,title,audio_path,cover_path,bpm,key,duration_seconds,tags,collaborators,notes,published,created_at";

type Row = {
  id: string;
  title: string;
  audio_path: string;
  cover_path: string | null;
  bpm: number | null;
  key: string | null;
  duration_seconds: number | null;
  tags: string[];
  collaborators: string[];
  notes: string | null;
  published: boolean;
  created_at: string;
};

function toBeat(row: Row): Beat {
  return {
    id: row.id,
    title: row.title,
    audioUrl: publicFileUrl(BUCKET, row.audio_path),
    coverUrl: row.cover_path ? publicFileUrl(BUCKET, row.cover_path) : undefined,
    bpm: row.bpm ?? undefined,
    key: row.key ?? undefined,
    durationSeconds: row.duration_seconds ?? undefined,
    tags: row.tags.length ? row.tags : undefined,
    collaborators: row.collaborators.length ? row.collaborators : undefined,
    notes: row.notes ?? undefined,
  };
}

const toAdminBeat = (row: Row): AdminBeat => ({ ...toBeat(row), published: row.published, createdAt: row.created_at });

async function rows(query: string, init?: RequestInit) {
  return (await (await supabase(`/rest/v1/beats${query}`, init)).json()) as Row[];
}

/** The beats visitors see, newest first. */
export async function getBeats(): Promise<Beat[]> {
  if (!hasSupabase) return localBeats;
  try {
    const published = await rows(`?select=${columns}&published=is.true&order=created_at.desc`, { cache: "force-cache", next: { tags: [SITE_TAG] } });
    return [...published.map(toBeat), ...localBeats];
  } catch (error) {
    console.error("Couldn't load beats", error);
    return localBeats;
  }
}

/** Every uploaded beat, hidden ones too, for the admin page. */
export async function listAllBeats(): Promise<AdminBeat[]> {
  return (await rows(`?select=${columns}&order=created_at.desc`)).map(toAdminBeat);
}

/**
 * A one-time link the browser uploads a file straight to, so big audio files don't pass
 * through the site's server (Vercel caps requests at 4.5 MB). Supabase checks the size
 * and type again when the file arrives.
 */
export async function createUploadLink(kind: UploadKind, type: string) {
  const path = `${kind}/${randomUUID()}.${uploadRules[kind].types[type]}`;
  const response = await supabase(`/storage/v1/object/upload/sign/${BUCKET}/${path}`, { method: "POST" });
  const { url } = (await response.json()) as { url: string };
  return { path, uploadUrl: `${supabaseUrl}/storage/v1${url}` };
}

/** Whether an uploaded file is really there. */
export async function uploaded(path: string) {
  const response = await fetch(publicFileUrl(BUCKET, path), { method: "HEAD", cache: "no-store" });
  return response.ok;
}

export async function createBeat(details: BeatDetails, audioPath: unknown, coverPath: unknown): Promise<AdminBeat | { error: string }> {
  if (typeof audioPath !== "string" || !uploadPath.audio.test(audioPath)) return { error: "upload the audio first" };
  if (coverPath != null && (typeof coverPath !== "string" || !uploadPath.cover.test(coverPath))) return { error: "that cover didn't upload, try again" };
  if (!(await uploaded(audioPath))) return { error: "the audio didn't finish uploading, try again" };
  if (coverPath && !(await uploaded(coverPath))) return { error: "the cover didn't finish uploading, try again" };
  const [row] = await rows(`?select=${columns}`, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      title: details.title,
      audio_path: audioPath,
      cover_path: coverPath ?? null,
      bpm: details.bpm,
      key: details.key,
      duration_seconds: details.durationSeconds,
      tags: details.tags,
      collaborators: details.collaborators,
      notes: details.notes,
    }),
  });
  refreshSite();
  return toAdminBeat(row);
}

export async function updateBeat(id: string, changes: Partial<BeatDetails> & { published?: boolean }): Promise<AdminBeat | null> {
  const body: Record<string, unknown> = {};
  if (changes.title !== undefined) body.title = changes.title;
  if (changes.bpm !== undefined) body.bpm = changes.bpm;
  if (changes.key !== undefined) body.key = changes.key;
  if (changes.tags !== undefined) body.tags = changes.tags;
  if (changes.collaborators !== undefined) body.collaborators = changes.collaborators;
  if (changes.notes !== undefined) body.notes = changes.notes;
  if (changes.published !== undefined) body.published = changes.published;
  const [row] = await rows(`?id=eq.${encodeURIComponent(id)}&select=${columns}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(body),
  });
  if (!row) return null;
  refreshSite();
  return toAdminBeat(row);
}

/** Deletes a beat and its files. */
export async function deleteBeat(id: string): Promise<boolean> {
  const [row] = await rows(`?id=eq.${encodeURIComponent(id)}&select=${columns}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
  if (!row) return false;
  refreshSite();
  // If this beat is also the entry music, its audio stays until the entry music changes.
  const entry = await entryMusicPath().catch(() => null);
  const files = [row.audio_path, row.cover_path].filter(path => path && path !== entry);
  if (files.length) await supabase(`/storage/v1/object/${BUCKET}`, { method: "DELETE", body: JSON.stringify({ prefixes: files }) }).catch(error => console.error("Couldn't delete beat files", error));
  return true;
}

/** Removes uploaded files that never became a beat (the upload was cancelled or failed). */
export async function deleteUploads(paths: unknown) {
  const files = Array.isArray(paths) ? paths.filter((path): path is string => typeof path === "string" && (uploadPath.audio.test(path) || uploadPath.cover.test(path))) : [];
  if (!files.length) return;
  const list = encodeURIComponent(files.map(path => `"${path}"`).join(","));
  const used = await rows(`?select=${columns}&or=(audio_path.in.(${list}),cover_path.in.(${list}))`);
  const entry = await entryMusicPath();
  const unused = files.filter(path => path !== entry && !used.some(row => row.audio_path === path || row.cover_path === path));
  if (unused.length) await supabase(`/storage/v1/object/${BUCKET}`, { method: "DELETE", body: JSON.stringify({ prefixes: unused }) });
}

/** A beat's audio file and title, for using it as the entry music. */
export async function beatAudio(id: string): Promise<{ path: string; title: string } | null> {
  const [row] = await rows(`?id=eq.${encodeURIComponent(id)}&select=${columns}`);
  return row ? { path: row.audio_path, title: row.title } : null;
}
