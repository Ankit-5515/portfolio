import { Exhibition } from "@/components/exhibition";
import { published } from "@/lib/db";

export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const { profile, projects, rooms, animations } = await published();
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    description: profile.intro,
    sameAs: [profile.github, profile.linkedin].filter(Boolean)
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replaceAll("<", "\\u003c") }} />
      <Exhibition
        profile={{
          headline: profile.headline,
          subhead: profile.subhead,
          intro: profile.intro,
          availability: profile.availability
        }}
        rooms={rooms.filter(room => room.visible)}
        projects={projects.filter(project => project.visible).map(({slug, title, category, link}) =>
          ({slug, title, category, link}))}
        motion={animations.enabled}
      />
    </>
  );
}
