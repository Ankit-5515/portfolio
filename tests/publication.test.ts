import { describe, expect, it } from "vitest";
import { publicSnapshot } from "../lib/publication";
import { seed } from "../lib/seed";
import { contentSchema } from "../lib/content";

describe("publication",()=>{
  it("omits unpublished projects, related rooms and unconsented testimonials",()=>{
    const data=structuredClone(seed);
    data.rooms[0].project="ipl-prediction";
    data.testimonials.push({title:"Pending",subtitle:"",description:"",consent:false,image:"",link:""});
    const snapshot=publicSnapshot(data);
    expect(snapshot.projects.some(project=>!project.visible)).toBe(false);
    expect(snapshot.rooms.find(room=>room.slug==="atrium")).toBeUndefined();
    expect(snapshot.testimonials).toHaveLength(0);
    expect(data.projects.some(project=>!project.visible)).toBe(true);
  });
  it("rejects duplicate route slugs and executable URLs",()=>{
    const data=structuredClone(seed);
    data.projects.push({...data.projects[0]});
    data.projects[0].link="javascript:alert(1)";
    expect(contentSchema.safeParse(data).success).toBe(false);
  });
});
