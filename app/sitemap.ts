import type { MetadataRoute } from "next";
import { published } from "@/lib/db";
import { routes } from "@/lib/content";
export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  const base=process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000";
  const {projects}=await published();
  return ["/",...Object.keys(routes).map(route=>`/${route}`),...projects.filter(project=>project.visible).map(project=>`/work/${project.slug}`)].map(path=>({url:new URL(path,base).href}));
}
