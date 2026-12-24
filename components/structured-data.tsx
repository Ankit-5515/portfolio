import type { Content } from "@/lib/content";
import type { Page } from "@/lib/seo";
import { structuredData } from "@/lib/schema";

export function StructuredData({ data, page }: { data: Content; page: Page }) {
  const json = JSON.stringify(structuredData(data, page)).replaceAll("<", "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
