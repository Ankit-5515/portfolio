"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Content } from "@/lib/content";
import styles from "./experience-timeline.module.css";

export function ExperienceTimeline({ items, motion, heading: Heading }: { heading: "h2" | "h3";
  items: Content["experience"];
  motion: boolean;
}) {
  const timeline = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = timeline.current;
    if (!motion || !list || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(entries => {
      // Stagger only the entries that arrive together. Newly scrolled-in roles start immediately.
      let stagger = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const row = entry.target as HTMLLIElement;
        observer.unobserve(row);
        row.style.setProperty("--delay", `${stagger}ms`);
        row.dataset.revealed = "true";
        stagger = Math.min(stagger + 560, 1120);
      }
    }, { rootMargin: "0px 0px -24px" });

    for (const row of list.children) observer.observe(row);
    return () => observer.disconnect();
  }, [items, motion]);

  if (!items.length) return <p>There are no published entries yet.</p>;

  return (
    <ol ref={timeline} aria-label="Work experience" className={styles.timeline}
      data-motion={motion ? "enabled" : "disabled"}>
      {items.map((item, index) => (
        <li key={item.title + index} className={styles.entry}>
          <span className={styles.rail} aria-hidden="true" />
          <span className={styles.node} aria-hidden="true" />
          <span className={`mono ${styles.ordinal}`} aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <article className={styles.panel}>
            <Heading>
              {item.image && <Image unoptimized width={44} height={44} src={item.image} alt="" />}
              {item.title}
            </Heading>
            <div className={styles.details}>
              {item.subtitle && <p className={styles.role}>{item.subtitle}</p>}
              {item.description && <p className={styles.description}>{item.description}</p>}
              {item.link && <a className={styles.link} href={item.link}>
                {item.link.startsWith("/work/") ? "View project" : "View details"}
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>}
            </div>
          </article>
        </li>
      ))}
    </ol>
  );
}
