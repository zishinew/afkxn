import { TITLE_MAX, uploadPath } from "@/data/beats";
import { cleanText } from "@/data/stars";
import { guard } from "@/lib/admin-auth";
import { beatAudio, uploaded } from "@/lib/beats";
import { readJson } from "@/lib/read-json";
import { getAdminSettings, setEntryMusic } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Changes the track that plays when someone enters the site. Send one of:
 * { beatId } to use one of the beats, { audioPath, title } for a track uploaded just for
 * this, or { reset: true } for the one built into the site.
 */
export async function PUT(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const input = await readJson(request);
  if (!input) return Response.json({ error: "something went wrong, try again" }, { status: 400 });
  try {
    if (input.reset === true) {
      await setEntryMusic(null, null);
    } else if (typeof input.beatId === "string") {
      const beat = uuid.test(input.beatId) ? await beatAudio(input.beatId) : null;
      if (!beat) return Response.json({ error: "that beat isn't there any more" }, { status: 404 });
      await setEntryMusic(beat.path, beat.title);
    } else {
      const path = input.audioPath;
      const title = cleanText(input.title).slice(0, TITLE_MAX) || "your track";
      if (typeof path !== "string" || !uploadPath.audio.test(path)) return Response.json({ error: "upload the track first" }, { status: 400 });
      if (!(await uploaded(path))) return Response.json({ error: "the track didn't finish uploading, try again" }, { status: 400 });
      await setEntryMusic(path, title);
    }
    return Response.json({ music: (await getAdminSettings()).music });
  } catch (error) {
    console.error("Couldn't change the entry music", error);
    return Response.json({ error: "couldn't change it, try again in a minute" }, { status: 503 });
  }
}
