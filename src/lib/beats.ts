import { localBeats, type Beat } from "@/data/beats";

/**
 * Where the beat list comes from. Right now it is the bundled list in `src/data/beats.ts`.
 * When Supabase is connected, replace the body with a query on the `beats` table (see README);
 * nothing else on the site needs to change.
 */
export async function getBeats(): Promise<Beat[]> {
  return localBeats;
}
