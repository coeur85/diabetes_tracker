/** Accepts only same-app paths for `?from=` so a crafted link can't redirect elsewhere. */
export function safeReturnPath(from: string | null, fallback: string): string {
  if (from && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\')) return from;
  return fallback;
}
