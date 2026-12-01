import { parseNewStar } from "@/data/stars";
import { listStars, saveStar } from "@/lib/star-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ stars: await listStars() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Couldn't load stars", error);
    return Response.json({ stars: [] }, { status: 503 });
  }
}

// A light brake on spam: a few stars per visitor every ten minutes. It's per server
// instance, so on a host that runs many instances it's looser than it looks.
const WINDOW = 10 * 60 * 1000;
const PER_WINDOW = 3;
const recent = new Map<string, number[]>();

function tooSoon(visitor: string) {
  const now = Date.now();
  const times = (recent.get(visitor) ?? []).filter(time => now - time < WINDOW);
  if (recent.size > 5000) recent.clear();
  if (times.length >= PER_WINDOW) {
    recent.set(visitor, times);
    return true;
  }
  recent.set(visitor, [...times, now]);
  return false;
}

export async function POST(request: Request) {
  const body = await request.text();
  if (body.length > 2000) return Response.json({ error: "that star is too big" }, { status: 413 });
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(body);
  } catch {
    return Response.json({ error: "something went wrong, try again" }, { status: 400 });
  }

  const parsed = parseNewStar(input);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  // A field people never see. Bots fill it in; they get a nod but nothing is saved.
  if (input.website) return Response.json({ star: { ...parsed.star, id: crypto.randomUUID(), createdAt: new Date().toISOString() } }, { status: 201 });

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
  if (tooSoon(visitor)) return Response.json({ error: "that's a lot of stars! try again in a few minutes" }, { status: 429 });

  try {
    return Response.json({ star: await saveStar(parsed.star) }, { status: 201 });
  } catch (error) {
    console.error("Couldn't save a star", error);
    return Response.json({ error: "the sky is closed right now, try again later" }, { status: 503 });
  }
}
