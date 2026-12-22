import { describe, expect, it } from "vitest";
import { arrangePublicRooms, overviewSections, portfolioNavigation } from "../lib/portfolio-presentation";
import { publicSnapshot } from "../lib/publication";
import { seed } from "../lib/seed";

describe("public portfolio arrangement", () => {
  it("orders the requested links and preserves additional navigation", () => {
    const extra = { label: "Extra", href: "/skills" };
    expect(portfolioNavigation([...seed.navigation, extra])).toEqual([
      { label: "About", href: "/about" },
      { label: "Projects", href: "/work" },
      { label: "Experience", href: "/experience" },
      { label: "Education", href: "/education" },
      { label: "Contact", href: "/contact" },
      { label: "Overview", href: "/portfolio" }, extra
    ]);
  });

  it("preserves saved room objects and gives each published section its own room", () => {
    const data = publicSnapshot(seed);
    const before = structuredClone(data);
    const rooms = arrangePublicRooms(data);
    expect(data).toEqual(before);
    expect(rooms[0]).toEqual(data.rooms[0]);
    for (const saved of data.rooms) expect(rooms.find(room => room.slug === saved.slug)).toEqual(saved);
    const paths = rooms.slice(1).map(room => room.link);
    const primary = portfolioNavigation([]).map(link => link.href);
    expect(paths.filter(path => primary.includes(path))).toEqual(primary);
    expect(paths).toContain("/skills");
    expect(paths).toContain("/resume");
    expect(new Set(rooms.map(room => room.slug)).size).toBe(rooms.length);
    expect(arrangePublicRooms(data)).toEqual(rooms);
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
    expect(arrangePublicRooms(data).find(room => room.link === "/education")?.description).toBe(data.pages.education.intro);
    expect(overviewSections(data)[0]).toBe("about");
    expect(data).toEqual(before);
  });
});
