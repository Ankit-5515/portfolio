"use client";
import { Sun } from "lucide-react";
export function ThemeToggle() {
  return <button className="icon-button theme-toggle" type="button" aria-label="Switch appearance" onClick={event=>{
    const site=event.currentTarget.closest<HTMLElement>(".site");
    if(site) site.dataset.mode=site.dataset.mode==="light"?"dark":"light";
  }}><Sun size={16}/></button>;
}
