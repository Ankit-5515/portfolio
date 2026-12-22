import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Download, ScanLine } from "lucide-react";
import { published } from "@/lib/db";
import { SectionContent } from "@/components/sections";

export const metadata = { title: "Professional portfolio", alternates: { canonical: "/portfolio" } };

export default async function Portfolio() {
  const data = await published();
  const { profile, pages, resume } = data;
  const sections = [...new Set(data.sections)].filter(name => name !== "achievements" || data.achievements.length > 0);
  return <div className="shell professional-page">
    <header className="professional-hero">
      <div>
        {profile.availability && <p className="available"><i/> {profile.availability}</p>}
        <h1>{profile.name}</h1>
        <p className="professional-headline">{profile.headline} <span>{profile.subhead}</span></p>
        <p className="professional-intro">{profile.intro}</p>
        <div className="hero-actions">
          <Link className="button primary" href="/work">View projects <ArrowUpRight size={16}/></Link>
          <Link className="button" href={resume.file ? "/resume/download" : "/resume"} prefetch={false}>{resume.file ? "Download résumé" : "View résumé"}<Download size={16}/></Link>
          <Link className="text-link" href="/"><ScanLine size={16}/> Explore in 3D</Link>
        </div>
      </div>
      <div className="professional-visual"><Image src={profile.entrance || data.seo.image || "/entrance.webp"} alt="" fill unoptimized sizes="(max-width: 850px) 100vw, 40vw" priority /></div>
    </header>
    <nav className="professional-index" aria-label="Portfolio sections">
      {sections.map(name=><a key={name} href={`#${name}`}>{pages[name].title}</a>)}
    </nav>
    {sections.map(name=><section className="professional-section" key={name} id={name} aria-labelledby={`${name}-heading`}>
      <div className="professional-section-heading"><h2 id={`${name}-heading`}>{pages[name].title}</h2><Link className="text-link" href={`/${name}`}>Open page <ArrowUpRight size={15}/></Link></div>
      {pages[name].intro && name!=="contact" && <p className="professional-intro">{pages[name].intro}</p>}
      <SectionContent name={name} data={data}/>
    </section>)}
  </div>;
}
