"use client";

import Image from "next/image";
import { ArrowUpRight, GraduationCap } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Content } from "@/lib/content";
import styles from "./education-roadmap.module.css";

export function EducationRoadmap({ items, motion, heading: Heading }: { heading: "h2" | "h3"; items: Content["education"]; motion: boolean }) {
  const roadmap = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = roadmap.current;
    if (!motion || !list || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      let delay = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const row = entry.target as HTMLLIElement;
        row.style.setProperty("--delay", `${delay}ms`);
        row.dataset.revealed = "true";
        delay = Math.min(delay + 160, 480);
        observer.unobserve(row);
      }
    }, { rootMargin: "0px 0px -16px" });
    for (const entry of list.children) observer.observe(entry);
    return () => observer.disconnect();
  }, [items, motion]);

  if (!items.length) return <p>There are no published entries yet.</p>;

  return <ol ref={roadmap} className={styles.roadmap} aria-label="Education and certifications"
    data-motion={motion ? "enabled" : "disabled"}>
    {items.map((item, index) => <li key={item.title + index} className={styles.stage}>
      <span className={styles.path} aria-hidden="true" />
      <span className={styles.marker} aria-hidden="true"><GraduationCap size={20} /></span>
      <article className={styles.card}>
        {item.image && <Image className={styles.image} src={item.image} unoptimized width={72} height={72} alt={item.title} />}
        <Heading>{item.title}</Heading>
        {item.subtitle && <p className={styles.institution}>{item.subtitle}</p>}
        {item.description && <p className={styles.description}>{item.description}</p>}
        {item.link && <a className={styles.link} href={item.link}>Details <ArrowUpRight size={15} aria-hidden="true" /></a>}
      </article>
    </li>)}
  </ol>;
}
