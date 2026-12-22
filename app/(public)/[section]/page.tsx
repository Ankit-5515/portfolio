import { notFound } from "next/navigation";
import Image from "next/image";
import { routes, type PublicSection } from "@/lib/content";
import { published } from "@/lib/db";
import { SectionContent } from "@/components/sections";

type Props={params:Promise<{section:string}>};
export async function generateMetadata({params}:Props) {
  const {section}=await params;
  if (!Object.hasOwn(routes,section)) return {};
  const {pages}=await published();
  const {title,intro,image}=pages[section as PublicSection];
  return {title,description:intro||undefined,openGraph:image?{images:[image]}:undefined,alternates:{canonical:`/${section}`}};
}
export default async function Page({params}:Props) {
  const {section}=await params;
  if (!Object.hasOwn(routes,section)) notFound();
  const name=section as PublicSection;
  const data=await published();
  const {title,intro,image}=data.pages[name];
  return <div className="shell inner-page" data-section={name}>
    <p className="eyebrow"><span/> Portfolio</p>
    <h1>{title}</h1>
    {image&&<Image unoptimized className="case-image" src={image} alt="" width={1200} height={675}/>}
    {intro&&name!=="contact"&&<p className="lede mb-8">{intro}</p>}
    <SectionContent name={name} data={data}/>
  </div>;
}
