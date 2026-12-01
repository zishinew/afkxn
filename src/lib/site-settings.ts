import { defaultContent, defaultMusic, withDefaults, type SiteContent } from "@/data/site";
import { uploadPath } from "@/data/beats";
import { hasSupabase, publicFileUrl, supabase } from "@/lib/supabase";
import { refreshSite, SITE_TAG } from "@/lib/site-cache";

/**
 * The page's text, links and entry music, saved from /admin in the one-row
 * `site_settings` table. Falls back to `src/data/site.ts` when nothing is saved or
 * Supabase can't be reached. Server only.
 */

const BUCKET = "beats";
type Row = { content: unknown; entry_music_path: string | null; entry_music_title: string | null };
export type EntryMusic = { url: string; title: string; path: string | null };
export type SiteSettings = { content: SiteContent; music: EntryMusic };

const fallback: SiteSettings = { content: defaultContent, music: { ...defaultMusic, path: null } };

function toSettings(row: Row | undefined): SiteSettings {
  if (!row) return fallback;
  return {
    content: withDefaults(row.content),
    music: row.entry_music_path
      ? { url: publicFileUrl(BUCKET, row.entry_music_path), title: row.entry_music_title ?? "your track", path: row.entry_music_path }
      : fallback.music,
  };
}

async function readRow(init?: RequestInit) {
  const response = await supabase("/rest/v1/site_settings?select=content,entry_music_path,entry_music_title&id=is.true", init);
  return ((await response.json()) as Row[])[0];
}

/** For the page: kept until /admin changes something. */
export async function getSiteSettings(): Promise<SiteSettings> {
  if (!hasSupabase) return fallback;
  try {
    return toSettings(await readRow({ cache: "force-cache", next: { tags: [SITE_TAG] } }));
  } catch (error) {
    console.error("Couldn't load the site settings", error);
    return fallback;
  }
}

/** For /admin: always fresh. */
export async function getAdminSettings(): Promise<SiteSettings> {
  return toSettings(await readRow());
}

/** The entry track's file, so deleting a beat or cleaning up uploads leaves it alone. */
export async function entryMusicPath(): Promise<string | null> {
  return (await readRow())?.entry_music_path ?? null;
}

async function update(changes: Record<string, unknown>) {
  await supabase("/rest/v1/site_settings?id=is.true", {
    method: "PATCH",
    body: JSON.stringify({ ...changes, updated_at: new Date().toISOString() }),
  });
  refreshSite();
}

export async function saveContent(content: SiteContent) {
  await update({ content });
}

/**
 * Sets the entry track to a file in the bucket (one of the beats, or a track uploaded
 * just for this), or back to the built-in one with `path` null. A track that was only
 * uploaded for this, and isn't a beat, is deleted once it's replaced.
 */
export async function setEntryMusic(path: string | null, title: string | null) {
  if (path !== null && !uploadPath.audio.test(path)) throw new Error("not an uploaded audio file");
  const previous = await entryMusicPath();
  await update({ entry_music_path: path, entry_music_title: path ? title : null });
  if (!previous || previous === path) return;
  const response = await supabase(`/rest/v1/beats?select=id&audio_path=eq.${encodeURIComponent(previous)}`);
  const stillABeat = ((await response.json()) as unknown[]).length > 0;
  if (!stillABeat) {
    await supabase(`/storage/v1/object/${BUCKET}`, { method: "DELETE", body: JSON.stringify({ prefixes: [previous] }) }).catch(error => console.error("Couldn't delete the old entry track", error));
  }
}
