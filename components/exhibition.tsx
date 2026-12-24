"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Github, Grid2X2, Linkedin, ScanLine } from "lucide-react";
import { Component, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import type { Content, Project, Room } from "@/lib/content";

const Gallery = dynamic(() => import("./gallery-scene"), { ssr: false });
const emptySnapshot = () => "";
const serverVisibility = () => true;
const serverMotion = () => false;
const subscribeCapability = () => () => {};
let webGLSupported: boolean | undefined;


type Quality = "full" | "light";
type SceneState = "loading" | "ready" | "unavailable";
type Presentation = Pick<Content["profile"], "headline" | "subhead" | "intro" | "availability" | "github" | "linkedin">;
const destinationLabels: Record<string, string> = {
  "/about": "About me", "/work": "View portfolio", "/lab": "Explore AI projects",
  "/skills": "View skills", "/experience": "View experience", "/education": "View education",
  "/achievements": "View achievements", "/resume": "View résumé", "/contact": "Get in touch", "/portfolio": "View overview"
};

function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
}

function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

const reducedMotion = "(prefers-reduced-motion: reduce)";
const phoneWidth = "(max-width: 767px)";
const isPhone = () => window.matchMedia(phoneWidth).matches;

function subscribeWidth(listener: () => void) {
  const query = window.matchMedia(phoneWidth);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function RoomDescription({ text, phone }: { text: string; phone: boolean }) {
  const id = useId();
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [long, setLong] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useLayoutEffect(() => {
    const node = paragraph.current;
    if (!node || !phone) return;
    const measure = () => {
      const line = parseFloat(getComputedStyle(node).lineHeight);
      setLong(node.scrollHeight > 3 * line + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    document.fonts.addEventListener("loadingdone", measure);
    measure();
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [text, phone]);

  function toggle() {
    // Keep the artwork in place as the extra text opens below it.
    const scene = paragraph.current?.closest(".exhibition-landing")?.querySelector<HTMLElement>(".scene");
    if (!expanded && scene) scene.style.setProperty("--stage-height", scene.getBoundingClientRect().height + "px");
    setExpanded(value => !value);
  }

  return <>
    <p id={id} ref={paragraph} className="exhibit-description" data-collapsed={phone && long && !expanded}>{text}</p>
    {phone && long && <button type="button" className="room-more" aria-controls={id} aria-expanded={expanded} onClick={toggle}>
      {expanded ? "Read less" : "Read more"} <ChevronDown aria-hidden="true" size={16}/>
    </button>}
  </>;
}

function subscribeMotion(listener: () => void) {
  const preference = window.matchMedia(reducedMotion);
  preference.addEventListener("change", listener);
  return () => preference.removeEventListener("change", listener);
}

function subscribeQuality(listener: () => void) {
  window.addEventListener("portfolio-quality", listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener("portfolio-quality", listener);
    window.removeEventListener("storage", listener);
  };
}

function preferredQuality(): Quality {
  try {
    const saved = window.localStorage.getItem("dimension-gallery");
    if (saved === "light" || saved === "full") return saved;
  } catch {
    // Restrictive browser settings can block storage. Device defaults still apply.
  }

  const capabilities = navigator as Navigator & { deviceMemory?: number };
  const touchFirst = window.matchMedia("(pointer: coarse)").matches;
  return touchFirst || (capabilities.deviceMemory ?? 8) < 4 || navigator.hardwareConcurrency < 6 ? "light" : "full";
}

function setPreferredQuality(quality: Quality) {
  try {
    window.localStorage.setItem("dimension-gallery", quality);
    window.dispatchEvent(new Event("portfolio-quality"));
  } catch {
    // The selected quality remains available for the current room session.
  }
}

function supportsWebGL() {
  if (webGLSupported !== undefined) return webGLSupported;

  try {
    const context = document.createElement("canvas").getContext("webgl2");
    webGLSupported = context !== null;
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webGLSupported = false;
  }

  return webGLSupported;
}

class SceneBoundary extends Component<{ children: ReactNode; fallback: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.fallback(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function Exhibition({
  rooms,
  projects,
  profile,
  motion,
  preview = false
}: {
  rooms: Room[];
  projects: Pick<Project, "slug" | "title" | "category" | "link">[];
  profile?: Presentation;
  motion: boolean;
  preview?: boolean;
}) {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), emptySnapshot);
  const visible = useSyncExternalStore(subscribeVisibility, () => !document.hidden, serverVisibility);
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(reducedMotion).matches, serverMotion);
  const phone = useSyncExternalStore(subscribeWidth, isPhone, serverMotion) && !preview;
  const savedQuality = useSyncExternalStore<Quality>(subscribeQuality, preferredQuality, () => "full");
  const supported = useSyncExternalStore(subscribeCapability, supportsWebGL, () => true);
  const [qualityOverride, setQualityOverride] = useState<Quality>();
  const [previewSlug, setPreviewSlug] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [scene, setScene] = useState<SceneState>("loading");
  const [moving, setMoving] = useState(false);
  const swipe = useRef<{id: number; x: number; y: number} | null>(null);

  const quality = qualityOverride ?? savedQuality;
  const sceneState = supported ? scene : "unavailable";
  const index = Math.max(rooms.findIndex(room => room.slug === (preview ? previewSlug : hash)), 0);
  const room = rooms[index];

  function go(next: number) {
    const nextRoom = rooms[(next + rooms.length) % rooms.length];
    if (preview) setPreviewSlug(nextRoom.slug);
    else window.location.hash = nextRoom.slug;
  }

  function step(direction: number) {
    const nextSlug = (slug: string) => {
      const current = Math.max(0, rooms.findIndex(item => item.slug === slug));
      return rooms[(current + direction + rooms.length) % rooms.length].slug;
    };
    if (preview) setPreviewSlug(nextSlug);
    else window.location.hash = nextSlug(window.location.hash.slice(1));
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (event.target instanceof Element && event.target.closest("a, button, input, select, textarea")) {
      swipe.current = null;
      return;
    }
    swipe.current = event.pointerType === "touch" && event.isPrimary && rooms.length > 1
      ? {id: event.pointerId, x: event.clientX, y: event.clientY} : null;
  }

  function finishSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipe.current;
    swipe.current = null;
    if (!origin || event.pointerId !== origin.id) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  }

  function retry() {
    webGLSupported = undefined;
    setScene("loading");
    setMoving(false);
    setAttempt(current => current + 1);
  }

  if (!room) {
    return (
      <div className="shell inner-page">
        <h1>The exhibition is closed.</h1>
        {!preview && <Link className="button" href="/work">View portfolio</Link>}
      </div>
    );
  }

  const project = projects.find(item => item.slug === room.project);
  const showIntroduction = !preview && index === 0 && profile;
  const description = showIntroduction ? profile.intro || room.description : room.description;
  const roomLinkLabel = destinationLabels[room.link] ?? (project ? "View case study" : "View details");
  const roomNumber = String(index + 1).padStart(2, "0");
  const roomCount = String(rooms.length).padStart(2, "0");

  return (
    <section className={preview ? "exhibition exhibition-preview" : "exhibition exhibition-landing"}
      data-scene={sceneState} data-room={room.slug} data-motion={motion && !reduced ? "on" : "off"}
      data-transition={sceneState === "ready" && motion && !reduced && moving ? "moving" : "idle"}
      aria-label="3D exhibition">
      <div className="scene" aria-hidden="true" onPointerDownCapture={startSwipe}
        onPointerUpCapture={finishSwipe} onPointerCancelCapture={() => { swipe.current = null; }}>
        {sceneState !== "unavailable" && (
          <SceneBoundary key={`${quality}-${attempt}`} fallback={() => setScene("unavailable")}>
            <Gallery
              rooms={rooms}
              room={room}
              quality={quality}
              active={visible}
              motion={motion && !reduced}
              onRoom={go}
              onReady={() => setScene("ready")}
              onLost={() => setScene("unavailable")}
              onMotionChange={setMoving}
            />
          </SceneBoundary>
        )}
      </div>
      <div className="shell hud">
        <div className="hud-top">
          {preview && <div className="scene-status" role="status"><ScanLine size={15} /> Private 3D preview</div>}
          <label className="scene-quality">
            <span className="sr-only">Rendering quality</span>
            <select value={quality} onChange={event => {
              const value = event.target.value as Quality;
              setQualityOverride(value);
              setPreferredQuality(value);
              retry();
            }}>
              <option value="full">Full 3D</option>
              <option value="light">Lite 3D</option>
            </select>
          </label>
        </div>
        <div className="hud-bottom">
          <div className="exhibit-card" tabIndex={preview ? undefined : 0} aria-live="polite"
            onPointerDownCapture={phone ? startSwipe : undefined}
            onPointerUpCapture={phone ? finishSwipe : undefined}
            onPointerCancelCapture={phone ? () => { swipe.current = null; } : undefined}
            onKeyDown={phone ? event => {
              if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey) return;
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                step(event.key === "ArrowRight" ? 1 : -1);
              }
            } : undefined}>
            <p className="eyebrow"><span /> Room {roomNumber} / {roomCount}{showIntroduction && ` · ${room.title}`}
              <span className="room-progress" aria-hidden="true"><i style={{transform: `scaleX(${(index + 1) / rooms.length})`}} /></span>
            </p>
            <h1>{showIntroduction ? profile.headline || room.title : room.title}</h1>
            {showIntroduction && profile.subhead && <p className="exhibit-subhead">{profile.subhead}</p>}
            <RoomDescription key={room.slug} text={description} phone={phone}/>
            {showIntroduction && profile.intro && room.description && <p className="exhibit-context">{room.description}</p>}
            {showIntroduction && (profile.github || profile.linkedin) && <div className="exhibit-socials" aria-label="Social profiles">
              {profile.github && <a className="button glass" href={profile.github} target="_blank" rel="noopener noreferrer"><Github size={15} aria-hidden="true" /> GitHub <ArrowUpRight size={12} aria-hidden="true" /></a>}
              {profile.linkedin && <a className="button glass" href={profile.linkedin} target="_blank" rel="noopener noreferrer"><Linkedin size={15} aria-hidden="true" /> LinkedIn <ArrowUpRight size={12} aria-hidden="true" /></a>}
            </div>}
            {project && <p className="exhibit-context">{project.title} · {project.category}</p>}
            {sceneState === "unavailable" && (
              <div className="scene-notice" role="status">
                <p>WebGL is unavailable. You can still explore the rooms and portfolio links.</p>
                <button className="button small glass" type="button" onClick={retry}>Retry 3D</button>
              </div>
            )}
            <noscript><p>The 3D exhibition needs JavaScript. The portfolio links remain available.</p></noscript>
            {!preview && <div className="exhibit-links">
              {room.link && <Link className="button primary" href={room.link}>{roomLinkLabel} <ArrowUpRight size={16} /></Link>}
              {project?.link && <a className="button glass" href={project.link}>Live project <ArrowUpRight size={16} /></a>}
              {showIntroduction && <Link className={room.link ? "button glass" : "button primary"} href="/work">View portfolio <ArrowUpRight size={16} /></Link>}
            </div>}
            {showIntroduction && profile.availability && <p className="available"><i /> {profile.availability}</p>}
          </div>
          {rooms.length > 1 && <div className="hud-controls">
            <button className="icon-button glass" type="button" onClick={() => step(-1)} aria-label="Previous room"><ArrowLeft size={20} /></button>
            <details className="directory">
              <summary className="button glass"><Grid2X2 size={17} /> Rooms</summary>
              <ol>{rooms.map((item, position) => (
                <li key={item.slug}>
                  <button
                    aria-current={position === index ? "location" : undefined}
                    type="button"
                    onClick={event => {
                      go(position);
                      const directory = event.currentTarget.closest("details");
                      directory?.removeAttribute("open");
                      directory?.querySelector("summary")?.focus();
                    }}
                  >
                    <span>{String(position + 1).padStart(2, "0")}</span> {item.title}
                  </button>
                </li>
              ))}</ol>
            </details>
            <button className="icon-button glass" type="button" onClick={() => step(1)} aria-label="Next room"><ArrowRight size={20} /></button>
          </div>}
        </div>
      </div>
    </section>
  );
}
