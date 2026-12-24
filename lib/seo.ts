import type { Metadata } from "next";
import { routes, type Content, type Project, type PublicSection } from "./content";
import { canonicalOrigin } from "./site-url";

export const absolute = (path: string) => new URL(path, canonicalOrigin()).href;
export type Page = "home" | "portfolio" | PublicSection | Project;
export const pagePath = (page: Page) => typeof page !== "string" ? "/work/" + page.slug
  : page === "home" ? "/" : "/" + page;

export function indexable(data: Content, page: Page) {
  if (typeof page !== "string") return page.visible;
  switch (page) {
    case "lab": return false; // Filtered copy of /work, still available to visitors.
    case "education": return !!(data.education.length || data.certifications.length);
    case "work": return data.projects.some(project => project.visible);
    case "skills": case "achievements": case "experience": return !!data[page].length;
    default: return true;
  }
}

export function sitemapUrls(data: Content) {
  const pages: Page[] = ["home", "portfolio", ...Object.keys(routes) as PublicSection[], ...data.projects];
  return pages.filter(page => indexable(data, page)).map(page => absolute(pagePath(page)));
}

function summary(text: string) {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= 160) return clean;
  const first = clean.slice(0, 158);
  const clause = first.lastIndexOf(", ");
  const end = first.lastIndexOf(". ");
  if (end < 73 && clause > 105) return first.slice(0, clause) + ".";
  return end > 72 ? first.slice(0, end + 1) : first.replace(/\s+\S*$/, "").replace(/[,.:]+$/, "") + "…";
}

// Respect Studio edits. Only replace the original generic defaults on this portfolio.
function copy(data: Content, page: Page) {
  const { profile, seo, pages } = data;
  const name = profile.name || profile.brand;
  const projects = data.projects.filter(p => p.visible);
  const list = new Intl.ListFormat("en", { type: "conjunction" });
  const examples = list.format(projects.slice(0, 3).map(p => p.title));
  const hasEvenjo = data.experience.some(item => /^evenjo$/i.test(item.title.trim()));
  if (typeof page !== "string") return {
    title: [page.title, page.category, name].filter(Boolean).join(" | "),
    description: page.description || [page.title, page.subtitle, page.category, name].filter(Boolean).join(" · ")
  };
  if (page === "home") {
    const original = name === "Ankit Kumar" && hasEvenjo;
    return {
      title: original && seo.title === "Ankit Kumar | Full-Stack Developer, AI/ML & Co-founder"
        ? "Ankit Kumar | AI/ML & Full-Stack Developer, Evenjo Co-Founder" : seo.title || name,
      description: original && seo.description === "Explore Ankit Kumar’s interactive digital portfolio featuring software engineering, artificial intelligence, product development and startup projects."
        ? "Explore Ankit Kumar’s interactive 3D portfolio. Visit the exhibition rooms or browse projects, machine learning skills, experience and education."
        : seo.description || profile.intro || name
    };
  }
  if (page === "portfolio") return {
    title: name + " Portfolio | Projects, Skills & Experience",
    description: "Browse " + name + "’s projects, skills, education and experience in one overview, with links to case studies, a résumé and contact details."
  };
  const { title, intro } = pages[page];
  const degree = data.education.find(item => /Bachelor of Computer Applications/i.test(item.title));
  const descriptions: Record<PublicSection, string> = {
    about: profile.about || profile.intro,
    work: "Explore projects by " + name + (examples ? " including " + examples : "") + ". See how each was built and which technologies it uses.",
    lab: "Explore artificial intelligence and machine learning projects by " + name + ".",
    skills: name + "’s technical skills across " + list.format(data.skills.map(item => item.title)) + ".",
    experience: "Explore " + name + "’s experience at " + list.format(data.experience.map(item => item.title)) + ", including roles, responsibilities and technical work.",
    education: name + "’s education" + (degree ? ", including Bachelor of Computer Applications (BCA) studies at " + degree.subtitle +
      (degree.subtitle.trim() === "Dr. Harisingh Gour Vishwavidyalaya" ? " (DHSGSU), Sagar" : "") : " and academic background") + ".",
    resume: (data.resume.file ? "Preview or download " : "View ") + name + "’s résumé. " + data.resume.description,
    achievements: name + "’s achievements and milestones. " + (data.achievements[0]?.title || ""),
    contact: "Contact " + name + " about internships, freelance work, startup collaborations or employment. " + intro,
    privacy: "How " + name + "’s portfolio handles contact form submissions and limits abuse."
  };
  return {
    title: (page === "skills" && title === "Technical capabilities" ? "Technical Skills" : title) + " | " + name,
    description: (page !== "contact" && intro.trim()) || descriptions[page] || title + " | " + name
  };
}

export function pageMetadata(data: Content, page: Page): Metadata {
  const { title, description: text } = copy(data, page);
  const description = summary(text);
  const canonical = absolute(pagePath(page));
  const name = data.profile.name || data.profile.brand;
  const cover = typeof page === "string" && page !== "home" && page !== "portfolio" ? data.pages[page].image : "";
  const custom = cover || (data.seo.image !== "/entrance.webp" && data.seo.image);
  const image = custom
    ? { url: absolute(custom), alt: cover ? title : name + " portfolio" }
    : { url: absolute("/portfolio-share.jpg"), width: 1200, height: 630, type: "image/jpeg",
        alt: "Ankit Kumar’s portfolio showing the projects gallery and technical skills tree" };
  return {
    title: { absolute: title }, description,
    authors: [{ name, url: absolute("/about") }],
    alternates: { canonical },
    robots: { index: indexable(data, page), follow: true, "max-image-preview": "large" },
    openGraph: { type: "website", url: canonical, siteName: name + " Portfolio", locale: "en_IN",
      title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] }
  };
}
