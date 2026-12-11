import { z } from "zod";

export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const url = z.string().refine(value => {
  if (value === "") return true;
  if (value.trim() !== value || /[\r\n\t]/.test(value)) return false;
  if (/^\/(?![\/\\])[^\\]*$/.test(value)) return true;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}, "Use an HTTPS URL or a local path");
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const record = z.object({ title: z.string(), subtitle: z.string(), description: z.string(), link: url.default(""), image: url.default("") });
export const projectSchema = record.extend({
  slug, category: z.string(), status: z.string(), tags: z.array(z.string()), featured: z.boolean(),
  visible: z.boolean(), features: z.array(z.string()), approach: z.string(), github: url, gallery: z.array(url)
});
const vector = z.tuple([z.number(), z.number(), z.number()]);
export const roomSchema = z.object({
  slug, title: z.string(), description: z.string(), project: z.string(), link: url, visible: z.boolean(),
  image: url.default(""),
  color, camera: vector, target: vector, fov: z.number().min(20).max(90), duration: z.number().min(0).max(4),
  model: url.default(""), modelPosition: vector.default([0,1.2,-2.2]),
  modelRotation: vector.default([0,0,0]), modelScale: z.number().min(.01).max(20).default(1)
});
export const sections = ["work","about","skills","experience","education","achievements","resume","contact"] as const;
export const routes = {
  work: "Selected work", about: "About", skills: "Technical capabilities", experience: "Experience",
  education: "Education", achievements: "Achievements", lab: "Intelligence lab", resume: "Résumé",
  contact: "Contact", privacy: "Privacy"
};
export type PublicSection = keyof typeof routes;
const pageSchema = z.object({title: z.string().trim().min(1), intro: z.string(), image: url});
const introductions: Partial<Record<PublicSection,string>> = {
  contact: "The next great idea starts with a conversation.",
  privacy: "The contact form stores your name, email and message so Ankit can respond. A keyed connection hash helps limit abusive submissions. You can browse the portfolio without submitting personal information."
};
const pagesSchema = z.object(Object.fromEntries(Object.entries(routes).map(([section,title]) => [
  section, pageSchema.default({title,intro:introductions[section as PublicSection]||"",image:""})
])) as Record<PublicSection,z.ZodDefault<typeof pageSchema>>).prefault({});
export const contentSchema = z.object({
  version: z.literal(1),
  profile: z.object({ name: z.string(), brand: z.string(), headline: z.string(), subhead: z.string(), intro: z.string(),
    about: z.string(), availability: z.string(), email: z.string(), github: url, linkedin: url, image: url,
    entrance: url.default("") }),
  projects: z.array(projectSchema).refine(items => new Set(items.map(item => item.slug)).size === items.length, "Project slugs must be unique"),
  skills: z.array(record), experience: z.array(record), education: z.array(record), certifications: z.array(record),
  achievements: z.array(record), testimonials: z.array(record.extend({ consent: z.boolean() })),
  rooms: z.array(roomSchema).refine(items => new Set(items.map(item => item.slug)).size === items.length, "Room slugs must be unique"),
  navigation: z.array(z.object({ label: z.string(), href: url })),
  pages: pagesSchema,
  sections: z.array(z.enum(sections)),
  theme: z.object({ background: color, surface: color, text: color, muted: color, accent: color,
    font: z.enum(["Manrope","Inter","system"]), light: z.boolean() }),
  animations: z.object({ enabled: z.boolean(), duration: z.number().min(0).max(1500) }),
  resume: z.object({ file: url, description: z.string() }),
  seo: z.object({ title: z.string(), description: z.string(), image: url })
});
export type Content = z.infer<typeof contentSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Room = z.infer<typeof roomSchema>;
export const opportunityTypes = ["Internship","Employment","Freelance","Startup collaboration","Project collaboration","General inquiry"] as const;
export const messageSchema = z.object({
  name: z.string().trim().min(2).max(100), email: z.email().max(254), subject: z.string().trim().min(3).max(150),
  opportunity: z.enum(opportunityTypes), message: z.string().trim().min(10).max(4000), website: z.string().max(200).optional()
});
