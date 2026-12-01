/** Reads a small JSON object from a request body, or null if it's too big or not an object. */
export async function readJson(request: Request, maxLength = 4000): Promise<Record<string, unknown> | null> {
  const body = await request.text();
  if (body.length > maxLength) return null;
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
