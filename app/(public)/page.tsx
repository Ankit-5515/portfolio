import { pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import { Exhibition } from "@/components/exhibition";
import { arrangePublicRooms } from "@/lib/portfolio-presentation";
import { published } from "@/lib/db";

export async function generateMetadata() {
  return pageMetadata(await published(), "home");
}

export default async function Home() {
  const data = await published();
  const { profile, projects, animations } = data;

  return (
    <>
      <StructuredData data={data} page="home" />
      <Exhibition
        profile={{
          headline: profile.headline,
          subhead: profile.subhead,
          intro: profile.intro,
          availability: profile.availability,
          github: profile.github,
          linkedin: profile.linkedin
        }}
        rooms={arrangePublicRooms(data)}
        projects={projects.filter(project => project.visible).map(({slug, title, category, link}) =>
          ({slug, title, category, link}))}
        motion={animations.enabled}
      />
    </>
  );
}
