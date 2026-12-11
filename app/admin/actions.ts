"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { localStudio, owner } from "@/lib/db";
import { contentSchema } from "@/lib/content";
import { publicSnapshot } from "@/lib/publication";
import { revokeLocalSession, saveLocalDraft, saveLocalMedia, sessionCookie } from "@/lib/local-studio";
import { identifyMedia, mediaTypes } from "@/lib/media";

export async function signOut(){
  if(localStudio){
    const jar=await cookies();
    revokeLocalSession(jar.get(sessionCookie)?.value);
    jar.set(sessionCookie,"",{path:"/admin",httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",maxAge:0});
  }else{
    const db=await owner();
    if(db?.kind==="supabase")await db.client.auth.signOut();
  }
  redirect("/admin/login");
}
export async function saveDraft(body:unknown, publish:boolean, expected:string|null){
  const db=await owner();
  if(!db)return {error:"Your owner session has expired."};
  const parsed=contentSchema.safeParse(body);
  if(!parsed.success)return {error:parsed.error.issues.map(issue=>`${issue.path.join(".")} — ${issue.message}`).slice(0,8).join("\n")};
  const snapshot=publish?publicSnapshot(parsed.data):null;
  let version:string|null=null;
  try{
    if(db.kind==="local"){
      version=saveLocalDraft(parsed.data,snapshot,expected);
    }else{
      const {data,error}=await db.client.rpc("save_dimension",{expected,source:parsed.data,snapshot});
      if(error?.code!=="40001"){
        if(error||typeof data!=="string")throw new Error("Failed to save the Studio document.");
        version=data;
      }
    }
  }catch{
    return {error:publish?"Publication failed. The previous draft and publication are intact.":"The draft could not be saved."};
  }
  if(!version)return {error:"The draft changed in another session. Reload Studio before saving again."};
  revalidatePath(publish?"/":"/admin","layout");
  return {message:publish?"Published to both experiences.":"Draft saved.",version};
}
export async function uploadMedia(form:FormData){
  const db=await owner();
  if(!db)return {error:"Your owner session has expired."};
  const file=form.get("file");
  if(!(file instanceof File)||!file.size||file.size>4_000_000)return {error:"Choose an image, PDF, video or GLB under 4 MB."};
  const bytes=Buffer.from(await file.arrayBuffer());
  const type=identifyMedia(bytes);
  if(!type)return {error:"Choose a PNG, JPEG, WebP, AVIF, PDF, MP4, WebM or GLB file."};
  const name=`${randomUUID()}.${mediaTypes[type]}`;
  const originalName=file.name.slice(0,200);
  try{
    if(db.kind==="local"){
      const asset=saveLocalMedia(name,originalName,type,bytes);
      revalidatePath("/admin","layout");
      return {message:asset.url,file:asset};
    }
    const bucket=db.client.storage.from("portfolio-media");
    const {error}=await bucket.upload(name,bytes,{contentType:type,metadata:{originalName}});
    if(error)return {error:"Upload failed. Verify the storage migration and try again."};
    const url=bucket.getPublicUrl(name).data.publicUrl;
    revalidatePath("/admin","layout");
    return {message:url,file:{name,url,type,originalName}};
  }catch{
    return {error:"Upload failed. Try again."};
  }
}
