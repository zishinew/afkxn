import { endSession, fromThisSite, sessionState, signIn } from "@/lib/admin-auth";
import { readJson } from "@/lib/read-json";

export const dynamic = "force-dynamic";

/** Whether this browser is signed in, and whether admin is set up at all. */
export async function GET() {
  return Response.json(await sessionState(), { headers: { "Cache-Control": "no-store" } });
}

/** Signs in with the admin password. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return Response.json({ error: "that didn't come from this site" }, { status: 403 });
  const input = await readJson(request, 1000);
  try {
    const failure = await signIn(request, input?.password);
    if (failure) return Response.json({ error: failure.error }, { status: failure.status });
    return Response.json({ signedIn: true });
  } catch (error) {
    console.error("Couldn't sign in", error);
    return Response.json({ error: "the database can't be reached right now, try again in a minute" }, { status: 503 });
  }
}

/** Signs out. */
export async function DELETE(request: Request) {
  if (!fromThisSite(request)) return Response.json({ error: "that didn't come from this site" }, { status: 403 });
  await endSession();
  return Response.json({ signedIn: false });
}
