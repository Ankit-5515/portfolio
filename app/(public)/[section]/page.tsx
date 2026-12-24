import { pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import { notFound } from "next/navigation";
import { PublicImage } from "@/components/public-image";
import { routes, type PublicSection } from "@/lib/content";
import { published } from "@/lib/db";
import { SectionContent } from "@/components/sections";

type Props={params:Promise<{section:string}>};
export async function generateMetadata({params}:Props) {
  const {section}=await params;
  if (!Object.hasOwn(routes,section)) return {};
  return pageMetadata(await published(), section as PublicSection);
}
export default async function Page({params}:Props) {
  const {section}=await params;
  if (!Object.hasOwn(routes,section)) notFound();
  const name=section as PublicSection;
  const data=await published();
  const {title,intro,image}=data.pages[name];
  return <div className="shell inner-page" data-section={name}>
    <StructuredData data={data} page={name} />
    <p className="eyebrow"><span/> Portfolio</p>
    <h1>{title}</h1>
    {image&&<PublicImage loading="eager" className="case-image" src={image} alt="" width={1200} height={675} sizes="(max-width: 1240px) 95vw, 1200px" quality={85}/>}
    {intro&&name!=="contact"&&<p className="lede mb-8">{intro}</p>}
    <SectionContent name={name} data={data}/>
  </div>;
}
