"use client";

import { useEffect, useMemo, useRef } from "react";
import type { JSX } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

import { seatMapForAircraft } from "@/lib/seatmap";
import type { AircraftType } from "@/lib/types";
import { sceneState } from "@/components/scene/sceneState";

function mulberry(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createBeamTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const width = 128;
  const height = 128;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    const edgeIn = Math.min(1, v / 0.22);
    const edgeOut = Math.min(1, (1 - v) / 0.22);
    const vertical = Math.min(edgeIn, edgeOut);
    const softEdge = vertical * vertical * (3 - 2 * vertical);

    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1);
      const fade = Math.pow(1 - u, 1.55);
      const streaks = 0.88 + 0.12 * Math.sin(v * Math.PI * 7 + u * 5.2);
      const alpha = Math.max(0, Math.min(1, fade * softEdge * streaks));
      const index = (y * width + x) * 4;
      image.data[index] = 255;
      image.data[index + 1] = 244;
      image.data[index + 2] = 224;
      image.data[index + 3] = Math.round(alpha * 255);
    }
  }
  context.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createMoteTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const glow = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  glow.addColorStop(0, "rgba(255, 248, 230, 1)");
  glow.addColorStop(0.28, "rgba(255, 233, 190, 0.62)");
  glow.addColorStop(1, "rgba(255, 233, 190, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface BeamSet {
  geometry: THREE.BufferGeometry;
  motes: Float32Array;
}

function buildBeams(aircraft: AircraftType, side: -1 | 1): BeamSet {
  const map = seatMapForAircraft(aircraft);
  const dims = map.dimensions;
  const radius = dims.cabinRadius;
  const zs = Array.from(
    new Set(map.seats.map((seat) => Math.round(seat.z * 1000) / 1000)),
  ).sort((a, b) => a - b);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const motes: number[] = [];
  const random = mulberry(aircraft === "Airbus A350-900" ? 350 : 737);
  const strong = side === -1;

  const startX = side * (radius - 0.08) * 0.95;
  const startY = 1.25;
  const endX = -side * radius * 0.46;
  const endY = 0.06;
  const startHalf = strong ? 0.15 : 0.1;
  const endHalf = strong ? 0.62 : 0.4;
  const zTravel = strong ? 1.18 : 0.85;

  zs.forEach((z, rowIndex) => {
    // Alternate the angle slightly so the shafts read as a fan, not stripes.
    const jitter = ((rowIndex % 5) - 2) * 0.06;
    const endZ = z + zTravel + jitter;
    const base = positions.length / 3;

    positions.push(
      startX, startY, z - startHalf,
      startX, startY, z + startHalf,
      endX, endY, endZ + endHalf,
      endX, endY, endZ - endHalf,
    );
    uvs.push(0, 0, 0, 1, 1, 1, 1, 0);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);

    if (strong) {
      for (let index = 0; index < 3; index += 1) {
        const t = 0.12 + random() * 0.72;
        const half = startHalf + (endHalf - startHalf) * t;
        motes.push(
          startX + (endX - startX) * t + (random() - 0.5) * 0.18,
          startY + (endY - startY) * t + (random() - 0.5) * 0.22,
          z + (endZ - z) * t + (random() - 0.5) * half * 1.5,
        );
      }
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return { geometry, motes: new Float32Array(motes) };
}

/**
 * Volumetric sunlight through the cabin windows. Additive gradient sheets are
 * deliberately subtle; they only appear once the camera is inside, and drift
 * slowly so the cabin feels alive without becoming a disco.
 */
export function CabinSunbeams({ aircraft }: { aircraft: AircraftType }): JSX.Element {
  const beamTexture = useMemo(() => createBeamTexture(), []);
  const moteTexture = useMemo(() => createMoteTexture(), []);

  const port = useMemo(() => buildBeams(aircraft, -1), [aircraft]);
  const starboard = useMemo(() => buildBeams(aircraft, 1), [aircraft]);

  const portMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const starboardMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const moteMaterial = useRef<THREE.PointsMaterial>(null);
  const dustRef = useRef<THREE.Points>(null);

  const moteGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(port.motes, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }, [port]);

  const map = seatMapForAircraft(aircraft);
  const moteSize = map.dimensions.cabinRadius * 0.016;

  useEffect(
    () => () => {
      beamTexture?.dispose();
      moteTexture?.dispose();
      port.geometry.dispose();
      starboard.geometry.dispose();
      moteGeometry.dispose();
    },
    [beamTexture, moteTexture, port, starboard, moteGeometry],
  );

  useFrame((state) => {
    const inside = THREE.MathUtils.smoothstep(sceneState.inside, 0.18, 0.95);
    const time = state.clock.elapsedTime;
    const shimmer =
      0.9 + Math.sin(time * 0.32) * 0.055 + Math.sin(time * 0.83 + 1.4) * 0.025;

    if (portMaterial.current) portMaterial.current.opacity = inside * 0.3 * shimmer;
    if (starboardMaterial.current) starboardMaterial.current.opacity = inside * 0.085 * shimmer;
    if (moteMaterial.current) moteMaterial.current.opacity = inside * 0.72 * shimmer;

    if (dustRef.current) {
      dustRef.current.position.y = Math.sin(time * 0.22) * 0.018;
      dustRef.current.rotation.z = Math.sin(time * 0.11) * 0.003;
    }
  });

  return (
    <group>
      <mesh geometry={port.geometry} renderOrder={6} frustumCulled={false}>
        <meshBasicMaterial
          ref={portMaterial}
          map={beamTexture ?? undefined}
          color="#ffe3b4"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh geometry={starboard.geometry} renderOrder={5} frustumCulled={false}>
        <meshBasicMaterial
          ref={starboardMaterial}
          map={beamTexture ?? undefined}
          color="#dcecff"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <points ref={dustRef} geometry={moteGeometry} renderOrder={7} frustumCulled={false}>
        <pointsMaterial
          ref={moteMaterial}
          map={moteTexture ?? undefined}
          color="#ffe8c4"
          size={moteSize}
          sizeAttenuation
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </group>
  );
}
