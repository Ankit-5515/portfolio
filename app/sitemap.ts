import type { MetadataRoute } from "next";
import { published } from "@/lib/db";
import { routes } from "@/lib/content";
import { siteUrl } from "@/lib/site-url";
export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  const base=siteUrl();
  const {projects}=await published();
  return ["/","/portfolio",...Object.keys(routes).map(route=>`/${route}`),...projects.filter(project=>project.visible).map(project=>`/work/${project.slug}`)].map(path=>({url:new URL(path,base).href}));
}
