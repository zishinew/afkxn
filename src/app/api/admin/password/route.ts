import { changePassword, guard } from "@/lib/admin-auth";
import { readJson } from "@/lib/read-json";

export const dynamic = "force-dynamic";

/** Changes the admin password. Send { current, next }. */
export async function PUT(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const input = await readJson(request, 2000);
  if (!input) return Response.json({ error: "something went wrong, try again" }, { status: 400 });
  try {
    const failure = await changePassword(request, input.current, input.next);
    if (failure) return Response.json({ error: failure.error }, { status: failure.status });
    return Response.json({ changed: true });
  } catch (error) {
    console.error("Couldn't change the admin password", error);
    return Response.json({ error: "couldn't change it, try again in a minute" }, { status: 503 });
  }
}
