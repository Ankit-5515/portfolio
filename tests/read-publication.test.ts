import { afterEach, describe, expect, it, vi } from "vitest";
import { readPublication } from "../lib/read-publication";
import { publicSnapshot } from "../lib/publication";
import { seed } from "../lib/seed";

afterEach(() => vi.restoreAllMocks());

describe("public content loading", () => {
  it("uses only visible bundled content before the first publication", async () => {
    const log = vi.spyOn(console, "error");
    const content = await readPublication(async () => ({ data: null, error: null, status: 200 }));
    expect(content).toEqual(publicSnapshot(seed));
    expect(log).not.toHaveBeenCalled();
  });

  it("falls back during an outage and reads the live publication on the next request", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const content = await readPublication(async () => ({
      data: null, error: { code: "PGRST205", message: "sensitive details" }, status: 404
    }));
    expect(content).toEqual(publicSnapshot(seed));
    expect(log).toHaveBeenCalledWith(expect.stringContaining("status=404 code=PGRST205"));
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive details");

    const body = structuredClone(seed);
    body.profile.headline = "Current publication";
    const live = await readPublication(async () => ({ data: { body }, error: null, status: 200 }));
    expect(live.profile.headline).toBe("Current publication");
    expect(live.projects.every(project => project.visible)).toBe(true);
  });

  it("handles transport errors and invalid rows without logging private data", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const offline = await readPublication(async () => { throw new Error("private URL"); });
    const invalid = await readPublication(async () => ({
      data: { body: { version: "private data" } }, error: null, status: 200
    }));
    expect(offline).toEqual(publicSnapshot(seed));
    expect(invalid).toEqual(offline);
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  });
});
