export function siteUrl(env: Record<string, string | undefined> = process.env): URL {
  const { NEXT_PUBLIC_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL } = env;
  const hosted = env.VERCEL === "1" || VERCEL_PROJECT_PRODUCTION_URL || VERCEL_URL;

  for (const value of [NEXT_PUBLIC_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL]) {
    const address = value?.trim();
    if (!address) continue;
    try {
      // Vercel supplies hostnames without a protocol.
      const url = new URL(address.includes("://") ? address : `https://${address}`);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
      const host = url.hostname.replace(/\.$/, "");
      if (hosted && /^(?:localhost|.*\.localhost|127\..*|0\.0\.0\.0|\[::1\]|\[::\])$/.test(host)) continue;
      return new URL(url.origin);
    } catch {
      // An invalid setting should not break page rendering.
    }
  }
  return new URL("http://localhost:3000");
}

// Public links must never point to a preview deployment or a developer's machine.
export function canonicalOrigin(env: Record<string, string | undefined> = process.env) {
  const url = siteUrl(env);
  if (/^(?:www\.)?ankitkumar\.tech$|\.vercel\.app$|^localhost$|^127\.|^\[::1\]$/i.test(url.hostname)
      || !env.NEXT_PUBLIC_SITE_URL?.trim()) {
    return new URL("https://www.ankitkumar.tech");
  }
  return url;
}
