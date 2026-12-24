"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState } from "react";

// Restrict remote resizing to this portfolio's public bucket. If the optimizer
// fails, retry the original URL before the card switches to its decorative art.
const storage = "https://wnpfzmiwyiwayegmlsrt.supabase.co/storage/v1/object/public/portfolio-media/";

export function PublicImage({ src, onError, alt, optimizeLocal = false, ...props }: ImageProps & { optimizeLocal?: boolean }) {
  const [failed, setFailed] = useState<ImageProps["src"]>();
  const remote = typeof src === "string" && src.startsWith(storage) && /\.(png|jpe?g|webp|avif)$/i.test(src);
  const local = optimizeLocal && typeof src === "string" && src.startsWith("/api/media/");
  const retry = remote && failed !== src;
  // A responsive image may fail before hydration. Check the existing element
  // and listen for subsequent failures without forcing an extra network retry.
  const observe = useCallback((image: HTMLImageElement | null) => {
    if (!image || !retry) return;
    const original = () => setFailed(src);
    if (image.complete && !image.naturalWidth) {
      original();
      return;
    }
    image.addEventListener("error", original, { once: true });
    return () => image.removeEventListener("error", original);
  }, [retry, src]);
  return <Image {...props} key={retry ? "optimized" : "original"} ref={observe}
    src={src} alt={alt} unoptimized={!retry && !local} onError={retry ? undefined : onError} />;
}
