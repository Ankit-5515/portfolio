"use client";

import Image from "next/image";
import { ArrowUpRight, BrainCircuit, Braces, ChartNoAxesCombined, CodeXml, Layers3, Network, Wrench } from "lucide-react";
import type { CSSProperties } from "react";
import type { Content } from "@/lib/content";
import { useReveal } from "./use-reveal";
import styles from "./skill-tree.module.css";

function iconFor(title: string) {
  if (/language|programming/i.test(title)) return Braces;
  if (/intelligence|machine learning|\bai\b/i.test(title)) return BrainCircuit;
  if (/data|analy/i.test(title)) return ChartNoAxesCombined;
  if (/tools|workflow/i.test(title)) return Wrench;
  if (/develop|web|frontend|backend/i.test(title)) return CodeXml;
  return Layers3;
}

function leaves(description: string) {
  // Studio accepts either a list or freeform copy. Keep prose together.
  const text = description.trim();
  if (!text) return [];
  if (/[.!?]\s+[A-Z]/.test(text)) return [text];
  return text.split(/[,\n]+/).map(part => part.trim()).filter(Boolean)
    .map(part => part.replace(/\.$/, ""));
}

export function SkillTree({ items, motion, heading: Heading }: { heading: "h2" | "h3"; items: Content["skills"]; motion: boolean }) {
  const holder = useReveal<HTMLDivElement>(motion, JSON.stringify(items));
  if (!items.length) return <p>There are no published entries yet.</p>;
  return <div className={styles.tree} ref={holder} data-motion={motion ? "on" : "off"}
    data-compact={items.length > 5} style={{ "--columns": items.length } as CSSProperties}>
    <div className={styles.crown} data-reveal="" aria-hidden="true">
      <span className={styles.root}><Network size={23} strokeWidth={1.7} /></span>
      <svg className={styles.fan} viewBox="0 0 1000 90" preserveAspectRatio="none" fill="none">
        {items.map((item, index) => {
          const x = (index + .5) * 1000 / items.length;
          const d = `M500 0 C500 52 ${x} 24 ${x} 90`;
          return <g key={item.title + index}>
            <path className={styles.guide} d={d} vectorEffect="non-scaling-stroke" />
            <path className={styles.growth} d={d} vectorEffect="non-scaling-stroke" />
          </g>;
        })}
      </svg>
    </div>
    <ul className={styles.branches} aria-label="Skill groups">
      {items.map((item, index) => {
        const Icon = iconFor(item.title);
        const skills = leaves(item.description);
        return <li key={item.title + index} data-reveal="" className={styles.branch}>
          <div className={styles.category}>
            <span className={styles.symbol}>
              {item.image ? <Image unoptimized width={28} height={28} src={item.image} alt="" /> :
                <Icon size={23} strokeWidth={1.7} aria-hidden="true" />}
            </span>
            <div className={styles.name}>
              <Heading>{item.title}</Heading>
              {item.subtitle && <p>{item.subtitle}</p>}
            </div>
          </div>
          {skills.length > 0 && <ul className={styles.leaves} aria-label={item.title}>
            {skills.map((skill, i) => <li key={skill + i} className={styles.leaf}
              style={{"--leaf": Math.min(i, 10)} as CSSProperties}><span>{skill}</span></li>)}
          </ul>}
          {item.link && <a className={styles.link} href={item.link}>Details <ArrowUpRight size={14} aria-hidden="true" /></a>}
        </li>;
      })}
    </ul>
  </div>;
}
