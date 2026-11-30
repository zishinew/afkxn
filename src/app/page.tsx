import { Site } from "@/components/site";
import { getBeats } from "@/lib/beats";

export default async function Home() {
  const beats = await getBeats();
  return <Site beats={beats} />;
}
