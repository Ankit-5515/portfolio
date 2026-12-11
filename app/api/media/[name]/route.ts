import { localStudio } from "@/lib/db";
import { readLocalMedia } from "@/lib/local-studio";
import { mediaTypeForName } from "@/lib/media";

export async function GET(request: Request, { params }: { params: Promise<{name:string}> }) {
  const { name } = await params;
  if (!localStudio || !/^[a-f0-9-]{36}\.[a-z0-9]+$/.test(name) || !mediaTypeForName(name)) {
    return new Response(null,{status:404});
  }
  const asset=readLocalMedia(name);
  if(!asset)return new Response(null,{status:404});
  const filename=new URL(request.url).searchParams.get("download");
  const headers:Record<string,string>={
    "Content-Type":asset.type,
    "Content-Length":String(asset.content.byteLength),
    "Cache-Control":"public, max-age=31536000, immutable",
    "Content-Security-Policy":"frame-ancestors 'self'",
  };
  if(filename)headers["Content-Disposition"]=`attachment; filename="${/^[a-zA-Z0-9._-]{1,100}$/.test(filename)?filename:name}"`;
  return new Response(asset.content,{headers});
}
