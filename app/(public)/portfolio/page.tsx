import { pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import Link from "next/link";
import { ArrowUpRight, Download, ScanLine } from "lucide-react";
import { published } from "@/lib/db";
import { overviewSections } from "@/lib/portfolio-presentation";
import type { Content } from "@/lib/content";
import { SectionContent } from "@/components/sections";

export async function generateMetadata() {
  return pageMetadata(await published(), "portfolio");
}

export default async function Portfolio() {
  const data = await published();
  const { profile, pages, resume } = data;
  const sections = overviewSections(data);
  const renderSection = (name: Content["sections"][number]) => <section className="professional-section" key={name} id={name} aria-labelledby={`${name}-heading`}>
    <div className="professional-section-heading"><h2 id={`${name}-heading`}>{pages[name].title}</h2><Link className="text-link" href={`/${name}`} aria-label={`Open page: ${pages[name].title}`}>Open page <ArrowUpRight size={15}/></Link></div>
    {pages[name].intro && name!=="contact" && <p className="professional-intro">{pages[name].intro}</p>}
    <SectionContent overview name={name} data={data}/>
  </section>;
  return <div className="shell professional-page">
    <StructuredData data={data} page="portfolio" />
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
    </header>
    {renderSection("about")}
    <nav className="professional-index" aria-label="Portfolio sections">
      {sections.map(name=><a key={name} href={`#${name}`}>{pages[name].title}</a>)}
    </nav>
    {sections.filter(name => name !== "about").map(renderSection)}
  </div>;
}
