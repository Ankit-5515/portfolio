import type { Content, Room } from "./content";

const primary = [
  { label: "About", href: "/about" },
  { label: "Projects", href: "/work" },
  { label: "Experience", href: "/experience" },
  { label: "Skills", href: "/skills" },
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

// Only the exhibition is shortened; the separate portfolio pages and navigation stay available.
const omittedRoomLinks = new Set(["/about", "/work", "/resume", "/contact", "/portfolio", "/work/polar-twin"]);

function roomParagraph(room: Room): Room {
  const examples: Record<string, string> = {
    "/work/evenjo": "From discovering college events to joining student communities, Evenjo brings the experience into one place. I build practical features around those everyday needs.",
    "/skills": "I use Python to build prediction models and React, Node.js and MongoDB to develop Evenjo. Git helps me track changes as projects grow.",
    "/experience": "At Evenjo, I work on full-stack product development. During my BeeSkilled LMS internship, I prepared data, trained machine learning models and evaluated the results.",
    "/education": "I completed Classes 10 and 12 at Sainik School Korukonda. I am pursuing my BCA at Dr. Harisingh Gour Vishwavidyalaya, applying classroom concepts to practical projects.",
  };
  const example = examples[room.link];
  if (!example || room.description.includes(example)) return room;
  return { ...room, description: [room.description.trim(), example].filter(Boolean).join(" ") };
}

/** Arrange the public exhibition without writing to the published or draft content. */
export function arrangePublicRooms(data: Content): Room[] {
  const visibleProjects = new Set(data.projects.filter(project => project.visible).map(project => project.slug));
  const visible = data.rooms.filter(room => room.visible && (!room.project || visibleProjects.has(room.project)));
  if (!visible.length) return [];
  const entrance = visible.find(room => room.slug === "atrium") ?? visible[0];
  const saved = visible.filter(room => room.slug !== entrance.slug &&
    room.slug !== "research" && !omittedRoomLinks.has(room.link));
  const result = [entrance];
  const used = new Set([entrance.slug]);
  const reserved = new Set(data.rooms.map(room => room.slug));

  function append(room: Room) {
    if (!used.has(room.slug)) {
      result.push(roomParagraph(room));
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
  // Keep the featured project and other eligible saved exhibits, not the general Projects room.
  saved.filter(room => room.project || room.link.startsWith("/work/") || room.link === "/lab").forEach(append);
  const enabled = (name: Content["sections"][number]) => data.sections.includes(name) || saved.some(room => room.link === `/${name}`);
  if (enabled("skills")) section("/skills", "Skills", intro("skills", "Explore the tools and technologies I work with."));
  section("/experience", "Experience", intro("experience", "Explore my professional experience and the work behind it."));
  section("/education", "Education", intro("education", "Follow my academic journey and certifications."));
  if (enabled("achievements") && (data.achievements.length || saved.some(room => room.link === "/achievements"))) {
    section("/achievements", "Achievements", intro("achievements", "Explore my milestones and achievements."));
  }
  saved.forEach(append);
  return result;
}
