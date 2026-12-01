import type { Metadata } from "next";
import { Site } from "@/components/site";
import { getBeats } from "@/lib/beats";
import { getSiteSettings } from "@/lib/site-settings";

// The page is built ahead of time and rebuilt whenever something changes in /admin. This
// is a fallback in case one of those rebuilds is missed.
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { content } = await getSiteSettings();
  return {
    title: content.role ? `${content.name} · ${content.role}` : content.name,
    description: content.description || undefined,
  };
}

export default async function Home() {
  const [beats, { content, music }] = await Promise.all([getBeats(), getSiteSettings()]);
  return <Site beats={beats} content={content} music={music.url} />;
}
