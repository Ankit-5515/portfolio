"use client";
import { useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { messageSchema, opportunityTypes } from "@/lib/content";

export function ContactForm() {
  const [state, setState] = useState({pending:false,text:"",error:false});
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const validation = messageSchema.safeParse(data);
    if (!validation.success) {
      setState({pending:false,text:"Check your details. Your message needs at least 10 characters.",error:true});
      return;
    }
    setState({pending:true,text:"",error:false});
    try {
      const response = await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
      const result = await response.json();
      setState({pending:false,text:result.message || result.error,error:!response.ok});
      if (response.ok) form.reset();
    } catch { setState({pending:false,text:"Unable to send your message. Please try again.",error:true}); }
  }
  return <form className="form-stack" onSubmit={submit}>
    <div className="form-pair"><label>Name<input name="name" autoComplete="name" required maxLength={100}/></label><label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label></div>
    <div className="form-pair"><label>Subject<input name="subject" required maxLength={150}/></label><label>Opportunity<select name="opportunity">{opportunityTypes.map(type=><option key={type}>{type}</option>)}</select></label></div>
    <label>Message<textarea name="message" rows={6} required minLength={10} maxLength={4000}/></label>
    <div hidden><label>Website<input autoComplete="off" tabIndex={-1} name="website"/></label></div>
    <button disabled={state.pending} className="button primary">{state.pending?"Sending…":"Send message"} <ArrowUpRight size={17}/></button>
    <p role={state.error?"alert":"status"}>{state.text}</p>
  </form>;
}
