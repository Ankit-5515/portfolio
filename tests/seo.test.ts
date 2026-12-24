import { describe, expect, it } from "vitest";
import { seed } from "../lib/seed";
import { routes, type PublicSection } from "../lib/content";
import { canonicalOrigin } from "../lib/site-url";
import { pageMetadata, pagePath, sitemapUrls, type Page } from "../lib/seo";
import { structuredData } from "../lib/schema";
import { publicPageview } from "../lib/analytics";

const origin = "https://www.ankitkumar.tech";
describe("Public search and sharing", () => {
  it.each(["http://ankitkumar.tech", "https://portfolio-preview.vercel.app", undefined])(
    "uses a stable canonical origin for %s", value => {
      expect(canonicalOrigin({ NEXT_PUBLIC_SITE_URL: value }).origin).toBe(origin);
    }
  );
  it("keeps metadata, page identity and sitemap in sync across all routes", () => {
    const pages: Page[] = ["home", "portfolio", ...Object.keys(routes) as PublicSection[], ...seed.projects.filter(p => p.visible)];
    const urls = sitemapUrls(seed);
    const titles = new Set();
    for (const page of pages) {
      const meta = pageMetadata(seed, page);
      const url = new URL(pagePath(page), origin).href;
      expect(meta.alternates?.canonical).toBe(url);
      expect(meta.description).toBeTruthy();
      expect(meta.openGraph).toMatchObject({ url, description: meta.description, images: [{ width: 1200, height: 630 }] });
      expect(meta.twitter).toMatchObject({ card: "summary_large_image", title: meta.openGraph?.title });
      expect(meta.robots).toMatchObject({ index: urls.includes(url) });
      titles.add(meta.openGraph?.title);
    }
    expect(titles.size).toBe(pages.length);
    expect(urls.join(" ")).not.toMatch(/#|\/lab|\/achievements|\/admin|\/explore|house-price-prediction/);
    expect(sitemapUrls({ ...seed, achievements: seed.education })).toContain(origin + "/achievements");
  });
  it("respects the owner's custom metadata and does not invent dimensions for a new image", () => {
    const seo = { title: "Custom", description: "My profile", image: "/custom.png" };
    expect(pageMetadata({ ...seed, seo }, "home").openGraph).toMatchObject({
      title: seo.title, description: seo.description, images: [{ url: origin + seo.image }]
    });
  });
  it("links the real person and visible projects, filtering unrelated profile URLs", () => {
    const profile = { ...seed.profile, github: "https://github.com/Ankit-5515", linkedin: "https://linkedin.com.example.com/in/wrong" };
    const graph = structuredData({ ...seed, profile }, "about")["@graph"];
    expect(graph).toContainEqual(expect.objectContaining({ "@type": "Person", sameAs: [profile.github] }));
    expect(graph).toContainEqual(expect.objectContaining({ "@type": "ProfilePage", mainEntity: { "@id": origin + "/#person" } }));
    expect(JSON.stringify(structuredData(seed, "work"))).not.toContain("house-price-prediction");
    expect(structuredData(seed, seed.projects[0])["@graph"]).toContainEqual(expect.objectContaining({
      "@type": "CreativeWork", url: origin + "/work/evenjo", author: { "@id": origin + "/#person" }
    }));
  });
  it("drops private URLs and custom events and removes queries and fragments", () => {
    const view = (path: string) => publicPageview({ type: "pageview", url: origin + path });
    expect(view("/work/evenjo?test=private#section")?.url).toBe(origin + "/work/evenjo");
    for (const path of ["/admin", "/admin/login", "/api/contact", "/unknown"]) expect(view(path)).toBeNull();
    expect(publicPageview({ type: "event", url: origin })).toBeNull();
  });
});
