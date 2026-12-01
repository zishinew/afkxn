import { checkUpload, type UploadKind } from "@/data/beats";
import { guard } from "@/lib/admin-auth";
import { createUploadLink, deleteUploads } from "@/lib/beats";
import { readJson } from "@/lib/read-json";

export const dynamic = "force-dynamic";

/** Hands the admin page a one-time link to upload an audio file or cover straight to storage. */
export async function POST(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const input = await readJson(request);
  const kind = input?.kind;
  if (kind !== "audio" && kind !== "cover") return Response.json({ error: "something went wrong, try again" }, { status: 400 });
  const problem = checkUpload(kind as UploadKind, input?.type, input?.size);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  try {
    return Response.json(await createUploadLink(kind, input!.type as string));
  } catch (error) {
    console.error("Couldn't make an upload link", error);
    return Response.json({ error: "storage isn't answering, try again in a minute" }, { status: 503 });
  }
}

/** Cleans up files from an upload that was cancelled or failed before it became a beat. */
export async function DELETE(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const input = await readJson(request);
  try {
    await deleteUploads(input?.paths);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Couldn't clean up uploads", error);
    return Response.json({ error: "couldn't clean up" }, { status: 503 });
  }
}
