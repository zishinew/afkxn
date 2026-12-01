/**
 * Everything on the page afkxn can change from /admin: name, about text, links and
 * button labels. What's written here is the starting point, and what the page falls
 * back to for anything not saved in /admin yet. Shared by the page, the admin page and
 * the server, so all three agree on what's allowed.
 */

/** Platforms a link can be. Each has its own icon; "link" is any other site. */
export const linkKinds = ["instagram", "tiktok", "youtube", "soundcloud", "spotify", "discord", "email", "link"] as const;
export type LinkKind = (typeof linkKinds)[number];
export const linkKindNames: Record<LinkKind, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  soundcloud: "SoundCloud",
  spotify: "Spotify",
  discord: "Discord",
  email: "Email",
  link: "Other link",
};

/**
 * One link under the about text. `value` is a web address, except for Discord (a
 * username, which the button copies, since Discord can't link to a profile by name) and
 * email (an address, which opens the mail app and is copied too). An empty web address
 * shows the icon without going anywhere yet.
 */
export type SiteLink = { kind: LinkKind; value: string };

export type SiteContent = {
  name: string;
  /** Shown after the name in the browser tab. */
  role: string;
  /** What search results and shared links show under the title. */
  description: string;
  /** The about text, one string per paragraph. */
  bio: string[];
  links: SiteLink[];
  /** The button beside "beats" that goes to another site. An empty label hides it. */
  elsewhere: { label: string; href: string };
  labels: { beats: string; star: string; enter: string; enterHint: string };
};

export const defaultContent: SiteContent = {
  name: "afkxn",
  role: "producer",
  description: "Beats by afkxn, a 22-year-old producer. Press play.",
  bio: [
    "Hi, world! I’m afkxn, a 22-year-old producer trying to make new stuff every day, inspired by artists like Slayr, Waera and Vax, and by my own creativity.",
    "If you like my stuff, hit me up on Instagram or Discord. I don’t bite, I promise.",
  ],
  links: [
    { kind: "instagram", value: "https://www.instagram.com/afkxn_pl/" },
    { kind: "tiktok", value: "" },
    { kind: "discord", value: "afkxn_plg" },
    { kind: "email", value: "alexislaplace99@gmail.com" },
  ],
  elsewhere: { label: "prod.heal", href: "" },
  labels: { beats: "beats", star: "leave a star", enter: "click to enter", enterHint: "best with sound on" },
};

/** Loops in the background from the moment a visitor clicks in, until /admin picks another track. */
export const defaultMusic = { url: "/media/another-slayr-beat.mp3", title: "another slayr beat" };

export const limits = {
  name: 20,
  role: 30,
  description: 160,
  paragraphs: 4,
  paragraph: 400,
  links: 8,
  linkValue: 300,
  elsewhereLabel: 24,
  label: 24,
};

/** Where a link goes, how it's announced, and what clicking it copies. */
export function linkTarget(link: SiteLink): { href: string | null; copy: string | null; label: string } {
  const label = linkKindNames[link.kind];
  if (link.kind === "discord") return { href: null, copy: link.value, label: `${label}: copy ${link.value}` };
  if (link.kind === "email") return { href: `mailto:${link.value}`, copy: link.value, label };
  return { href: link.value || "#", copy: null, label };
}

const invisible = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/g;
const clean = (value: unknown) => (typeof value === "string" ? value.replace(invisible, " ").replace(/\s+/g, " ").trim() : "");
const long = (text: string, max: number) => [...text].length > max;
const webAddress = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

/** Checks content sent from /admin. Returns it cleaned, or what's wrong in words afkxn can read. */
export function parseSiteContent(input: unknown): { content: SiteContent } | { error: string } {
  const value = (input ?? {}) as Record<string, unknown>;
  const name = clean(value.name);
  const role = clean(value.role);
  const description = clean(value.description);
  const bio = (Array.isArray(value.bio) ? value.bio : []).map(clean).filter(Boolean);
  const labelsIn = (value.labels ?? {}) as Record<string, unknown>;
  const labels = { beats: clean(labelsIn.beats), star: clean(labelsIn.star), enter: clean(labelsIn.enter), enterHint: clean(labelsIn.enterHint) };
  const elsewhereIn = (value.elsewhere ?? {}) as Record<string, unknown>;
  const elsewhere = { label: clean(elsewhereIn.label), href: clean(elsewhereIn.href) };

  if (!name) return { error: "the name can't be empty" };
  if (long(name, limits.name)) return { error: `the name can be ${limits.name} characters at most` };
  if (long(role, limits.role)) return { error: `the role can be ${limits.role} characters at most` };
  if (long(description, limits.description)) return { error: `the search description can be ${limits.description} characters at most` };
  if (!bio.length) return { error: "write at least one paragraph about you" };
  if (bio.length > limits.paragraphs) return { error: `${limits.paragraphs} paragraphs at most` };
  if (bio.some(paragraph => long(paragraph, limits.paragraph))) return { error: `paragraphs can be ${limits.paragraph} characters each` };

  const links: SiteLink[] = [];
  for (const raw of Array.isArray(value.links) ? value.links : []) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const kind = item.kind as LinkKind;
    const linkValue = clean(item.value);
    if (!linkKinds.includes(kind)) return { error: "pick what kind of link each one is" };
    const name = linkKindNames[kind];
    if (long(linkValue, limits.linkValue)) return { error: `the ${name} link is too long` };
    if (kind === "discord") {
      if (!/^[a-z0-9_.]{2,32}$/i.test(linkValue)) return { error: "the Discord username should be 2 to 32 letters, numbers, _ or ." };
    } else if (kind === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(linkValue)) return { error: "that email address doesn't look right" };
    } else if (linkValue && !webAddress(linkValue)) {
      return { error: `the ${name} link should be a full web address, starting with https://` };
    }
    links.push({ kind, value: linkValue });
  }
  if (links.length > limits.links) return { error: `${limits.links} links at most` };

  if (long(elsewhere.label, limits.elsewhereLabel)) return { error: `the other-site button can say ${limits.elsewhereLabel} characters at most` };
  if (elsewhere.href && !webAddress(elsewhere.href)) return { error: "the other-site button needs a full web address, starting with https://" };
  if (!labels.beats || !labels.star || !labels.enter) return { error: "button labels can't be empty" };
  if (Object.values(labels).some(label => long(label, limits.label))) return { error: `button labels can be ${limits.label} characters each` };

  return { content: { name, role, description, bio, links, elsewhere, labels } };
}

/** Saved content laid over the defaults, so anything never saved (or saved by an older version) still has a value. */
export function withDefaults(saved: unknown): SiteContent {
  if (!saved || typeof saved !== "object" || !Object.keys(saved).length) return defaultContent;
  const parsed = parseSiteContent({ ...defaultContent, ...(saved as object) });
  return "content" in parsed ? parsed.content : defaultContent;
}
