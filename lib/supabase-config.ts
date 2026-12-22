/** Validate public connection settings without exposing configuration values. */
export function supabaseConfig(url: string | undefined, key: string | undefined) {
  if (!url?.trim() || !key?.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    const loopback = /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(parsed.hostname);
    if (parsed.protocol !== "https:" && !(loopback && parsed.protocol === "http:")) return null;
    if (parsed.username || parsed.password || parsed.search || parsed.hash || !["", "/"].includes(parsed.pathname)) return null;
    return { url: parsed.origin, key: key.trim() };
  } catch { return null; }
}

/** A connection failure is not a wrong password. Keep the error generic and safe. */
export function backendUnavailable(error: { status?: number; code?: string; name?: string; details?: string; message?: string } | null | undefined) {
  return Boolean(error && (error.status === 0 || (error.status ?? 0) >= 500 ||
    error.name === "AuthRetryableFetchError" || /\b(?:ENOTFOUND|ECONNREFUSED|ETIMEDOUT|AbortError|TimeoutError)\b/.test(`${error.details ?? ""} ${error.message ?? ""}`) || ["ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT", "PGRST000", "PGRST001", "PGRST002"].includes(error.code ?? "")));
}

/** Bound server-side requests, while also honoring cancellation from the SDK. */
export const boundedFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(8000);
  const signals = [timeout, init?.signal, input instanceof Request ? input.signal : undefined].filter((signal): signal is AbortSignal => Boolean(signal));
  return fetch(input, { ...init, signal: AbortSignal.any(signals), cache: "no-store" });
};
