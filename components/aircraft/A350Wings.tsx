"use client";

import { useMemo } from "react";
import type { JSX } from "react";
import * as THREE from "three";

import { A350_AIRCRAFT } from "@/lib/seatmap";
import { buildLoftGeometry, mirrorGeometryX, type LoftStation } from "./geometry";
import {
  buildA350Shell,
  buildA350WingBodyFairing,
  type A350Station,
} from "./A350Geometry";
import { A350_FAIRING, A350_SKIN } from "./A350Materials";
import { getA350WingDetailMap, getA350WingMap } from "./A350Textures";

const DEG = Math.PI / 180;
const ROOT_X = 1.25;
const ROOT_Y = -0.35;
const DIHEDRAL = 5.5 * DEG;
const MAIN_TIP_X = 30.65;
const SPAN_HALF = A350_AIRCRAFT.wingSpan / 2;

interface PlanformPoint {
  x: number;
  le: number;
  chord: number;
  thickness: number;
}

const PLANFORM: PlanformPoint[] = [
  { x: 1.25, le: -7.3, chord: 12.0, thickness: 0.14 },
  { x: 3.2, le: -6.5, chord: 11.4, thickness: 0.132 },
  { x: 6.2, le: -5.05, chord: 10.0, thickness: 0.118 },
  { x: 10.0, le: -2.75, chord: 8.0, thickness: 0.104 },
  { x: 14.5, le: 0.05, chord: 5.85, thickness: 0.092 },
  { x: 19.0, le: 3.2, chord: 3.95, thickness: 0.083 },
  { x: 24.0, le: 6.0, chord: 2.6, thickness: 0.076 },
  { x: 28.0, le: 8.2, chord: 1.66, thickness: 0.071 },
  { x: MAIN_TIP_X, le: 9.65, chord: 1.0, thickness: 0.066 },
];

function planformAt(x: number): PlanformPoint {
  const clamped = Math.min(Math.max(x, PLANFORM[0].x), PLANFORM[PLANFORM.length - 1].x);
  for (let i = 0; i < PLANFORM.length - 1; i += 1) {
    const a = PLANFORM[i];
    const b = PLANFORM[i + 1];
    if (clamped <= b.x) {
      const t = (clamped - a.x) / (b.x - a.x);
      return {
        x: clamped,
        le: a.le + (b.le - a.le) * t,
        chord: a.chord + (b.chord - a.chord) * t,
        thickness: a.thickness + (b.thickness - a.thickness) * t,
      };
    }
  }
  return { ...PLANFORM[PLANFORM.length - 1] };
}

function wingY(x: number): number {
  return ROOT_Y + (x - ROOT_X) * Math.tan(DIHEDRAL);
}

function buildWingStations(): LoftStation[] {
  const main = Array.from({ length: 17 }, (_, index): LoftStation => {
    const x = ROOT_X + ((MAIN_TIP_X - ROOT_X) * index) / 16;
    const plan = planformAt(x);
    return {
      x,
      y: wingY(x),
      leZ: plan.le,
      chord: plan.chord,
      thickness: plan.thickness,
      camber: 0.012 - 0.006 * (index / 16),
    };
  });

  const winglet: LoftStation[] = [
    { x: 30.86, y: wingY(MAIN_TIP_X) + 0.08, leZ: 9.72, chord: 0.96, thickness: 0.064, camber: 0.006 },
    { x: 31.12, y: 3.32, leZ: 9.84, chord: 0.9, thickness: 0.062, camber: 0.005 },
    { x: 31.46, y: 4.02, leZ: 9.98, chord: 0.79, thickness: 0.06, camber: 0.004 },
    { x: 31.82, y: 4.72, leZ: 10.13, chord: 0.65, thickness: 0.058, camber: 0.003 },
    { x: 32.15, y: 5.38, leZ: 10.29, chord: 0.48, thickness: 0.056, camber: 0.002 },
    { x: 32.34, y: 5.9, leZ: 10.46, chord: 0.31, thickness: 0.054, camber: 0.001 },
    { x: SPAN_HALF - 0.005, y: 6.15, leZ: 10.58, chord: 0.18, thickness: 0.05, camber: 0 },
  ];
  return [...main, ...winglet];
}

function buildFlapTrackGeometry(): THREE.BufferGeometry {
  /* Deep canoe fairing: fuller mid-section and longer tapered tail. */
  const points = [
    { z: -1.0, r: 0.015, y: 0 },
    { z: -0.84, r: 0.07, y: 0 },
    { z: -0.48, r: 0.14, y: 0 },
    { z: -0.06, r: 0.19, y: 0 },
    { z: 0.34, r: 0.17, y: 0 },
    { z: 0.66, r: 0.115, y: 0 },
    { z: 0.86, r: 0.055, y: 0 },
    { z: 0.98, r: 0.015, y: 0 },
  ];
  const stations: A350Station[] = points.map((point, index) => {
    const previous = points[Math.max(0, index - 1)];
    const next = points[Math.min(points.length - 1, index + 1)];
    const dz = next.z - previous.z || 1;
    return {
      ...point,
      dr: (next.r - previous.r) / dz,
      dy: (next.y - previous.y) / dz,
    };
  });
  return buildA350Shell(stations, -Math.PI, Math.PI, 14, { capStart: true, capEnd: true });
}

export function A350Wings(): JSX.Element {
  const starboard = useMemo(
    () => buildLoftGeometry(buildWingStations(), { capEnd: true, samples: 14 }),
    [],
  );
  const port = useMemo(() => mirrorGeometryX(starboard), [starboard]);
  const fairing = useMemo(() => buildA350WingBodyFairing(), []);
  const flapTrack = useMemo(() => buildFlapTrackGeometry(), []);
  const wingMap = useMemo(() => getA350WingMap(), []);
  const wingDetail = useMemo(() => getA350WingDetailMap(), []);

  const wingMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        ...A350_SKIN,
        color: "#ffffff",
        roughness: 1,
        metalness: 1,
        map: wingMap,
        roughnessMap: wingDetail,
        metalnessMap: wingDetail,
      }),
    [wingMap, wingDetail],
  );
  const fairingMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_FAIRING), []);
  const redLight = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#5a1517",
        emissive: new THREE.Color("#ff3535"),
        emissiveIntensity: 1.5,
        roughness: 0.32,
      }),
    [],
  );
  const greenLight = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#0d3324",
        emissive: new THREE.Color("#36ff9c"),
        emissiveIntensity: 1.5,
        roughness: 0.32,
      }),
    [],
  );

  const flapTracks = useMemo(
    () =>
      [4.2, 7.4, 11.2, 15.3, 19.4].map((x) => {
        const plan = planformAt(x);
        return { x, y: wingY(x) - 0.22, z: plan.le + plan.chord - 0.24 };
      }),
    [],
  );

  return (
    <group name="a350-wings">
      <mesh geometry={starboard} material={wingMaterial} name="wing-starboard" />
      <mesh geometry={port} material={wingMaterial} name="wing-port" />
      <mesh geometry={fairing} material={fairingMaterial} name="wing-body-fairing" />

      {flapTracks.map((track) => (
        <group key={`flap-track-${track.x}`}>
          <mesh
            geometry={flapTrack}
            material={fairingMaterial}
            position={[track.x, track.y, track.z]}
            scale={[0.62, 1.15, 0.86]}
            name="flap-track-starboard"
          />
          <mesh
            geometry={flapTrack}
            material={fairingMaterial}
            position={[-track.x, track.y, track.z]}
            scale={[0.62, 1.15, 0.86]}
            name="flap-track-port"
          />
        </group>
      ))}

      <mesh position={[-32.3, 5.89, 10.56]} material={redLight} name="nav-light-port">
        <sphereGeometry args={[0.065, 8, 6]} />
      </mesh>
      <mesh position={[32.3, 5.89, 10.56]} material={greenLight} name="nav-light-starboard">
        <sphereGeometry args={[0.065, 8, 6]} />
      </mesh>
      <mesh position={[0, -1.67, 7.4]} material={redLight} name="beacon-belly">
        <sphereGeometry args={[0.055, 8, 6]} />
      </mesh>
    </group>
  );
}
