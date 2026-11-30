"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { JSX } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

import { sceneState } from "@/components/scene/sceneState";
import { palette } from "@/lib/theme";
import type { CabinClass } from "@/lib/types";
import {
  A350_CABIN_METRICS,
  buildA350CabinGeometry,
} from "./a350CabinGeometry";

interface CabinTextures {
  carpet: THREE.CanvasTexture | null;
  exterior: THREE.CanvasTexture | null;
  signs: Record<CabinClass, THREE.CanvasTexture | null>;
}

interface RoofMaterialState {
  material: THREE.Material;
  baseOpacity: number;
  depthWrite: boolean;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createCarpetTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.fillStyle = "#0b1a2b";
  context.fillRect(0, 0, size, size);
  const random = seededRandom(350);
  for (let index = 0; index < 11000; index += 1) {
    const shade = random();
    context.fillStyle =
      shade > 0.84
        ? "rgba(76, 105, 137, 0.34)"
        : shade > 0.46
          ? "rgba(29, 52, 79, 0.48)"
          : "rgba(4, 12, 23, 0.42)";
    context.fillRect(random() * size, random() * size, 1.35, 1.35);
  }

  context.strokeStyle = "rgba(151, 169, 188, 0.045)";
  context.lineWidth = 1;
  for (let y = 0; y < size; y += 8) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(size, y);
    context.stroke();
  }

  const texture = canvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.8, 19);
  return texture;
}

function createExteriorTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const sky = context.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, "#397fbd");
  sky.addColorStop(0.48, "#83c4ec");
  sky.addColorStop(0.72, "#d9edf7");
  sky.addColorStop(1, "#7799ad");
  context.fillStyle = sky;
  context.fillRect(0, 0, size, size);

  const random = seededRandom(900);
  for (let index = 0; index < 34; index += 1) {
    const x = random() * size;
    const y = 130 + random() * 270;
    const radius = 22 + random() * 70;
    const cloud = context.createRadialGradient(x, y, 0, x, y, radius);
    cloud.addColorStop(0, "rgba(255, 255, 255, 0.78)");
    cloud.addColorStop(0.55, "rgba(246, 251, 255, 0.38)");
    cloud.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = cloud;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  context.fillStyle = "rgba(52, 79, 99, 0.24)";
  context.beginPath();
  context.moveTo(0, 382);
  context.bezierCurveTo(110, 344, 186, 402, 286, 366);
  context.bezierCurveTo(370, 335, 432, 376, 512, 348);
  context.lineTo(512, 512);
  context.lineTo(0, 512);
  context.closePath();
  context.fill();

  context.fillStyle = "rgba(239, 248, 255, 0.72)";
  context.beginPath();
  context.moveTo(0, 404);
  context.bezierCurveTo(142, 370, 226, 430, 344, 392);
  context.bezierCurveTo(420, 368, 468, 394, 512, 382);
  context.lineTo(512, 512);
  context.lineTo(0, 512);
  context.closePath();
  context.fill();

  return canvasTexture(canvas);
}

function createSignTexture(
  label: string,
  rows: string,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.fillStyle = "rgba(7, 19, 34, 0.94)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = palette.gold;
  context.lineWidth = 3;
  context.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = palette.goldBright;
  context.font = '600 45px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  context.fillText(label, canvas.width / 2, 48);
  context.fillStyle = "rgba(233, 240, 247, 0.72)";
  context.font = '500 23px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  context.fillText(rows, canvas.width / 2, 94);
  return canvasTexture(canvas);
}

function createCabinTextures(): CabinTextures {
  const signFor = (cabin: CabinClass): THREE.CanvasTexture | null => {
    const zone = A350_CABIN_METRICS.zones.find((item) => item.cabin === cabin);
    return zone
      ? createSignTexture(
          zone.label.toUpperCase(),
          `ROWS ${zone.startRow}–${zone.endRow}`,
        )
      : null;
  };

  return {
    carpet: createCarpetTexture(),
    exterior: createExteriorTexture(),
    signs: {
      first: signFor("first"),
      business: signFor("business"),
      economy: signFor("economy"),
    },
  };
}

export function A350Cabin(): JSX.Element {
  const geometry = useMemo(buildA350CabinGeometry, []);
  const textures = useMemo(createCabinTextures, []);
  const roofRef = useRef<THREE.Group>(null);
  const roofMaterials = useRef<RoofMaterialState[]>([]);

  useEffect(
    () => () => {
      for (const part of Object.values(geometry)) part.dispose();
    },
    [geometry],
  );

  useEffect(
    () => () => {
      textures.carpet?.dispose();
      textures.exterior?.dispose();
      for (const cabin of ["first", "business", "economy"] as const) {
        textures.signs[cabin]?.dispose();
      }
    },
    [textures],
  );

  useLayoutEffect(() => {
    const materials = new Set<THREE.Material>();
    roofRef.current?.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        const material = object.material;
        if (Array.isArray(material)) {
          for (const item of material) materials.add(item);
        } else {
          materials.add(material);
        }
      }
    });
    roofMaterials.current = Array.from(materials, (material) => {
      material.transparent = true;
      return {
        material,
        baseOpacity: material.opacity,
        depthWrite: material.depthWrite,
      };
    });
  }, []);

  useFrame(() => {
    const roof = roofRef.current;
    if (!roof) return;
    const opacity = THREE.MathUtils.smoothstep(sceneState.reveal, 0.02, 0.55);
    roof.visible = opacity > 0.015;
    for (const entry of roofMaterials.current) {
      entry.material.opacity = entry.baseOpacity * opacity;
      entry.material.depthWrite = entry.depthWrite && opacity > 0.995;
    }
  });

  return (
    <group>
      <mesh geometry={geometry.floor} dispose={null}>
        <meshStandardMaterial
          map={textures.carpet ?? undefined}
          color={textures.carpet ? "#ffffff" : "#0c1b2b"}
          roughness={0.96}
          metalness={0}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.aisles} dispose={null}>
        <meshStandardMaterial
          color="#173a5b"
          roughness={0.82}
          metalness={0.06}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.floorGold} dispose={null}>
        <meshStandardMaterial
          color={palette.gold}
          roughness={0.34}
          metalness={0.58}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.exitMarkings} dispose={null} renderOrder={2}>
        <meshBasicMaterial
          color="#7DE2B8"
          transparent
          opacity={0.76}
          depthWrite={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh geometry={geometry.dado} dispose={null}>
        <meshStandardMaterial
          color="#b7ab94"
          roughness={0.88}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.windowWall} dispose={null}>
        <meshStandardMaterial
          color="#ded6c4"
          roughness={0.72}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.upperWall} dispose={null}>
        <meshStandardMaterial
          color="#d8d0bf"
          roughness={0.76}
          metalness={0.03}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.wallGold} dispose={null}>
        <meshStandardMaterial
          color={palette.gold}
          roughness={0.3}
          metalness={0.62}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.windowExterior} dispose={null}>
        <meshBasicMaterial
          map={textures.exterior ?? undefined}
          color={textures.exterior ? "#ffffff" : "#9bc9ef"}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.windowFrames} dispose={null}>
        <meshStandardMaterial
          color="#d9dcd9"
          roughness={0.28}
          metalness={0.54}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh geometry={geometry.ivory} dispose={null}>
        <meshStandardMaterial
          color="#ded6c4"
          roughness={0.7}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.dark} dispose={null}>
        <meshStandardMaterial
          color="#26313d"
          roughness={0.46}
          metalness={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.gold} dispose={null}>
        <meshStandardMaterial
          color={palette.gold}
          roughness={0.3}
          metalness={0.62}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry.curtains} dispose={null}>
        <meshStandardMaterial
          color="#1d3557"
          roughness={0.86}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {A350_CABIN_METRICS.boundaries.flatMap((boundary) =>
        boundary.curtainCenters.map((center) => (
          <mesh
            key={`${boundary.rearCabin}-${center}`}
            position={[center, 2.305, boundary.z + 0.052]}
            renderOrder={3}
          >
            <planeGeometry args={[0.5, 0.125]} />
            <meshBasicMaterial
              map={textures.signs[boundary.rearCabin] ?? undefined}
              color={
                textures.signs[boundary.rearCabin]
                  ? "#ffffff"
                  : palette.goldBright
              }
              transparent
              depthWrite={false}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )),
      )}

      <group ref={roofRef} visible={false}>
        <mesh geometry={geometry.ceiling} dispose={null}>
          <meshStandardMaterial
            color="#efe9db"
            roughness={0.9}
            metalness={0.01}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.ceilingPanels} dispose={null}>
          <meshStandardMaterial
            color="#e5ddca"
            roughness={0.72}
            metalness={0.04}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.ceilingNavy} dispose={null}>
          <meshStandardMaterial
            color="#12263d"
            roughness={0.66}
            metalness={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.ceilingSeams} dispose={null}>
          <meshStandardMaterial
            color="#a99f8b"
            roughness={0.64}
            metalness={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.bins} dispose={null}>
          <meshStandardMaterial
            color="#e5ddca"
            roughness={0.56}
            metalness={0.08}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.binDoors} dispose={null}>
          <meshStandardMaterial
            color="#d7cfbd"
            roughness={0.62}
            metalness={0.06}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.psu} dispose={null}>
          <meshStandardMaterial
            color="#b7ab94"
            roughness={0.62}
            metalness={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.psuDark} dispose={null}>
          <meshStandardMaterial
            color="#26313d"
            roughness={0.48}
            metalness={0.26}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.roofGold} dispose={null}>
          <meshStandardMaterial
            color={palette.gold}
            roughness={0.3}
            metalness={0.6}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.lightStrips} dispose={null}>
          <meshBasicMaterial
            color="#e6c48f"
            toneMapped={false}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometry.psuGlows} dispose={null}>
          <meshBasicMaterial
            color="#dcefff"
            toneMapped={false}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
