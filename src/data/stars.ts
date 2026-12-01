/**
 * Stars that visitors leave on the page: a little star they style themselves, with a
 * short note on it. Shared by the page and the server, so both agree on what's allowed.
 */

export const starColors = {
  butter: "#ffd45c",
  peach: "#ffa3c4",
  sky: "#86ccfa",
  mint: "#93e2b8",
  lilac: "#bfa9ff",
  cloud: "#ffffff",
} as const;
export const starShapes = ["star", "sparkle", "burst", "moon"] as const;
export const starFaces = ["smile", "sleepy", "wink", "none"] as const;

export type StarColor = keyof typeof starColors;
export type StarShape = (typeof starShapes)[number];
export type StarFace = (typeof starFaces)[number];
export type StarLook = { color: StarColor; shape: StarShape; face: StarFace };

export type Star = StarLook & {
  id: string;
  name: string;
  message: string;
  /** Where it was placed, as a fraction of the window's width and height. */
  x: number;
  y: number;
  createdAt: string;
};
export type NewStar = Omit<Star, "id" | "createdAt">;
/** A star as /admin sees it, including ones taken down. */
export type AdminStar = Star & { hidden: boolean };

export const NAME_MAX = 24;
export const MESSAGE_MAX = 140;
/** How many of the newest stars the page shows. */
export const STARS_SHOWN = 80;

// Control characters, zero-width characters and direction overrides, which can be used
// to hide text or flip the layout around.
const invisible = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/g;
const link = /(https?:\/\/|www\.|\.(com|net|org|io|gg|xyz|ru|ly|me|co|app|link|shop|site|top|info|biz)\b)/i;

export function cleanText(value: unknown) {
  return typeof value === "string" ? value.replace(invisible, " ").replace(/\s+/g, " ").trim() : "";
}

const isOneOf = <T extends string>(options: readonly T[], value: unknown): value is T => options.includes(value as T);
const place = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(0.98, Math.max(0.02, value)) : null);

/** Checks a star sent from the page. Returns the cleaned star, or what's wrong with it in words a visitor can read. */
export function parseNewStar(input: unknown): { star: NewStar } | { error: string } {
  const value = (input ?? {}) as Record<string, unknown>;
  const name = cleanText(value.name);
  const message = cleanText(value.message);
  const x = place(value.x);
  const y = place(value.y);
  if (!message) return { error: "write something on your star first" };
  if ([...message].length > MESSAGE_MAX) return { error: `keep it under ${MESSAGE_MAX} characters` };
  if ([...name].length > NAME_MAX) return { error: `names can be ${NAME_MAX} characters at most` };
  if (link.test(message) || link.test(name)) return { error: "no links on stars, sorry" };
  if (!isOneOf(Object.keys(starColors) as StarColor[], value.color) || !isOneOf(starShapes, value.shape) || !isOneOf(starFaces, value.face)) return { error: "that star style doesn't exist" };
  if (x === null || y === null) return { error: "pick a spot in the sky" };
  return { star: { name, message, color: value.color, shape: value.shape, face: value.face, x, y } };
}
