import { revalidateTag } from "next/cache";

/**
 * The page is built once and kept. Everything it reads from Supabase (beats, text, links,
 * entry music) is tagged with this, and every change in /admin calls `refreshSite()` so
 * the next visit gets the new version. Server only.
 */
export const SITE_TAG = "site";

export function refreshSite() {
  revalidateTag(SITE_TAG, { expire: 0 });
}
