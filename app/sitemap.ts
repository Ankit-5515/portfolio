import type { MetadataRoute } from "next";
import { published } from "@/lib/db";
import { sitemapUrls } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapUrls(await published()).map(url => ({ url }));
}
