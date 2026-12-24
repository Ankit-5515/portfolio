import type { BeforeSendEvent } from "@vercel/analytics/next";

export function analyticsEnabled() {
  return process.env.VERCEL_ENV === "production" && process.env.PORTFOLIO_ANALYTICS === "1";
}

// Never record authentication/Studio paths, free text fields, search terms or hash fragments.
export function publicPageview(event: BeforeSendEvent) {
  if (event.type !== "pageview") return null;
  try {
    const url = new URL(event.url);
    if (url.origin !== "https://www.ankitkumar.tech" || !/^\/(?:about|work(?:\/[a-z0-9-]+)?|skills|education|experience|portfolio|achievements|lab|contact|resume|privacy)?$/.test(url.pathname)) return null;
    return { ...event, url: url.origin + url.pathname };
  } catch {
    return null;
  }
}
