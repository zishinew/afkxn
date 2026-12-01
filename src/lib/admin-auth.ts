import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { newPasswordProblem, PASSWORD_MIN } from "@/data/password";
import { hasSupabase, supabase } from "@/lib/supabase";

/**
 * /admin is behind one password. It starts out as ADMIN_PASSWORD. Once it's changed in
 * /admin, a scrypt hash of the new one is kept in the `admin_auth` table and
 * ADMIN_PASSWORD is ignored; deleting that row in Supabase brings ADMIN_PASSWORD back.
 * Signing in sets a signed cookie that lasts two weeks and is only sent to /api/admin.
 * A new password ends every session except the one that set it. Server only.
 */

const COOKIE = "afkxn_admin";
const COOKIE_PATH = "/api/admin";
const MAX_AGE = 60 * 60 * 24 * 14;

const envPassword = process.env.ADMIN_PASSWORD ?? "";
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/** The password in force: a hash saved from /admin, or ADMIN_PASSWORD. */
type Credential = { source: "stored"; hash: string } | { source: "env"; password: string };
type Failure = { error: string; status: number };

async function storedHash() {
  const response = await supabase("/rest/v1/admin_auth?select=password_hash&id=is.true");
  return ((await response.json()) as { password_hash: string }[])[0]?.password_hash ?? null;
}

/** The password in force, or why admin can't be used. Throws if Supabase can't be reached. */
async function credential(): Promise<Credential | string> {
  if (!secret || !hasSupabase) return "Supabase isn't set up yet";
  const hash = await storedHash();
  if (hash) return { source: "stored", hash };
  if (!envPassword) return "ADMIN_PASSWORD isn't set";
  if ([...envPassword].length < PASSWORD_MIN) return `ADMIN_PASSWORD needs at least ${PASSWORD_MIN} characters`;
  return { source: "env", password: envPassword };
}

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, length: number, options: ScryptOptions) => Promise<Buffer>;
const COST = { N: 2 ** 15, r: 8, p: 1 };
const MAXMEM = 64 * 1024 * 1024;

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFC"), salt, 32, { ...COST, maxmem: MAXMEM });
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

async function hashMatches(attempt: string, stored: string) {
  const [kind, N, r, p, salt, key] = stored.split("$");
  if (kind !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64url");
  const actual = await scrypt(attempt.normalize("NFC"), Buffer.from(salt, "base64url"), expected.length, { N: Number(N), r: Number(r), p: Number(p), maxmem: MAXMEM });
  return timingSafeEqual(actual, expected);
}

const digest = (value: string) => createHash("sha256").update(value).digest();

async function passwordMatches(credential: Credential, attempt: unknown) {
  if (typeof attempt !== "string" || !attempt || attempt.length > 1000) return false;
  if (credential.source === "env") return timingSafeEqual(digest(attempt), digest(credential.password));
  return hashMatches(attempt, credential.hash);
}

// Made from the service key and the password (or its hash), so a new password ends every session.
const sign = (credential: Credential, payload: string) => {
  const key = createHmac("sha256", secret).update(`afkxn admin session\0${credential.source === "stored" ? credential.hash : credential.password}`).digest();
  return createHmac("sha256", key).update(payload).digest("base64url");
};

async function setSessionCookie(request: Request, credential: Credential) {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(credential, payload)}`, {
    httpOnly: true,
    secure: new URL(request.url).protocol === "https:",
    sameSite: "strict",
    path: COOKIE_PATH,
    maxAge: MAX_AGE,
  });
}

async function hasSession(credential: Credential) {
  const [payload, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!payload || !signature || !timingSafeEqual(digest(signature), digest(sign(credential, payload)))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { exp: unknown };
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

/** Whether this browser is signed in, and why admin can't be used if it can't. */
export async function sessionState(): Promise<{ signedIn: boolean; problem: string | null }> {
  try {
    const current = await credential();
    if (typeof current === "string") return { signedIn: false, problem: current };
    return { signedIn: await hasSession(current), problem: null };
  } catch (error) {
    console.error("Couldn't check the admin password", error);
    return { signedIn: false, problem: "the database can't be reached right now, try again in a minute" };
  }
}

export async function endSession() {
  (await cookies()).set(COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
}

// Slows down password guessing (signing in, and the current password when changing it):
// a few tries per visitor every fifteen minutes. It's per server instance, so the long
// password does most of the work.
const WINDOW = 15 * 60 * 1000;
const PER_WINDOW = 6;
const attempts = new Map<string, number[]>();
const visitorOf = (request: Request) => request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";

function tooMany(visitor: string) {
  const now = Date.now();
  const times = (attempts.get(visitor) ?? []).filter(time => now - time < WINDOW);
  if (attempts.size > 5000) attempts.clear();
  attempts.set(visitor, times);
  return times.length >= PER_WINDOW;
}

async function wrongPassword(visitor: string) {
  attempts.get(visitor)?.push(Date.now());
  await new Promise(resolve => setTimeout(resolve, 600));
}

/** Signs in with the admin password. Null when it worked. Throws if Supabase can't be reached. */
export async function signIn(request: Request, attempt: unknown): Promise<Failure | null> {
  const visitor = visitorOf(request);
  if (tooMany(visitor)) return { error: "too many tries, wait a few minutes", status: 429 };
  const current = await credential();
  if (typeof current === "string") return { error: `admin is switched off: ${current}`, status: 503 };
  if (!(await passwordMatches(current, attempt))) {
    await wrongPassword(visitor);
    return { error: "that's not the password", status: 401 };
  }
  attempts.delete(visitor);
  await setSessionCookie(request, current);
  return null;
}

/**
 * Sets a new admin password, after checking the current one. The browser that changed it
 * stays signed in; every other session ends. Null when it worked. Call after `guard`.
 */
export async function changePassword(request: Request, currentPassword: unknown, nextPassword: unknown): Promise<Failure | null> {
  const visitor = visitorOf(request);
  if (tooMany(visitor)) return { error: "too many tries, wait a few minutes", status: 429 };
  const current = await credential();
  if (typeof current === "string") return { error: `admin is switched off: ${current}`, status: 503 };
  // Not 401: that would tell /admin the session had ended.
  if (!(await passwordMatches(current, currentPassword))) {
    await wrongPassword(visitor);
    return { error: "the current password isn't right", status: 400 };
  }
  const problem = newPasswordProblem(nextPassword, currentPassword);
  if (problem) return { error: problem, status: 400 };
  const hash = await hashPassword(nextPassword as string);
  await supabase("/rest/v1/admin_auth?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ id: true, password_hash: hash, updated_at: new Date().toISOString() }),
  });
  await setSessionCookie(request, { source: "stored", hash });
  return null;
}

/** Requests that change things must come from this site's own pages. */
export function fromThisSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** For admin API routes: null when the request may go ahead, or the response to send instead. */
export async function guard(request: Request): Promise<Response | null> {
  if (request.method !== "GET" && !fromThisSite(request)) return Response.json({ error: "that didn't come from this site" }, { status: 403 });
  const state = await sessionState();
  if (state.problem) return Response.json({ error: `admin is switched off: ${state.problem}` }, { status: 503 });
  if (!state.signedIn) return Response.json({ error: "you've been signed out, sign in again" }, { status: 401 });
  return null;
}
