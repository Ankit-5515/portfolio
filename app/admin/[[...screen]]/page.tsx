import { analyticsEnabled } from "@/lib/analytics";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { owner } from "@/lib/db";
import { seed } from "@/lib/seed";
import { contentSchema, type Content } from "@/lib/content";
import { localDraft, localMedia, localMessages, localRevisions } from "@/lib/local-studio";
import { mediaTypeForName, type MediaAsset } from "@/lib/media";
import { StudioEditor, DataExport, MediaUpload } from "@/components/studio";
import { signOut } from "../actions";

const screens = {
  content:"Global content", pages:"Public pages", projects:"Projects", skills:"Skills", experience:"Experience",
  education:"Education", certifications:"Certifications", achievements:"Achievements", testimonials:"Testimonials",
  media:"Media library", navigation:"Navigation", appearance:"Appearance", exhibition:"Exhibition",
  animations:"Animations", resume:"Résumé", messages:"Inbox", analytics:"Analytics", seo:"SEO", settings:"Settings", history:"Revisions", preview:"Draft preview"
};
type Screen=keyof typeof screens;
const fields:Partial<Record<Screen,keyof Content>>={content:"profile",pages:"pages",projects:"projects",skills:"skills",experience:"experience",education:"education",certifications:"certifications",achievements:"achievements",testimonials:"testimonials",navigation:"navigation",appearance:"theme",exhibition:"rooms",animations:"animations",resume:"resume",seo:"seo"};

async function studioData(db:NonNullable<Awaited<ReturnType<typeof owner>>>,name:Screen|undefined,needsMedia:boolean){
  if(db.kind==="local"){
    const draft=localDraft();
    return{
      data:draft?.data??seed, version:draft?.version??null,
      inbox:name==="messages"?{data:localMessages(),error:null}:null,
      history:name==="history"?{data:localRevisions(),error:null}:null,
      media:needsMedia?{data:localMedia(),error:null}:null,
    };
  }
  const client=db.client;
  const bucket=client.storage.from("portfolio-media");
  const [draft,inbox,history,files]=await Promise.all([
    client.from("draft").select("body,updated_at").eq("id",1).maybeSingle(),
    name==="messages"?client.from("messages").select("id,name,email,subject,opportunity,message,created_at").order("id",{ascending:false}).limit(100):null,
    name==="history"?client.from("revisions").select("id,body,created_at").order("id",{ascending:false}).limit(25):null,
    needsMedia?bucket.list("",{limit:100,sortBy:{column:"created_at",order:"desc"}}):null,
  ]);
  if(draft.error)throw new Error("The draft could not be loaded");
  const media=files?{
    error:files.error,
    data:files.data?.filter(file=>file.id!==null).map((file):MediaAsset=>({
      name:file.name,
      originalName:typeof file.metadata?.originalName==="string"?file.metadata.originalName:file.name,
      type:typeof file.metadata?.mimetype==="string"?file.metadata.mimetype:mediaTypeForName(file.name),
      url:bucket.getPublicUrl(file.name).data.publicUrl,
    })),
  }:null;
  return {data:draft.data?contentSchema.parse(draft.data.body):seed,version:draft.data?.updated_at??null,inbox,history,media};
}

export default async function Admin({params}:{params:Promise<{screen?:string[]}>}){
  const db=await owner();
  if(!db)redirect("/admin/login");
  const {screen=[]}=await params;
  const name=screen[0] as Screen|undefined;
  if(screen.length>1||(name&&!Object.hasOwn(screens,name)))notFound();
  const field=name&&fields[name];
  const {data,version,inbox,history,media}=await studioData(db,name,Boolean(field||name==="media"));
  return <>
    <header className="studio-top"><Link className="brand" href="/admin"><b>{data.profile.brand}</b><span>STUDIO</span></Link><Link className="text-link" href="/">Public website ↗</Link><form action={signOut}><button className="button">Sign out</button></form></header>
    <div className="studio-shell-grid"><nav aria-label="Studio" className="studio-nav">
      <Link href="/admin" aria-current={!name?"page":undefined}>Overview</Link>
      {Object.entries(screens).map(([key,label])=><Link href={`/admin/${key}`} key={key} aria-current={name===key?"page":undefined}>{label}</Link>)}
    </nav><section className="studio-body">
      <p className="eyebrow"><span/> OWNER WORKSPACE</p><h1>{name?screens[name]:"Overview"}</h1>
      {field&&<StudioEditor key={name} data={data} field={field} version={version} media={media?.data}/>}
      {(!name||name==="settings")&&<StudioEditor key={name||"overview"} data={data} version={version}/>}
      {name==="analytics"&&<p>{analyticsEnabled() ? "Public page views are configured for Vercel Web Analytics. See the Vercel dashboard for traffic reports." : "Analytics are disabled. This installation does not collect visitor events."}</p>}
      {name==="media"&&<><MediaUpload media={media?.data}/><p>Uploaded files can be opened by anyone with their link.</p>
        {media?.error&&<p role="alert">The media library could not load.</p>}</>}
      {inbox&&(inbox.error?<p role="alert">The inbox could not load.</p>:<><DataExport name="messages" data={inbox.data}/>{inbox.data?.length?inbox.data.map(message=><article className="studio-record" key={message.id}><h2>{message.subject}</h2><p>{message.name} · {message.email} · {message.opportunity}</p><p>{message.message}</p></article>):<p>No messages yet.</p>}</>)}
      {history&&(history.error?<p role="alert">Revision history could not load.</p>:<><DataExport name="revisions" data={history.data}/>{history.data?.length?history.data.map(revision=><details className="studio-record" key={revision.id}><summary>Revision {revision.id} · {new Date(revision.created_at).toISOString().slice(0,16).replace("T"," ")}</summary><StudioEditor data={contentSchema.parse(revision.body)} version={version} restore/></details>):<p>No publications yet.</p>}</>)}
      {name==="preview"&&<div className="studio-preview" style={{background:data.theme.background,color:data.theme.text}}>
        <p className="eyebrow">{data.profile.name} / PRIVATE PREVIEW</p><h2>{data.profile.headline}</h2><p>{data.profile.subhead}</p>
        <h3>Public pages</h3>{Object.entries(data.pages).map(([path,page])=><p key={path}>{page.title} · {page.intro}</p>)}
        <h3>Projects</h3>{data.projects.filter(item=>item.visible).map(project=><p key={project.slug}>{project.title} · {project.description}</p>)}
        <h3>Exhibition</h3>{data.rooms.filter(room=>room.visible).map(room=><p key={room.slug}>{room.title} · {room.description}</p>)}
      </div>}
    </section></div>
  </>;
}
