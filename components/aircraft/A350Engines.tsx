"use client";

import { useMemo } from "react";
import type { JSX } from "react";
import * as THREE from "three";

import { remapShellV } from "./geometry";
import { buildA350Shell, type A350Station } from "./A350Geometry";
import {
  A350_CHROME,
  A350_DARK_METAL,
  A350_FAN,
  A350_GOLD,
  A350_NAVY,
  A350_SKIN,
} from "./A350Materials";
import { getA350NacelleMap, getA350RoughnessMap } from "./A350Textures";

const ENGINE_X = 7.15;
const ENGINE_Y = -1.72;

const NACELLE_PROFILE = [
  { z: -9.36, r: 1.3 },
  { z: -9.22, r: 1.43 },
  { z: -8.88, r: 1.55 },
  { z: -8.35, r: 1.61 },
  { z: -7.55, r: 1.63 },
  { z: -6.55, r: 1.58 },
  { z: -5.5, r: 1.49 },
  { z: -4.5, r: 1.35 },
  { z: -3.75, r: 1.22 },
  { z: -3.2, r: 1.1 },
];

const NACELLE_INLET_Z = NACELLE_PROFILE[0].z;
const NACELLE_EXHAUST_Z = NACELLE_PROFILE[NACELLE_PROFILE.length - 1].z;

function profileStations(): A350Station[] {
  return NACELLE_PROFILE.map((point, index) => {
    const previous = NACELLE_PROFILE[Math.max(0, index - 1)];
    const next = NACELLE_PROFILE[Math.min(NACELLE_PROFILE.length - 1, index + 1)];
    const dz = next.z - previous.z || 1;
    return {
      z: point.z,
      r: point.r,
      y: 0,
      dr: (next.r - previous.r) / dz,
      dy: 0,
    };
  });
}

function buildPylonGeometry(): THREE.BufferGeometry {
  const outline: [number, number][] = [
    [-8.15, 1.22],
    [-6.9, 1.48],
    [-4.8, 2.12],
    [-3.25, 2.25],
    [-3.65, 1.12],
  ];
  const shape = new THREE.Shape();
  outline.forEach(([z, y], index) => {
    if (index === 0) shape.moveTo(-z, y);
    else shape.lineTo(-z, y);
  });
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
    steps: 1,
  });
  geometry.rotateY(Math.PI / 2);
  geometry.translate(-0.17, 0, 0);
  geometry.computeVertexNormals();
  return geometry;
}

function buildFanGeometry(): THREE.BufferGeometry {
  const bladeCount = 22;
  const spanSteps = 5;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let blade = 0; blade < bladeCount; blade += 1) {
    const baseAngle = (blade / bladeCount) * Math.PI * 2;
    const start = positions.length / 3;
    for (let step = 0; step < spanSteps; step += 1) {
      const t = step / (spanSteps - 1);
      const radius = 0.22 + 1.02 * t;
      const sweep = 0.46 * t;
      const width = 0.13 + 0.09 * t;
      for (let edge = 0; edge < 2; edge += 1) {
        const angle = baseAngle + sweep + edge * width;
        positions.push(
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          -0.04 * t + edge * 0.016,
        );
      }
    }
    for (let step = 0; step < spanSteps - 1; step += 1) {
      const a = start + step * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function A350Engines(): JSX.Element {
  const nacelle = useMemo(() => {
    const geometry = buildA350Shell(profileStations(), -Math.PI, Math.PI, 48, {
      capEnd: true,
    });
    remapShellV(geometry, NACELLE_INLET_Z, NACELLE_EXHAUST_Z);
    return geometry;
  }, []);
  const pylon = useMemo(() => buildPylonGeometry(), []);
  const fan = useMemo(() => buildFanGeometry(), []);
  const roughnessMap = useMemo(() => getA350RoughnessMap(), []);
  const nacelleMap = useMemo(() => getA350NacelleMap(), []);

  const nacelleMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        ...A350_SKIN,
        color: "#ffffff",
        roughness: 1,
        metalness: 0.06,
        map: nacelleMap,
        roughnessMap,
      }),
    [nacelleMap, roughnessMap],
  );
  const pylonMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        ...A350_SKIN,
        color: "#B4BEC7",
        roughness: 0.48,
        metalness: 0.1,
      }),
    [],
  );
  const lipMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_CHROME), []);
  const navyMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_NAVY), []);
  const goldMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_GOLD), []);
  const darkMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial(A350_DARK_METAL),
    [],
  );
  const fanFaceMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#070C11",
        roughness: 0.86,
        metalness: 0.2,
        envMapIntensity: 0.5,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const fanMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_FAN), []);

  const engine = (side: 1 | -1) => (
    <group
      key={side}
      position={[ENGINE_X * side, ENGINE_Y, 0]}
      name={side > 0 ? "engine-starboard" : "engine-port"}
    >
      <mesh geometry={nacelle} material={nacelleMaterial} name="nacelle" />
      <mesh material={lipMaterial} position={[0, 0, -9.34]} name="nacelle-inlet-lip">
        <torusGeometry args={[1.42, 0.105, 8, 48]} />
      </mesh>
      <mesh material={navyMaterial} position={[0, 0, -8.91]} name="nacelle-navy-collar">
        <torusGeometry args={[1.55, 0.038, 6, 48]} />
      </mesh>
      <mesh material={goldMaterial} position={[0, 0, -8.79]} name="nacelle-gold-ring">
        <torusGeometry args={[1.61, 0.016, 5, 48]} />
      </mesh>

      <mesh
        position={[0, 0, -8.91]}
        rotation={[Math.PI / 2, 0, 0]}
        material={darkMaterial}
        name="inlet-duct"
      >
        <cylinderGeometry args={[1.25, 1.4, 0.78, 48, 1, true]} />
      </mesh>
      <mesh
        position={[0, 0, -8.52]}
        rotation={[0, Math.PI, 0]}
        material={fanFaceMaterial}
        name="fan-face"
      >
        <circleGeometry args={[1.25, 48]} />
      </mesh>
      <mesh geometry={fan} material={fanMaterial} position={[0, 0, -8.59]} name="fan-blades" />
      <mesh
        position={[0, 0, -8.82]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={lipMaterial}
        name="spinner"
      >
        <coneGeometry args={[0.24, 0.52, 24]} />
      </mesh>

      <mesh
        position={[0, 0, -2.88]}
        rotation={[Math.PI / 2, 0, 0]}
        material={darkMaterial}
        name="exhaust-cone"
      >
        <coneGeometry args={[0.72, 0.92, 28]} />
      </mesh>
      <mesh
        position={[0, 0, -3.16]}
        rotation={[0, Math.PI, 0]}
        material={fanFaceMaterial}
        name="exhaust-face"
      >
        <circleGeometry args={[0.86, 36]} />
      </mesh>
      <mesh position={[0, 0, -3.19]} material={lipMaterial} name="exhaust-ring">
        <torusGeometry args={[0.9, 0.045, 7, 36]} />
      </mesh>

      <mesh geometry={pylon} material={pylonMaterial} name="engine-pylon" />
    </group>
  );

  return (
    <group name="a350-engines">
      {engine(1)}
      {engine(-1)}
    </group>
  );
}
