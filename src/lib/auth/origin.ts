/** Returns the configured canonical application origin. Never derive auth links from request headers. */
export function getCanonicalAppOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return null;

  try {
    const parsed = new URL(configured);
    const localHttp = parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !localHttp) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}
