import { describe, expect, it } from "vitest";
import { backendUnavailable, supabaseConfig } from "../lib/supabase-config";

describe("Supabase connection configuration", () => {
  it("accepts project origins and trims copied values", () => {
    expect(supabaseConfig(" https://example.supabase.co/ ", " public-key ")).toEqual({url:"https://example.supabase.co", key:"public-key"});
    expect(supabaseConfig("http://127.0.0.1:54321", "local-key")).not.toBeNull();
  });
  it("rejects malformed, insecure and incomplete settings", () => {
    for (const url of [undefined, "not-a-url", "http://example.com", "https://example.com/rest/v1", "https://user:pass@example.com", "https://example.com?key=x"]) {
      expect(supabaseConfig(url, "key")).toBeNull();
    }
    expect(supabaseConfig("https://example.com", "")).toBeNull();
  });
  it("distinguishes backend interruptions from authentication errors", () => {
    expect(backendUnavailable({status:0, name:"AuthRetryableFetchError"})).toBe(true);
    expect(backendUnavailable({status:503})).toBe(true);
    expect(backendUnavailable({code:"PGRST001"})).toBe(true);
    expect(backendUnavailable({status:400,code:"invalid_credentials"})).toBe(false);
    expect(backendUnavailable({status:429})).toBe(false);
  });
});
