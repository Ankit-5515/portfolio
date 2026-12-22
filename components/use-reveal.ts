"use client";

import { useEffect, useRef } from "react";

// Leave the server-rendered version readable without JS. Animate items only once, in view.
export function useReveal<T extends HTMLElement>(enabled: boolean, revision = "") {
  const holder = useRef<T>(null);
  useEffect(() => {
    const root = holder.current;
    if (!enabled || !root || !("IntersectionObserver" in window) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node = entry.target as HTMLElement;
        node.style.setProperty("--order", String(Math.min(order++, 5)));
        node.dataset.shown = "true";
        observer.unobserve(node);
      }
    }, { rootMargin: "0px 0px -12px" });
    root.querySelectorAll("[data-reveal]:not([data-shown])").forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [enabled, revision]);
  return holder;
}
