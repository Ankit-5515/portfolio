import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import { published } from "@/lib/db";

export async function generateMetadata(): Promise<Metadata> {
  const { seo, profile } = await published();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    title: { default:seo.title,template:`%s | ${profile.name || "Portfolio"}` }, description:seo.description,
    openGraph:{title:seo.title,description:seo.description,images:seo.image?[seo.image]:[]},
    twitter:{card:"summary_large_image",title:seo.title,description:seo.description,images:seo.image?[seo.image]:[]}
  };
}
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
