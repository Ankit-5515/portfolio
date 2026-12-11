import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { published } from "@/lib/db";

type Props={params:Promise<{slug:string}>};
async function getProject({params}:Props) {
  const {slug}=await params;
  const {projects}=await published();
  return projects.find(project=>project.slug===slug&&project.visible);
}
export async function generateMetadata(props:Props) {
  const project=await getProject(props);
  return project?{title:project.title,description:project.description,alternates:{canonical:`/work/${project.slug}`}}:{};
}
export default async function CaseStudy(props:Props) {
  const project=await getProject(props);
  if(!project) notFound();
  return <article className="shell inner-page case-study">
    <Link className="text-link" href="/work"><ArrowLeft size={17}/> All projects</Link>
    <p className="eyebrow"><span/> {project.category} / {project.status}</p>
    <h1>{project.title}</h1><p className="lede">{project.description}</p>
    {project.subtitle&&<p className="subtitle">{project.subtitle}</p>}
    <div className="hero-actions">{project.link&&<a className="button primary" href={project.link}>Visit project <ArrowUpRight size={17}/></a>}{project.github&&<a className="button" href={project.github}>Source code <ArrowUpRight size={17}/></a>}</div>
    {project.image&&<Image unoptimized width={1200} height={675} className="case-image" src={project.image} alt={project.title}/>}
    {project.approach&&<section><h2>Approach</h2><p>{project.approach}</p></section>}
    {!!project.features.length&&<section><h2>Capabilities</h2><ul>{project.features.map(feature=><li key={feature}>{feature}</li>)}</ul></section>}
    {!!project.tags.length&&<section><h2>Technology</h2><div className="tags">{project.tags.map(tag=><span key={tag}>{tag}</span>)}</div></section>}
    {!!project.gallery.length&&<section><h2>Gallery</h2><div className="gallery">{project.gallery.map((src,index)=><Image unoptimized width={1200} height={675} key={src+index} src={src} alt={`${project.title} screenshot ${index+1}`}/>)}</div></section>}
  </article>;
}
