"use client";

import { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Room } from "@/lib/content";

export function preloadModel(url: string) {
  useLoader.preload(GLTFLoader, url);
}

export default function CustomModel({room, onSelect}: {room: Room; onSelect: () => void}) {
  const {scene} = useLoader(GLTFLoader, room.model);
  const model = useMemo(() => scene.clone(), [scene]);
  return <primitive object={model} position={room.modelPosition} rotation={room.modelRotation} scale={room.modelScale} onClick={onSelect}/>;
}
