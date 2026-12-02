import { parseBeatDetails } from "@/data/beats";
import { guard } from "@/lib/admin-auth";
import { deleteBeat, updateBeat } from "@/lib/beats";
import { readJson } from "@/lib/read-json";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const notFound = () => Response.json({ error: "that beat isn't there any more" }, { status: 404 });

/** Edits a beat's details, or shows or hides it. */
export async function PATCH(request: Request, { params }: Context) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const { id } = await params;
  if (!uuid.test(id)) return notFound();
  const input = await readJson(request);
  if (!input) return Response.json({ error: "something went wrong, try again" }, { status: 400 });

  const changes: Parameters<typeof updateBeat>[1] = {};
  if (typeof input.published === "boolean") changes.published = input.published;
  if ("title" in input) {
    const parsed = parseBeatDetails(input);
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
    const { title, bpm, key, tags, collaborators, notes } = parsed.details;
    Object.assign(changes, { title, bpm, key, tags, collaborators, notes });
  }
  if (!Object.keys(changes).length) return Response.json({ error: "nothing to change" }, { status: 400 });

  try {
    const beat = await updateBeat(id, changes);
    return beat ? Response.json({ beat }) : notFound();
  } catch (error) {
    console.error("Couldn't update a beat", error);
    return Response.json({ error: "couldn't save that, try again in a minute" }, { status: 503 });
  }
}

/** Deletes a beat and its files. */
export async function DELETE(request: Request, { params }: Context) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const { id } = await params;
  if (!uuid.test(id)) return notFound();
  try {
    return (await deleteBeat(id)) ? Response.json({ ok: true }) : notFound();
  } catch (error) {
    console.error("Couldn't delete a beat", error);
    return Response.json({ error: "couldn't delete it, try again in a minute" }, { status: 503 });
  }
}
