"use client";

import { useMemo } from "react";
import type { JSX } from "react";
import * as THREE from "three";

import { buildLoftGeometry, mirrorGeometryX, type LoftStation } from "./geometry";
import { buildA350DorsalGeometry } from "./A350Geometry";
import { A350_DARK_METAL, A350_NAVY, A350_SKIN } from "./A350Materials";
import {
  getA350FinMap,
  getA350RoughnessMap,
  getA350StabilizerDetailMap,
  getA350StabilizerMap,
} from "./A350Textures";

const FIN: LoftStation[] = [
  { x: 0, y: 1.35, leZ: 22.8, chord: 8.5, thickness: 0.11 },
  { x: 0, y: 2.35, leZ: 23.35, chord: 8.1, thickness: 0.108 },
  { x: 0, y: 4.0, leZ: 24.25, chord: 7.1, thickness: 0.104 },
  { x: 0, y: 6.1, leZ: 25.55, chord: 5.8, thickness: 0.1 },
  { x: 0, y: 8.1, leZ: 26.95, chord: 4.4, thickness: 0.094 },
  { x: 0, y: 9.75, leZ: 28.15, chord: 3.15, thickness: 0.088 },
  { x: 0, y: 10.9, leZ: 29.15, chord: 2.15, thickness: 0.08 },
  { x: 0, y: 11.7, leZ: 29.85, chord: 1.05, thickness: 0.068 },
];

const STABILISER: LoftStation[] = [
  { x: 0.65, y: 1.78, leZ: 24.7, chord: 5.3, thickness: 0.105, camber: 0.01 },
  { x: 2.2, y: 1.91, leZ: 25.65, chord: 4.65, thickness: 0.1, camber: 0.009 },
  { x: 4.6, y: 2.12, leZ: 26.85, chord: 3.65, thickness: 0.094, camber: 0.008 },
  { x: 7.2, y: 2.32, leZ: 28.0, chord: 2.6, thickness: 0.086, camber: 0.006 },
  { x: 9.5, y: 2.48, leZ: 28.95, chord: 1.75, thickness: 0.078, camber: 0.004 },
  { x: 11.35, y: 2.58, leZ: 29.55, chord: 1.0, thickness: 0.07, camber: 0.002 },
];

export function A350Tail(): JSX.Element {
  const finMap = useMemo(() => getA350FinMap(), []);
  const roughnessMap = useMemo(() => getA350RoughnessMap(), []);
  const stabiliserMap = useMemo(() => getA350StabilizerMap(), []);
  const stabiliserDetail = useMemo(() => getA350StabilizerDetailMap(), []);
  const fin = useMemo(() => {
    const v = FIN.map((station) => (station.y - FIN[0].y) / (FIN[FIN.length - 1].y - FIN[0].y));
    return buildLoftGeometry(FIN, { capEnd: true, samples: 14, v });
  }, []);
  const starboardStabiliser = useMemo(
    () => buildLoftGeometry(STABILISER, { capEnd: true, samples: 12 }),
    [],
  );
  const portStabiliser = useMemo(
    () => mirrorGeometryX(starboardStabiliser),
    [starboardStabiliser],
  );
  const dorsal = useMemo(() => buildA350DorsalGeometry(), []);

  const finMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        ...A350_SKIN,
        color: "#ffffff",
        map: finMap,
        roughnessMap,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1,
      }),
    [finMap, roughnessMap],
  );
  const stabiliserMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        ...A350_SKIN,
        color: "#ffffff",
        roughness: 1,
        metalness: 1,
        map: stabiliserMap,
        roughnessMap: stabiliserDetail,
        metalnessMap: stabiliserDetail,
      }),
    [stabiliserMap, stabiliserDetail],
  );
  const dorsalMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_NAVY), []);
  const apuMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_DARK_METAL), []);
  const tailLight = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#fff4dc",
        emissive: new THREE.Color("#fff0c7"),
        emissiveIntensity: 1.3,
        roughness: 0.35,
      }),
    [],
  );

  return (
    <group name="a350-tail">
      <mesh geometry={fin} material={finMaterial} name="vertical-fin" />
      <mesh geometry={dorsal} material={dorsalMaterial} name="dorsal-fillet" />
      <mesh
        geometry={starboardStabiliser}
        material={stabiliserMaterial}
        name="stabiliser-starboard"
      />
      <mesh geometry={portStabiliser} material={stabiliserMaterial} name="stabiliser-port" />
      <mesh
        position={[0, 2.47, 33.24]}
        rotation={[Math.PI / 2, 0, 0]}
        material={apuMaterial}
        name="apu-exhaust"
      >
        <cylinderGeometry args={[0.12, 0.1, 0.26, 16]} />
      </mesh>
      <mesh position={[0, 11.66, 30.35]} material={tailLight} name="tail-nav-light">
        <sphereGeometry args={[0.055, 8, 6]} />
      </mesh>
    </group>
  );
}
