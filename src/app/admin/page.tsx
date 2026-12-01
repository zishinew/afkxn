import type { Metadata } from "next";
import { Admin } from "@/components/admin";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "admin · afkxn",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const { content } = await getSiteSettings();
  return <Admin name={content.name} />;
}
