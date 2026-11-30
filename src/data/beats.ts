/** One beat in the list. Matches the columns a Supabase `beats` table will have later (see README). */
export type Beat = {
  id: string;
  title: string;
  /** Public URL of the preview audio: a file in `public/beats/` now, a Supabase Storage URL later. */
  audioUrl: string;
  bpm?: number;
  key?: string;
  durationSeconds?: number;
  /** Optional square cover art. Without one, the row shows a soft gradient. */
  coverUrl?: string;
  tags?: string[];
};

/**
 * Beats bundled with the site, newest first. Empty until afkxn uploads his own.
 * An entry looks like:
 * { id: "night-drive", title: "night drive", audioUrl: "/beats/night-drive.mp3", bpm: 148, key: "F# minor", durationSeconds: 104 }
 */
export const localBeats: Beat[] = [];
