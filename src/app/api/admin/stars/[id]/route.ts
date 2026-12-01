import { guard } from "@/lib/admin-auth";
import { readJson } from "@/lib/read-json";
import { deleteStar, setStarHidden } from "@/lib/star-store";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const notFound = () => Response.json({ error: "that star isn't there any more" }, { status: 404 });

/** Takes a star down from the sky, or puts it back. Send { hidden }. */
export async function PATCH(request: Request, { params }: Context) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const { id } = await params;
  if (!uuid.test(id)) return notFound();
  const input = await readJson(request);
  if (typeof input?.hidden !== "boolean") return Response.json({ error: "something went wrong, try again" }, { status: 400 });
  try {
    const star = await setStarHidden(id, input.hidden);
    return star ? Response.json({ star }) : notFound();
  } catch (error) {
    console.error("Couldn't change a star", error);
    return Response.json({ error: "couldn't change it, try again in a minute" }, { status: 503 });
  }
}

/** Deletes a star for good. */
export async function DELETE(request: Request, { params }: Context) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const { id } = await params;
  if (!uuid.test(id)) return notFound();
  try {
    return (await deleteStar(id)) ? Response.json({ deleted: true }) : notFound();
  } catch (error) {
    console.error("Couldn't delete a star", error);
    return Response.json({ error: "couldn't delete it, try again in a minute" }, { status: 503 });
  }
}
