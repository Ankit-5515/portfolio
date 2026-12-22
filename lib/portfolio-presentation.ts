import type { Content, Room } from "./content";

const primary = [
  { label: "About", href: "/about" },
  { label: "Projects", href: "/work" },
  { label: "Experience", href: "/experience" },
  { label: "Education", href: "/education" },
  { label: "Contact", href: "/contact" },
  { label: "Overview", href: "/portfolio" },
];

export function portfolioNavigation(navigation: Content["navigation"]) {
  return [...primary, ...navigation.filter(item => !primary.some(link => link.href === item.href))];
}

export function overviewSections(data: Content): Content["sections"] {
  return [...new Set<Content["sections"][number]>(["about", ...data.sections])]
    .filter(name => name !== "achievements" || data.achievements.length > 0);
}

/** Arrange the public exhibition without writing to the published or draft content. */
export function arrangePublicRooms(data: Content): Room[] {
  const visibleProjects = new Set(data.projects.filter(project => project.visible).map(project => project.slug));
  const saved = data.rooms.filter(room => room.visible && (!room.project || visibleProjects.has(room.project)));
  if (!saved.length) return [];
  const entrance = saved.find(room => room.slug === "atrium") ?? saved[0];
  const result = [entrance];
  const used = new Set([entrance.slug]);
  const reserved = new Set(data.rooms.map(room => room.slug));

  function append(room: Room) {
    if (!used.has(room.slug)) {
      result.push(room);
      used.add(room.slug);
    }
  }

  function section(href: string, title: string, description: string) {
    const existing = saved.find(room => !used.has(room.slug) && room.link === href && !room.project);
    if (existing) return append(existing);
    const base = `section-${href.slice(1)}`;
    let slug = base;
    for (let suffix = 2; reserved.has(slug); suffix++) slug = `${base}-${suffix}`;
    reserved.add(slug);
    append({
      slug, title, description, project: "", link: href, visible: true, image: "",
      color: data.theme.accent, camera: [3.8, 2.6, 6.9], target: [0, 2, -2],
      fov: 44, duration: 1, model: "", modelPosition: [0, 1.2, -2.2],
      modelRotation: [0, 0, 0], modelScale: 1
    });
  }

  const intro = (key: keyof Content["pages"], fallback: string) => data.pages[key].intro.trim() || fallback;
  section("/about", "About", intro("about", "Get to know me, my background and the story behind my work."));
  section("/work", "Projects", intro("work", "Explore my projects, case studies and the technologies behind them."));
  // Preserve project-specific exhibits and their saved copy and deep links.
  saved.filter(room => room.project || room.link.startsWith("/work/") || room.link === "/lab").forEach(append);
  const enabled = (name: Content["sections"][number]) => data.sections.includes(name) || saved.some(room => room.link === `/${name}`);
  if (enabled("skills")) section("/skills", "Skills", intro("skills", "Explore the tools and technologies I work with."));
  section("/experience", "Experience", intro("experience", "Explore my professional experience and the work behind it."));
  section("/education", "Education", intro("education", "Follow my academic journey and certifications."));
  if (enabled("achievements") && (data.achievements.length || saved.some(room => room.link === "/achievements"))) {
    section("/achievements", "Achievements", intro("achievements", "Explore my milestones and achievements."));
  }
  if (enabled("resume")) section("/resume", "Résumé", intro("resume", data.resume.description || "View my résumé."));
  section("/contact", "Contact", intro("contact", "Get in touch to discuss opportunities and collaborations."));
  saved.filter(room => room.link !== "/portfolio").forEach(append);
  section("/portfolio", "Overview", "Explore my complete portfolio, from my background to projects and professional experience.");
  saved.filter(room => room.link === "/portfolio").forEach(append);
  return result;
}
