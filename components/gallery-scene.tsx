"use client";

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { MathUtils, PerspectiveCamera, Vector3, type Group, type PointLight } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Room } from "@/lib/content";
import { EXHIBIT_ANCHOR, GalleryStage, RoomSculpture } from "./gallery-art";

type Shot =
  | {phase: "idle"}
  | {phase: "leave"; started: number; duration: number; opacity: number; eye: Vector3}
  | {phase: "cut"; destination: string}
  | {phase: "enter"; started: number; duration: number};

function cameraRig(room: Room) {
  // Saved rooms use an exhibition-wide X coordinate. Frame each one in its own bay.
  const eye = new Vector3(room.camera[0] - room.target[0], room.camera[1], room.camera[2]);
  const focus = new Vector3(0, room.target[1], room.target[2]);
  return {eye, focus, arrival: eye.clone().lerp(focus, -.065), fov: room.fov};
}

function placeCamera(camera: PerspectiveCamera, eye: Vector3, rig: ReturnType<typeof cameraRig>) {
  camera.position.copy(eye);
  camera.lookAt(rig.focus);
  if (camera.fov !== rig.fov) {
    camera.fov = rig.fov;
    camera.updateProjectionMatrix();
  }
}

function shotDuration(room: Room) {
  return MathUtils.clamp(room.duration * 580, 380, 720);
}

function ease(progress: number) {
  return progress * progress * (3 - 2 * progress);
}

function Director({requested, shown, motion, rendering, shade, onCut, onMotionChange}: {
  requested: Room; shown: Room; motion: boolean; rendering: boolean;
  shade: RefObject<HTMLDivElement | null>;
  onCut: () => void; onMotionChange: (moving: boolean) => void;
}) {
  const invalidate = useThree(state => state.invalidate);
  const camera = useThree(state => state.camera);
  const {width, height} = useThree(state => state.size);
  const rig = useMemo(() => cameraRig(shown), [shown]);
  const scratch = useMemo(() => new Vector3(), []);
  const shot = useRef<Shot>({phase: "idle"});
  const darkness = useRef(0);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    // A phone has a separate stage above the copy. Fit the pedestal between the controls.
    const compact = width <= 760;
    const portrait = width / height < .9;
    const zoom = compact ? Math.min(1.94, 1.68 * width / height) : 1;
    const left = compact || portrait ? 0 : -Math.round(Math.min(width * .115, 168));
    const top = Math.round(height * (compact ? .035 : portrait ? .16 : 0));
    const viewWidth = width / zoom;
    const viewHeight = height / zoom;
    camera.setViewOffset(width, height, (width - viewWidth) / 2 + left,
      (height - viewHeight) / 2 + top / zoom, viewWidth, viewHeight);
    invalidate();
  }, [camera, height, invalidate, width]);

  useEffect(() => {
    if (rendering) invalidate();
  }, [invalidate, requested, shown, motion, rendering]);

  useFrame(({camera}) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const now = performance.now();
    const requestedChange = requested.slug !== shown.slug;

    function cover(opacity: number) {
      if (opacity === darkness.current) return;
      darkness.current = opacity;
      shade.current?.style.setProperty("opacity", String(opacity));
    }

    if (!motion || !requested.duration) {
      if (shot.current.phase !== "idle") onMotionChange(false);
      shot.current = {phase: "idle"};
      cover(0);
      placeCamera(camera, rig.eye, rig);
      if (requestedChange) onCut();
      return;
    }

    const activeShot = shot.current;
    if (requestedChange && (activeShot.phase === "idle" || activeShot.phase === "enter")) {
      shot.current = {
        phase: "leave", started: now,
        duration: Math.max(70, shotDuration(requested) * .34 * (1 - darkness.current)),
        opacity: darkness.current, eye: camera.position.clone()
      };
      if (activeShot.phase === "idle") onMotionChange(true);
    }

    const current = shot.current;
    switch (current.phase) {
      case "idle":
        placeCamera(camera, rig.eye, rig);
        break;
      case "leave": {
        const progress = Math.min(1, (now - current.started) / current.duration);
        placeCamera(camera, scratch.copy(current.eye).lerp(rig.focus, ease(progress) * .045), rig);
        cover(MathUtils.lerp(current.opacity, 1, ease(progress)));
        if (progress === 1) {
          shot.current = {phase: "cut", destination: requested.slug};
          if (requestedChange) onCut();
        }
        invalidate();
        break;
      }
      case "cut":
        // Wait for the destination geometry to commit before uncovering the canvas.
        if (requestedChange) {
          if (current.destination !== requested.slug) {
            shot.current = {phase: "cut", destination: requested.slug};
            onCut();
          }
        } else {
          placeCamera(camera, rig.arrival, rig);
          shot.current = {phase: "enter", started: now, duration: shotDuration(shown) * .66};
        }
        invalidate();
        break;
      case "enter": {
        const progress = Math.min(1, (now - current.started) / current.duration);
        const eased = ease(progress);
        placeCamera(camera, scratch.copy(rig.arrival).lerp(rig.eye, eased), rig);
        cover(1 - eased);
        if (progress === 1) {
          shot.current = {phase: "idle"};
          onMotionChange(false);
        } else {
          invalidate();
        }
        break;
      }
    }
  });
  return null;
}

function ContextHandler({onLost}: {onLost: () => void}) {
  const canvas = useThree(state => state.gl.domElement);
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onLost(); };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [canvas, onLost]);
  return null;
}

class AssetBoundary extends Component<{fallback: ReactNode; children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function CustomModel({room, onSelect}: {room: Room; onSelect: () => void}) {
  const {scene} = useLoader(GLTFLoader, room.model);
  const model = useMemo(() => scene.clone(), [scene]);
  return <primitive object={model} position={room.modelPosition} rotation={room.modelRotation} scale={room.modelScale} onClick={onSelect}/>;
}

function ExhibitReveal({motion, full, sculpture}: {
  motion: boolean; full: boolean; sculpture: RefObject<Group | null>;
}) {
  const highlight = useRef<PointLight>(null);
  const started = useRef<number | null>(null);
  const invalidate = useThree(state => state.invalidate);
  const compact = useThree(state => state.size.width <= 760);
  const intensity = compact ? 38 : full ? 25 : 21;

  useFrame(() => {
    const light = highlight.current;
    if (!light) return;
    if (!motion) {
      light.position.setX(.65);
      light.intensity = intensity;
      sculpture.current?.rotation.set(0, 0, 0);
      started.current = null;
      return;
    }

    const now = performance.now();
    started.current ??= now;
    // Keep the base fixed and let the last part of the turn play after the fade.
    const progress = Math.min(1, (now - started.current) / (compact ? 1350 : 1050));
    const softened = ease(progress);
    sculpture.current?.rotation.set(0, (compact ? -.58 : -.18) * (1 - softened), 0);
    light.position.setX(MathUtils.lerp(compact ? -2.2 : -.58, .65, softened));
    light.intensity = intensity * MathUtils.lerp(.82, 1, softened);
    if (progress < 1) invalidate();
  });

  return <>
    <pointLight ref={highlight} color="#ffe5ce" intensity={intensity} position={[.65, 4.25, .25]} distance={11}/>
    {compact && <pointLight color="#cadfff" intensity={15} position={[-1.65, 3.2, -3.55]} distance={6}/>}
  </>;
}

function RoomSet({room, motion, full, onSelect}: {
  room: Room; motion: boolean; full: boolean; onSelect: () => void;
}) {
  const sculpture = useRef<Group>(null);
  const artwork = <group ref={sculpture} position={EXHIBIT_ANCHOR}>
    <RoomSculpture slug={room.slug} accent={room.color} onSelect={onSelect}/>
  </group>;

  return <>
    <GalleryStage accent={room.color}/>
    <ExhibitReveal motion={motion && room.duration > 0} full={full} sculpture={sculpture}/>
    {room.model ? <AssetBoundary key={room.model} fallback={artwork}>
      <Suspense fallback={artwork}><CustomModel room={room} onSelect={onSelect}/></Suspense>
    </AssetBoundary> : artwork}
  </>;
}

const fullDpr: [number, number] = [1, 1.55];
const lightDpr: [number, number] = [1, 1.25];

export default function GalleryScene({
  rooms, room, quality, active, motion, onRoom, onReady, onLost, onMotionChange
}: {
  rooms: Room[]; room: Room; quality: "light" | "full"; active: boolean; motion: boolean;
  onRoom: (index: number) => void; onReady: () => void; onLost: () => void;
  onMotionChange: (moving: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [selection, setSelection] = useState(room);
  const [initialCamera] = useState(() => {
    const rig = cameraRig(room);
    return {position: rig.eye, fov: rig.fov};
  });
  const shown = selection.slug === room.slug ? room : selection;
  const rendering = active && inView;
  const full = quality === "full";

  useEffect(() => {
    if (!canvas.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!rendering) return;
    if (room.model) useLoader.preload(GLTFLoader, room.model);
  }, [rendering, room.model]);

  return (
    <div className="gallery-viewport" data-rendered-room={shown.slug}>
      <Canvas
        ref={canvas}
        dpr={full ? fullDpr : lightDpr}
        frameloop={rendering ? "demand" : "never"}
        camera={initialCamera}
        gl={{antialias: full, powerPreference: full ? "high-performance" : "low-power"}}
        onCreated={({camera}) => {
          camera.lookAt(cameraRig(shown).focus);
          onReady();
        }}
      >
        <color attach="background" args={["#100d0c"]}/>
        <ambientLight intensity={.75}/>
        <directionalLight intensity={1.65} color="#fff4e8" position={[4, 7, 6]}/>
        <Director requested={room} shown={shown} motion={motion} rendering={rendering} shade={shade}
          onCut={() => setSelection(room)} onMotionChange={onMotionChange}/>
        <ContextHandler onLost={onLost}/>
        <RoomSet key={shown.slug} room={shown} motion={motion} full={full}
          onSelect={() => {
            const index = rooms.findIndex(item => item.slug === shown.slug);
            if (index >= 0) onRoom(index);
          }}/>
      </Canvas>
      <div className="scene-veil" ref={shade}/>
    </div>
  );
}
