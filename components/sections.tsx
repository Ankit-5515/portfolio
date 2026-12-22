import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Download } from "lucide-react";
import type { Content, PublicSection } from "@/lib/content";
import { SkillTree } from "./skill-tree";
import { ProjectGrid } from "./projects";
import { ContactForm } from "./contact-form";
import { EducationRoadmap } from "./education-roadmap";
import { ExperienceTimeline } from "./experience-timeline";

export function SectionContent({name,data}:{name:PublicSection;data:Content}) {
  const projects=data.projects.filter(project=>project.visible);
  switch(name) {
    case "skills": return <SkillTree items={data.skills} motion={data.animations.enabled}/>;
    case "work": return <ProjectGrid motion={data.animations.enabled} projects={projects.sort((a,b)=>Number(b.featured)-Number(a.featured))} filter/>;
    case "education": return <EducationRoadmap items={[...data.education, ...data.certifications]} motion={data.animations.enabled}/>;
    case "experience": return <ExperienceTimeline items={data.experience} motion={data.animations.enabled}/>;
    case "about": return <>
      <div className="about-content">
        {data.profile.image && <Image
          className="about-portrait"
          src={data.profile.image}
          alt={data.profile.name}
          width={280}
          height={350}
          sizes="(max-width: 620px) 192px, (max-width: 840px) 208px, (max-width: 1120px) 25vw, 280px"
          unoptimized={!data.profile.image.startsWith("/api/media/")}
          loading="eager"
        />}
        <p className="lede">{data.profile.about}</p>
      </div>
      {data.testimonials.some(item=>item.consent)&&<section className="records mt-10" aria-label="Testimonials">
        {data.testimonials.filter(item=>item.consent).map((item,index)=><article key={item.title+index}>
          {item.image?<Image unoptimized width={90} height={90} src={item.image} alt=""/>:<span/>}
          <figure><blockquote>{item.description}</blockquote><figcaption>{item.link?<a href={item.link}>{item.title}</a>:item.title} {item.subtitle}</figcaption></figure>
        </article>)}
      </section>}
    </>;
    case "lab": return <ProjectGrid motion={data.animations.enabled} filter projects={projects.filter(project=>["Artificial intelligence","Machine learning","Research & engineering"].includes(project.category))}/>;
    case "resume": return <div className="resume-panel"><h3>{data.profile.name}</h3><p>{data.resume.description}</p>
      {data.resume.file?<><Link className="button primary" href="/resume/download" prefetch={false}><Download size={17}/> Download PDF</Link>
        <iframe title="Résumé PDF preview" src={data.resume.file} loading="lazy"/></>:<Link className="button" href="/experience">View professional experience <ArrowUpRight size={17}/></Link>}</div>;
    case "contact": return <div className="contact-grid"><div>{data.pages.contact.intro&&<p className="lede">{data.pages.contact.intro}</p>}
      {data.profile.email&&<a href={`mailto:${data.profile.email}`}>{data.profile.email}</a>}
      {data.profile.github&&<a href={data.profile.github}>GitHub <ArrowUpRight size={15}/></a>}
      {data.profile.linkedin&&<a href={data.profile.linkedin}>LinkedIn <ArrowUpRight size={15}/></a>}</div><ContactForm/></div>;
    case "privacy": return null;
    default: {
      const items=data[name];
      return items.length?<div className="records">{items.map((item,index)=><article key={item.title+index}>
        <span className="mono record-index">{String(index+1).padStart(2,"0")}</span><div><h3>{item.title}</h3><p className="subtitle">{item.subtitle}</p><p>{item.description}</p>{item.link&&<a href={item.link}>Details <ArrowUpRight size={15}/></a>}</div>
        {item.image&&<Image unoptimized width={90} height={110} src={item.image} alt={item.title}/>}</article>)}</div>:<p>There are no published entries yet.</p>;
    }
  }
}
