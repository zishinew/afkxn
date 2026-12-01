import { guard } from "@/lib/admin-auth";
import { listAllStars } from "@/lib/star-store";

export const dynamic = "force-dynamic";

/** Every star visitors have left, newest first, hidden ones included. */
export async function GET(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  try {
    return Response.json({ stars: await listAllStars() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Couldn't load stars for admin", error);
    return Response.json({ error: "couldn't load the stars, try again in a minute" }, { status: 503 });
  }
}
