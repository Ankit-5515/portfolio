import { describe, expect, it } from "vitest";
import { siteUrl } from "../lib/site-url";

const hosted = {
  VERCEL: "1",
  VERCEL_PROJECT_PRODUCTION_URL: "portfolio.vercel.app",
  VERCEL_URL: "portfolio-preview.vercel.app"
};

describe("public site URL", () => {
  it("prefers an explicit public origin over the Vercel production domain", () => {
    expect(siteUrl({ ...hosted, NEXT_PUBLIC_SITE_URL: "https://example.org/" }).origin).toBe("https://example.org");
  });

  it.each([undefined, "", "not a URL", "ftp://example.org", "http://localhost:3000", "http://127.0.0.1", "http://[::1]"])(
    "uses the stable production domain for an unusable hosted setting %s", value => {
      expect(siteUrl({ ...hosted, NEXT_PUBLIC_SITE_URL: value }).origin).toBe("https://portfolio.vercel.app");
    }
  );

  it("uses the deployment domain when it is the only available host", () => {
    expect(siteUrl({ VERCEL_URL: hosted.VERCEL_URL }).origin).toBe("https://portfolio-preview.vercel.app");
  });

  it("keeps local development URLs usable", () => {
    expect(siteUrl({}).origin).toBe("http://localhost:3000");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://localhost:4000" }).origin).toBe("http://localhost:4000");
  });
});
