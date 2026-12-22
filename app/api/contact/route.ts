import { createHmac } from "node:crypto";
import { messageSchema } from "@/lib/content";
import { localStudio, service } from "@/lib/db";
import { backendUnavailable } from "@/lib/supabase-config";
import { saveLocalMessage } from "@/lib/local-studio";

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 12_000) return Response.json({ error:"Message is too large." },{status:413});
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return Response.json({error:"Invalid message."},{status:400}); }
  const parsed = messageSchema.safeParse(json);
  if (!parsed.success || parsed.data.website) return Response.json({error:"Check the required fields."},{status:400});
  let saved:boolean;
  try{
    if(localStudio){
      saved=saveLocalMessage(parsed.data);
    }else{
      const db=service();
      const salt=process.env.CONTACT_RATE_SECRET;
      if(!db||!salt)return Response.json({error:"The contact inbox is currently unavailable."},{status:503});
      const ip=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()||"local";
      const contactKey=createHmac("sha256",salt).update(ip).digest("hex");
      const {error,data,status}=await db.rpc("submit_dimension",{payload:parsed.data,contact_key:contactKey});
      if(error && backendUnavailable({...error,status}))return Response.json({error:"The contact inbox is temporarily unavailable. Please try again later."},{status:503});
      if(error)throw new Error("Contact submission failed.");
      saved=data===true;
    }
  }catch{
    return Response.json({error:"The message could not be stored. Please try again."},{status:500});
  }
  if(!saved)return Response.json({error:"Too many messages. Try again in an hour."},{status:429});
  const token=process.env.RESEND_API_KEY;
  const to=process.env.CONTACT_NOTIFY_EMAIL;
  const from=process.env.CONTACT_FROM_EMAIL;
  if(token&&to&&from){
    try {
      const notification=await fetch("https://api.resend.com/emails",{
        method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
        body:JSON.stringify({from,to,subject:"New message from your portfolio",text:"Open the inbox in Portfolio Studio to read the message."}),
        signal:AbortSignal.timeout(4000)
      });
      if(!notification.ok)console.warn("Contact notification rejected",notification.status);
    } catch {console.warn("Contact notification unavailable");}
  }
  return Response.json({message:"Your message was saved to the portfolio inbox."});
}
