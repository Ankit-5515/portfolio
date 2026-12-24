import { pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import Link from "next/link";
import { PublicImage } from "@/components/public-image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { published } from "@/lib/db";

type Props={params:Promise<{slug:string}>};
async function getProject({params}:Props) {
  const {slug}=await params;
  const data=await published();
  return { data, project: data.projects.find(item=>item.slug===slug&&item.visible) };
}
export async function generateMetadata(props:Props) {
  const { data, project }=await getProject(props);
  return project ? pageMetadata(data, project) : {};
}
export default async function CaseStudy(props:Props) {
  const { data, project }=await getProject(props);
  if(!project) notFound();
  return <article className="shell inner-page case-study">
    <StructuredData data={data} page={project} />
    <Link className="text-link" href="/work"><ArrowLeft size={17}/> All projects</Link>
    <p className="eyebrow"><span/> {project.category} / {project.status}</p>
    <h1>{project.title}</h1><p className="lede">{project.description}</p>
    {project.subtitle&&<p className="subtitle">{project.subtitle}</p>}
    <div className="hero-actions">{project.link&&<a className="button primary" href={project.link}>Visit project <ArrowUpRight size={17}/></a>}{project.github&&<a className="button" href={project.github}>Source code <ArrowUpRight size={17}/></a>}</div>
    {project.image&&<PublicImage width={1200} height={675} sizes="(max-width: 1240px) 95vw, 1200px" quality={85} loading="eager" className="case-image" src={project.image} alt={project.title}/>}
    {project.approach&&<section><h2>Approach</h2><p>{project.approach}</p></section>}
    {!!project.features.length&&<section><h2>Capabilities</h2><ul>{project.features.map(feature=><li key={feature}>{feature}</li>)}</ul></section>}
    {!!project.tags.length&&<section><h2>Technology</h2><div className="tags">{project.tags.map(tag=><span key={tag}>{tag}</span>)}</div></section>}
    {!!project.gallery.length&&<section><h2>Gallery</h2><div className="gallery">{project.gallery.map((src,index)=><PublicImage width={1200} height={675} sizes="(max-width: 1240px) 95vw, 1200px" quality={85} key={src+index} src={src} alt={`${project.title} screenshot ${index+1}`}/>)}</div></section>}
  </article>;
}
