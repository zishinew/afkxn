/** Rules for the admin password, shared by /admin and the server. */

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 200;

/** What's wrong with a new password, in words afkxn can read, or null if it's fine. */
export function newPasswordProblem(next: unknown, current?: unknown): string | null {
  if (typeof next !== "string" || !next) return "type a new password";
  const length = [...next].length;
  if (length < PASSWORD_MIN) return `the new password needs at least ${PASSWORD_MIN} characters`;
  if (length > PASSWORD_MAX) return `the new password can be ${PASSWORD_MAX} characters at most`;
  if (next !== next.trim()) return "the new password can't start or end with a space";
  if (next === current) return "that's the same as the current password";
  return null;
}
