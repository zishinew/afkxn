import { parseBeatDetails } from "@/data/beats";
import { guard } from "@/lib/admin-auth";
import { createBeat, listAllBeats } from "@/lib/beats";
import { readJson } from "@/lib/read-json";

export const dynamic = "force-dynamic";

/** Every beat, hidden ones too. */
export async function GET(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  try {
    return Response.json({ beats: await listAllBeats() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Couldn't list beats", error);
    return Response.json({ error: "couldn't load the beats, try again in a minute" }, { status: 503 });
  }
}

/** Adds a beat once its audio (and cover, if any) has been uploaded. */
export async function POST(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const input = await readJson(request);
  if (!input) return Response.json({ error: "something went wrong, try again" }, { status: 400 });
  const parsed = parseBeatDetails(input);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  try {
    const beat = await createBeat(parsed.details, input.audioPath, input.coverPath);
    if ("error" in beat) return Response.json(beat, { status: 400 });
    return Response.json({ beat }, { status: 201 });
  } catch (error) {
    console.error("Couldn't save a beat", error);
    return Response.json({ error: "couldn't save the beat, try again in a minute" }, { status: 503 });
  }
}
