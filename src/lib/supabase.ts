/**
 * Talks to Supabase over plain HTTP with the service role key. Server only: the key
 * must never reach the browser. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see README).
 */

export const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const hasSupabase = Boolean(supabaseUrl && supabaseKey);

/** Calls a Supabase API (`/rest/v1/...`, `/storage/v1/...`) and throws if it says no. */
export async function supabase(path: string, init: RequestInit = {}) {
  if (!supabaseUrl || !supabaseKey) throw new Error("Supabase isn't set up");
  const headers = new Headers(init.headers);
  headers.set("apikey", supabaseKey);
  // Legacy service_role keys are JWTs and go in Authorization too; the newer sb_secret_ keys only go in apikey.
  if (supabaseKey.startsWith("eyJ")) headers.set("Authorization", `Bearer ${supabaseKey}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${supabaseUrl}${path}`, { cache: "no-store", ...init, headers });
  if (!response.ok) throw new Error(`Supabase answered ${response.status}: ${await response.text()}`);
  return response;
}

/** The public address of a file in a public storage bucket. */
export function publicFileUrl(bucket: string, path: string) {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
