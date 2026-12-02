/** One beat in the list. Uploaded beats live in the Supabase `beats` table (see README). */
export type Beat = {
  id: string;
  title: string;
  /** Public URL of the preview audio: a Supabase Storage URL, or a file in `public/beats/`. */
  audioUrl: string;
  bpm?: number;
  key?: string;
  durationSeconds?: number;
  /** Optional square cover art. Without one, the row shows a soft gradient. */
  coverUrl?: string;
  tags?: string[];
  /** Who made it with afkxn, shown with the beat. */
  collaborators?: string[];
  /** Anything else about it, in afkxn's words (how it was made, detune amounts, what it's for). Line breaks kept. */
  notes?: string;
};

/** What the admin page sees: every beat, including hidden ones. */
export type AdminBeat = Beat & { published: boolean; createdAt: string };

/**
 * Beats bundled with the site, shown after the uploaded ones. Usually empty now that
 * beats are uploaded from /admin. An entry looks like:
 * { id: "night-drive", title: "night drive", audioUrl: "/beats/night-drive.mp3", bpm: 148, key: "F# minor", durationSeconds: 104 }
 */
export const localBeats: Beat[] = [];

// What an upload may be. The storage bucket has the same limits (supabase/migrations/*_beats.sql).
export const TITLE_MAX = 60;
export const KEY_MAX = 20;
export const TAGS_MAX = 4;
export const TAG_MAX = 16;
export const COLLABORATORS_MAX = 6;
export const COLLABORATOR_MAX = 40;
export const NOTES_MAX = 500;
export const AUDIO_MAX_BYTES = 50 * 1024 * 1024;
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

/** File type → the extension it's saved with. */
export const audioTypes: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/vnd.wave": "wav",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
};
export const coverTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export type UploadKind = "audio" | "cover";
export const uploadRules = {
  audio: { types: audioTypes, maxBytes: AUDIO_MAX_BYTES, label: "an mp3, wav, m4a or ogg file" },
  cover: { types: coverTypes, maxBytes: COVER_MAX_BYTES, label: "a jpg, png or webp image" },
} as const;

/** The paths uploads are saved under, so a beat can only point at files the admin page uploaded. */
export const uploadPath = {
  audio: /^audio\/[0-9a-f-]{36}\.(mp3|wav|m4a|aac|ogg)$/,
  cover: /^cover\/[0-9a-f-]{36}\.(jpg|png|webp)$/,
} as const;

/** Checks a file before uploading it. Returns what's wrong, in words afkxn can read, or null. */
export function checkUpload(kind: UploadKind, type: unknown, size: unknown): string | null {
  const rule = uploadRules[kind];
  if (typeof type !== "string" || !Object.hasOwn(rule.types, type)) return `that needs to be ${rule.label}`;
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return "that file looks empty";
  if (size > rule.maxBytes) return `that file is over ${Math.round(rule.maxBytes / 1024 / 1024)} MB`;
  return null;
}

export type BeatDetails = {
  title: string;
  bpm: number | null;
  key: string | null;
  tags: string[];
  collaborators: string[];
  notes: string | null;
  durationSeconds: number | null;
};

const clean = (value: unknown) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "");
// Like clean, but keeps line breaks (at most one blank line in a row).
const cleanLines = (value: unknown) => (typeof value === "string"
  ? value.replace(/\r\n?/g, "\n").split("\n").map(clean).join("\n").replace(/\n{3,}/g, "\n\n").trim()
  : "");

/** Checks the title, bpm, key, tags, collaborators and notes typed on the admin page. */
export function parseBeatDetails(input: Record<string, unknown>): { details: BeatDetails } | { error: string } {
  const title = clean(input.title);
  const key = clean(input.key);
  const tagList = Array.isArray(input.tags) ? input.tags : clean(input.tags).split(",");
  const tags = [...new Set(tagList.map(clean).map(tag => tag.toLowerCase()).filter(Boolean))];
  const nameList = Array.isArray(input.collaborators) ? input.collaborators : clean(input.collaborators).split(",");
  const collaborators = nameList.map(clean).filter((name, i, all) => name && all.findIndex(other => other.toLowerCase() === name.toLowerCase()) === i);
  const notes = cleanLines(input.notes);
  const bpm = input.bpm === "" || input.bpm == null ? null : Number(input.bpm);
  const duration = input.durationSeconds == null ? null : Math.round(Number(input.durationSeconds));
  if (!title) return { error: "give the beat a title" };
  if ([...title].length > TITLE_MAX) return { error: `titles can be ${TITLE_MAX} characters at most` };
  if (bpm !== null && !(Number.isInteger(bpm) && bpm >= 40 && bpm <= 300)) return { error: "bpm should be a whole number from 40 to 300" };
  if ([...key].length > KEY_MAX) return { error: `the key can be ${KEY_MAX} characters at most` };
  if (tags.length > TAGS_MAX) return { error: `${TAGS_MAX} tags at most` };
  if (tags.some(tag => [...tag].length > TAG_MAX)) return { error: `tags can be ${TAG_MAX} characters each` };
  if (collaborators.length > COLLABORATORS_MAX) return { error: `${COLLABORATORS_MAX} collaborators at most` };
  if (collaborators.some(name => [...name].length > COLLABORATOR_MAX)) return { error: `names can be ${COLLABORATOR_MAX} characters each` };
  if ([...notes].length > NOTES_MAX) return { error: `notes can be ${NOTES_MAX} characters at most` };
  if (duration !== null && !(duration >= 1 && duration <= 1200)) return { error: "beats can be up to 20 minutes long" };
  return { details: { title, bpm, key: key || null, tags, collaborators, notes: notes || null, durationSeconds: duration } };
}
