"use client";

import Link from "next/link";
import { PublicImage } from "@/components/public-image";
import { ArrowUpRight, ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import type { Project } from "@/lib/content";
import { useReveal } from "./use-reveal";
import styles from "./projects.module.css";

function categoryKey(value: string) {
  return value.trim().toLowerCase();
}

function ProjectCard({ project, eager, heading: Heading }: { project: Project; eager: boolean; heading: "h2" | "h3" }) {
  const [broken, setBroken] = useState(false);
  const status = project.status.trim();
  return <li className={styles.item} data-reveal="">
    <Link href={`/work/${project.slug}`} className={styles.card}>
      <div className={styles.art}>
        {project.image && !broken ?
          <PublicImage src={project.image} alt="" fill quality={85} loading={eager ? "eager" : "lazy"} onError={() => setBroken(true)}
            sizes="(max-width: 620px) 94vw, (max-width: 1020px) 46vw, (max-width: 1240px) 31vw, 390px" /> :
          <div className={styles.constellation} data-flower={project.slug === "iris-flower-classification"} aria-hidden="true">
            <i/><i/><i/><i/><i/><i/><i/><i/><i/>
          </div>}
      </div>
      <div className={styles.body}>
        <div className={styles.meta}>
          {project.category && <p className={styles.category}>{project.category}</p>}
          {status && status.toLowerCase() !== "project" && <span className={styles.status} data-live={/^live\b/i.test(status)}>{status}</span>}
        </div>
        <div className={styles.title}>
          <Heading>{project.title}</Heading>
          <span className={styles.arrow}><ArrowUpRight size={19} strokeWidth={1.8} aria-hidden="true"/></span>
        </div>
        <p className={styles.summary}>{project.description}</p>
      </div>
    </Link>
  </li>;
}

export function ProjectGrid({ projects, filter = false, motion, heading }: {
  projects: Project[]; filter?: boolean; motion: boolean; heading: "h2" | "h3";
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const keyword = query.trim().toLowerCase();
  const categories = new Map<string, string>();
  for (const item of projects) {
    const key = categoryKey(item.category);
    if (key && !categories.has(key)) categories.set(key, item.category);
  }
  const items = projects.filter(item => (!category || categoryKey(item.category) === category) &&
    [item.title, item.category, item.description, ...item.tags].join(" ").toLowerCase().includes(keyword));
  const holder = useReveal<HTMLDivElement>(motion, items.map(item => item.slug).join(","));

  return <div className={styles.collection} ref={holder} data-motion={motion ? "on" : "off"}>
    {filter && <div className={styles.toolbar} role="search" aria-label="Filter projects">
      <label className={styles.search}>
        <span className="sr-only">Search projects</span>
        <Search size={17} aria-hidden="true"/>
        <input type="search" placeholder="Search projects or tools" value={query} onChange={event => setQuery(event.target.value)}/>
      </label>
      <label className={styles.filter}>
        <span className="sr-only">Category</span>
        <SlidersHorizontal size={16} aria-hidden="true"/>
        <select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {[...categories].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
      <span className="sr-only" role="status">{items.length} {items.length === 1 ? "project" : "projects"}</span>
    </div>}
    {items.length ? <ul className={styles.grid} aria-label="Projects">
      {items.map((project, index) => <ProjectCard key={project.slug} project={project} heading={heading} eager={heading === "h2" && index === 0}/>)}
    </ul> : <div className={styles.empty}>
      <p>No projects match this view.</p>
      {(category || query) && <button type="button" className="button small" onClick={() => { setQuery(""); setCategory(""); }}>Clear filters</button>}
    </div>}
  </div>;
}
