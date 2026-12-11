import { published } from "@/lib/db";
export async function GET(request:Request){
  const {resume}=await published();
  if(!resume.file)return Response.redirect(new URL("/resume",request.url));
  // External media stays on its origin, avoiding server-side requests to editable URLs.
  const target=new URL(resume.file,request.url);
  const localFile=target.origin===new URL(request.url).origin&&target.pathname.startsWith("/api/media/");
  const hostedFile=target.origin===process.env.NEXT_PUBLIC_SUPABASE_URL&&target.pathname.startsWith("/storage/v1/object/public/portfolio-media/");
  if(localFile||hostedFile){
    target.searchParams.set("download","Ankit-Kumar-Resume.pdf");
  }
  return Response.redirect(target);
}
