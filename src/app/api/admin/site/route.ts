import { parseSiteContent } from "@/data/site";
import { guard } from "@/lib/admin-auth";
import { readJson } from "@/lib/read-json";
import { getAdminSettings, saveContent } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

/** The page's text, links and entry music as saved now. */
export async function GET(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  try {
    return Response.json(await getAdminSettings(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Couldn't load the site settings", error);
    return Response.json({ error: "couldn't load the site text, try again in a minute" }, { status: 503 });
  }
}

/** Saves the name, about text, links and button labels. */
export async function PUT(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const input = await readJson(request, 20000);
  if (!input) return Response.json({ error: "something went wrong, try again" }, { status: 400 });
  const parsed = parseSiteContent(input.content);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  try {
    await saveContent(parsed.content);
    return Response.json({ content: parsed.content });
  } catch (error) {
    console.error("Couldn't save the site settings", error);
    return Response.json({ error: "couldn't save, try again in a minute" }, { status: 503 });
  }
}
