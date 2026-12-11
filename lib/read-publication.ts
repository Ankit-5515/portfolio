import { publicSnapshot } from "./publication";
import { seed } from "./seed";

export const publicFallback = publicSnapshot(seed);

type PublicationResult = {
  data: { body: unknown } | null;
  error: { code?: string; message?: string; details?: string } | null;
  status: number;
};

// Only public reads degrade to the bundled portfolio. Studio must still surface
// failures so an unavailable draft cannot be overwritten with default content.
export async function readPublication(read: () => PromiseLike<PublicationResult>) {
  let result: PublicationResult;
  try {
    result = await read();
  } catch {
    console.error("[portfolio] Publication request failed before receiving a response.");
    return publicFallback;
  }

  const { data, error, status } = result;
  if (error) {
    // Remote messages and stack traces can contain URLs, keys or user content.
    const code = error.code?.match(/^(?:PGRST[0-9]{3}|[A-Z0-9]{5})$/)?.[0]
      ?? (error.message === "Invalid API key" ? "invalid-key" : undefined)
      ?? error.details?.match(/\b(?:ENOTFOUND|ECONNREFUSED|ETIMEDOUT|TimeoutError|AbortError)\b/)?.[0]
      ?? "unknown";
    console.error(`[portfolio] Publication unavailable (status=${status} code=${code}).`);
    return publicFallback;
  }
  if (!data) return publicFallback;

  try {
    return publicSnapshot(data.body);
  } catch {
    console.error("[portfolio] Invalid publication content. Check the saved schema.");
    return publicFallback;
  }
}
