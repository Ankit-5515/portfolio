"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import type { Project } from "@/lib/content";

export function ProjectCard({project,index}:{project:Project;index:number}) {
  return <Link href={`/work/${project.slug}`} className="project-card">
    <div className={`project-art art-${project.slug}`}>
      {project.image ? <Image src={project.image} alt="" fill unoptimized sizes="(max-width: 500px) 95vw, 50vw"/> :
        <div className="art-mark" aria-hidden="true"><i/><i/><i/><strong>{project.title}</strong></div>}
      <span className="art-index">{String(index+1).padStart(2,"0")} / PROJECT</span><span className="card-arrow"><ArrowUpRight size={20}/></span>
    </div>
    <div className="card-caption"><div><p className="mono">{project.category}</p><h3>{project.title}</h3></div><span className="status">{project.status}</span></div>
    <p>{project.description}</p>
  </Link>;
}
export function ProjectGrid({projects,filter=false}:{projects:Project[];filter?:boolean}) {
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("");
  const items=projects.filter(item=>(!category||item.category===category)&&[item.title,item.description,...item.tags].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    {filter&&<div className="filters"><label>Search projects<input type="search" placeholder="Name or technology" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{[...new Set(projects.map(p=>p.category))].map(item=><option key={item}>{item}</option>)}</select></label></div>}
    {items.length?<div className="project-grid">{items.map((project,index)=><ProjectCard key={project.slug} project={project} index={index}/>)}</div>:<p>No projects match this view.</p>}
  </>;
}
