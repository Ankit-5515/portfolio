import { describe, expect, it } from "vitest";
import { arrangePublicRooms, overviewSections, portfolioNavigation } from "../lib/portfolio-presentation";
import { publicSnapshot } from "../lib/publication";
import { seed } from "../lib/seed";

describe("public portfolio arrangement", () => {
  it("orders the requested links and preserves additional navigation", () => {
    const extra = { label: "Extra", href: "/lab" };
    expect(portfolioNavigation([...seed.navigation, { label: "Technical capabilities", href: "/skills" }, extra])).toEqual([
      { label: "About", href: "/about" },
      { label: "Projects", href: "/work" },
      { label: "Experience", href: "/experience" },
      { label: "Skills", href: "/skills" },
      { label: "Education", href: "/education" },
      { label: "Contact", href: "/contact" },
      { label: "Overview", href: "/portfolio" }, extra
    ]);
  });

  it("removes only the requested exhibition rooms and keeps their pages and content", () => {
    const data = publicSnapshot(seed);
    const before = structuredClone(data);
    const rooms = arrangePublicRooms(data);
    expect(data).toEqual(before);
    expect(rooms[0]).toEqual(data.rooms[0]);
    expect(rooms.map(room => room.link)).toEqual([
      "/about", "/work/evenjo", "/lab", "/skills", "/experience", "/education"
    ]);
    expect(rooms.some(room => room.slug === "research" || room.slug === "collaboration")).toBe(false);
    expect(rooms.find(room => room.slug === "product")?.description).toContain("Evenjo");
    expect(rooms.find(room => room.slug === "studio")?.description).toContain("Python");
    expect(rooms.find(room => room.slug === "archive")?.description).toContain("BeeSkilled LMS");
    expect(rooms.find(room => room.link === "/education")?.description).toContain("Sainik School Korukonda");
    for (const saved of data.rooms.filter(room => ["product", "studio", "archive", "intelligence"].includes(room.slug))) {
      const displayed = rooms.find(room => room.slug === saved.slug);
      expect(displayed?.description).toContain(saved.description);
      expect({...displayed, description: saved.description}).toEqual(saved);
    }
    expect(new Set(rooms.map(room => room.slug)).size).toBe(rooms.length);
    expect(arrangePublicRooms(data)).toEqual(rooms);
  });

  it("does not resurrect explicitly saved section rooms that have been removed", () => {
    const data = structuredClone(seed);
    for (const [index, link] of ["/about", "/work", "/resume", "/contact", "/portfolio", "/work/polar-twin"].entries()) {
      data.rooms.push({...data.rooms[0], slug: `extra-${index}`, link, project: "", visible: true});
    }
    const rooms = arrangePublicRooms(data);
    expect(rooms.some(room => room.slug.startsWith("extra-"))).toBe(false);
    expect(rooms[0]).toEqual(data.rooms[0]);
  });

  it("does not expose a room whose linked project has been hidden", () => {
    const data = structuredClone(seed);
    data.projects = data.projects.map(project => project.slug === "campusai" ? {...project, visible: false} : project);
    const rooms = arrangePublicRooms(data);
    expect(rooms.some(room => room.slug === "intelligence")).toBe(false);
  });

  it("keeps edited educational records, page introductions and biography unchanged", () => {
    const data = structuredClone(seed);
    data.profile.about = "Edited biography";
    data.education[0].description = "Updated educational details";
    data.pages.education.intro = "My saved academic journey";
    const before = structuredClone(data);
    expect(arrangePublicRooms(data).find(room => room.link === "/education")?.description).toContain(data.pages.education.intro);
    expect(overviewSections(data)[0]).toBe("about");
    expect(data).toEqual(before);
  });
});
