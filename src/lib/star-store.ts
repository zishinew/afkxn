import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { STARS_SHOWN, type AdminStar, type NewStar, type Star } from "@/data/stars";
import { hasSupabase, supabase } from "@/lib/supabase";

/**
 * Where visitors' stars are kept. With SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY set
 * (see README) they go in the `stars` table, so everyone sees everyone's stars. Without
 * them they go in `.data/stars.json`, which is fine for trying it out locally but won't
 * work on hosts with a read-only disk, such as Vercel. Server only: the key must never
 * reach the browser.
 */

const localFile = path.join(process.cwd(), ".data", "stars.json");

type Row = { id: string; name: string; message: string; color: Star["color"]; shape: Star["shape"]; face: Star["face"]; x: number; y: number; created_at: string };
const fromRow = ({ created_at, ...row }: Row): Star => ({ ...row, createdAt: created_at });

async function starRows(query: string, init?: RequestInit) {
  return (await (await supabase(`/rest/v1/stars${query}`, init)).json()) as Row[];
}

async function readLocal(): Promise<Star[]> {
  try {
    return JSON.parse(await fs.readFile(localFile, "utf8")) as Star[];
  } catch {
    return [];
  }
}

// Writes to the local file one at a time, so two stars placed at once don't overwrite each other.
let writing = Promise.resolve<unknown>(undefined);

export async function listStars(): Promise<Star[]> {
  if (hasSupabase) {
    const rows = await starRows(`?select=id,name,message,color,shape,face,x,y,created_at&hidden=eq.false&order=created_at.desc&limit=${STARS_SHOWN}`);
    return rows.map(fromRow);
  }
  return (await readLocal()).slice(0, STARS_SHOWN);
}

export async function saveStar(star: NewStar): Promise<Star> {
  if (hasSupabase) {
    const [row] = await starRows("?select=id,name,message,color,shape,face,x,y,created_at", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(star),
    });
    return fromRow(row);
  }
  const saved: Star = { ...star, id: randomUUID(), createdAt: new Date().toISOString() };
  const write = writing.then(async () => {
    const stars = await readLocal();
    await fs.mkdir(path.dirname(localFile), { recursive: true });
    await fs.writeFile(localFile, JSON.stringify([saved, ...stars].slice(0, 500), null, 2));
  });
  writing = write.catch(() => {});
  await write;
  return saved;
}

// For /admin, which needs Supabase. The page reads stars fresh on every visit, so changes show right away.
type AdminRow = Row & { hidden: boolean };
const adminColumns = "id,name,message,color,shape,face,x,y,created_at,hidden";

/** Every star, newest first, including hidden ones. */
export async function listAllStars(): Promise<AdminStar[]> {
  const rows = (await starRows(`?select=${adminColumns}&order=created_at.desc&limit=1000`)) as AdminRow[];
  return rows.map(row => ({ ...fromRow(row), hidden: row.hidden }));
}

/** Takes a star down from the sky, or puts it back. Null if it's gone. */
export async function setStarHidden(id: string, hidden: boolean): Promise<AdminStar | null> {
  const [row] = (await starRows(`?id=eq.${id}&select=${adminColumns}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ hidden }),
  })) as AdminRow[];
  return row ? { ...fromRow(row), hidden: row.hidden } : null;
}

/** Deletes a star for good. False if it was already gone. */
export async function deleteStar(id: string) {
  const rows = await starRows(`?id=eq.${id}&select=id`, { method: "DELETE", headers: { Prefer: "return=representation" } });
  return rows.length > 0;
}
