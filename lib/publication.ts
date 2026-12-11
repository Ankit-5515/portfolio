import { contentSchema } from "./content";

export function publicSnapshot(input:unknown) {
  const data=contentSchema.parse(input);
  const projects=data.projects.filter(project=>project.visible);
  const visible=new Set(projects.map(project=>project.slug));
  return {...data,projects,rooms:data.rooms.filter(room=>room.visible&&(!room.project||visible.has(room.project))),testimonials:data.testimonials.filter(item=>item.consent)};
}
