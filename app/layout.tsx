import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import { published } from "@/lib/db";
import { canonicalOrigin } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const { seo, profile } = await published();
  return {
    metadataBase: canonicalOrigin(),
    title: { default:seo.title,template:`%s | ${profile.name || "Portfolio"}` }, description:seo.description,
  };
}
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
