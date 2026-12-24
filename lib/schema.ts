import type { Content, Project } from "./content";
import { absolute, pagePath, type Page } from "./seo";

function professionalProfiles({ github, linkedin }: Content["profile"]) {
  return [github, linkedin].filter((value, index) => {
    if (!value.startsWith("https://")) return false;
    const { hostname, pathname, username, password } = new URL(value);
    if (username || password) return false;
    return index === 0 ? /^(www\.)?github\.com$/.test(hostname) && /^\/[^/]+\/?$/.test(pathname)
      : /^(www\.)?linkedin\.com$/.test(hostname) && /^\/in\/[^/]+\/?$/.test(pathname);
  });
}

export function structuredData(data: Content, page: Page) {
  const { profile, pages } = data;
  const url = absolute(pagePath(page));
  const author = { "@id": absolute("/#person") };
  const site = { "@id": absolute("/#website") };
  const name = profile.name || profile.brand;
  const graph: object[] = [
    { "@type": "Person", ...author, name, url: absolute("/about"),
      description: profile.intro || undefined, sameAs: professionalProfiles(profile),
      image: profile.image ? absolute(profile.image) : undefined },
    { "@type": "WebSite", ...site, url: absolute("/"), name: name + " Portfolio", author, inLanguage: "en" }
  ];
  const project = typeof page === "object";
  const title = project ? page.title : page === "home" ? name : page === "portfolio" ? "Portfolio" : pages[page].title;
  const work = (item: Project) => ({
    "@type": "CreativeWork", "@id": absolute(pagePath(item)) + "#project",
    name: item.title, url: absolute(pagePath(item)), author,
    description: item.description || undefined, image: item.image ? absolute(item.image) : undefined,
    ...(item.link ? { sameAs: absolute(item.link) } : {}),
    ...(item.github ? { hasPart: { "@type": "SoftwareSourceCode", codeRepository: absolute(item.github) } } : {})
  });
  if (page === "work") graph.push(...data.projects.filter(item => item.visible).map(work));
  if (project) graph.push(work(page));
  const crumbs = { "@id": url + "#breadcrumbs" };
  if (page !== "home") {
    const trail = [{ name: "Home", item: absolute("/") }];
    if (project) trail.push({ name: pages.work.title, item: absolute("/work") });
    trail.push({ name: title, item: url });
    graph.push({ "@type": "BreadcrumbList", ...crumbs, itemListElement: trail.map((item, i) =>
      ({ "@type": "ListItem", position: i + 1, ...item })) });
  }
  graph.push({
    "@type": page === "about" ? "ProfilePage" : page === "work" ? "CollectionPage"
      : page === "contact" ? "ContactPage" : "WebPage",
    "@id": url + "#page", name: title, url, isPartOf: site, author, inLanguage: "en",
    mainEntity: page === "about" ? author : project ? { "@id": url + "#project" } : undefined,
    breadcrumb: page === "home" ? undefined : crumbs,
    hasPart: page === "work" ? data.projects.filter(item => item.visible).map(item =>
      ({ "@id": absolute(pagePath(item)) + "#project" })) : undefined
  });
  return { "@context": "https://schema.org", "@graph": graph };
}
