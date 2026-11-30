"use client";

import { useMemo } from "react";
import type { JSX } from "react";
import * as THREE from "three";

import { A350_CHROME, A350_HUB, A350_TIRE } from "./A350Materials";
import { LIVERY } from "./materials";

interface WheelProps {
  position: [number, number, number];
  radius: number;
  width: number;
  tire: THREE.Material;
  hub: THREE.Material;
}

function Wheel({ position, radius, width, tire, hub }: WheelProps): JSX.Element {
  return (
    <group position={position}>
      <mesh rotation={[0, 0, Math.PI / 2]} material={tire}>
        <cylinderGeometry args={[radius, radius, width, 24]} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} material={hub}>
        <cylinderGeometry args={[radius * 0.56, radius * 0.56, width * 1.06, 20]} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} material={hub}>
        <cylinderGeometry args={[radius * 0.22, radius * 0.22, width * 1.12, 12]} />
      </mesh>
    </group>
  );
}

export function A350Gear(): JSX.Element {
  const tireMaterial = useMemo(() => new THREE.MeshStandardMaterial(A350_TIRE), []);
  const hubMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_HUB), []);
  const strutMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_CHROME), []);
  const doorMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: LIVERY.ivoryWarm,
        roughness: 0.48,
        metalness: 0.05,
        clearcoat: 0.66,
        clearcoatRoughness: 0.16,
      }),
    [],
  );
  const wellMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#252C32",
        roughness: 0.82,
        metalness: 0.28,
      }),
    [],
  );

  const mainGear = (side: 1 | -1) => {
    const x = 3.35 * side;
    const z = 2.55;
    return (
      <group key={`main-gear-${side}`} name={side > 0 ? "main-gear-starboard" : "main-gear-port"}>
        <mesh position={[x, -0.52, z]} material={strutMaterial}>
          <cylinderGeometry args={[0.19, 0.16, 0.48, 16]} />
        </mesh>
        <mesh position={[x, -1.72, z]} material={strutMaterial}>
          <cylinderGeometry args={[0.125, 0.1, 2.32, 16]} />
        </mesh>
        <mesh
          position={[x - 0.18 * side, -1.72, z + 0.12]}
          rotation={[0, 0, 0.26 * side]}
          material={strutMaterial}
        >
          <cylinderGeometry args={[0.04, 0.04, 0.86, 10]} />
        </mesh>
        <mesh position={[x, -2.91, z]} material={strutMaterial}>
          <boxGeometry args={[0.24, 0.2, 1.85]} />
        </mesh>

        {[-0.6, 0.6].map((offset) => (
          <mesh
            key={`main-axle-${offset}`}
            position={[x, -3.1, z + offset]}
            rotation={[0, 0, Math.PI / 2]}
            material={strutMaterial}
          >
            <cylinderGeometry args={[0.075, 0.075, 1.02, 12]} />
          </mesh>
        ))}

        {[-0.38, 0.38].map((wheelX) =>
          [-0.6, 0.6].map((wheelZ) => (
            <Wheel
              key={`main-wheel-${wheelX}-${wheelZ}`}
              position={[x + wheelX, -3.1, z + wheelZ]}
              radius={0.6}
              width={0.34}
              tire={tireMaterial}
              hub={hubMaterial}
            />
          )),
        )}

        <mesh position={[x, -0.69, z]} material={wellMaterial}>
          <boxGeometry args={[1.1, 0.05, 2.35]} />
        </mesh>
        <mesh
          position={[x + 0.72 * side, -1.55, z - 0.05]}
          rotation={[0, 0, -0.12 * side]}
          material={doorMaterial}
        >
          <boxGeometry args={[0.05, 1.72, 2.25]} />
        </mesh>
      </group>
    );
  };

  return (
    <group name="a350-landing-gear">
      {mainGear(1)}
      {mainGear(-1)}

      <group name="nose-gear">
        <mesh position={[0, -0.72, -25.0]} material={strutMaterial}>
          <cylinderGeometry args={[0.18, 0.14, 0.46, 16]} />
        </mesh>
        <mesh position={[0, -1.96, -25.0]} material={strutMaterial}>
          <cylinderGeometry args={[0.095, 0.075, 2.48, 14]} />
        </mesh>
        <mesh
          position={[0.12, -1.9, -24.88]}
          rotation={[0.24, 0, 0.08]}
          material={strutMaterial}
        >
          <cylinderGeometry args={[0.032, 0.032, 0.76, 9]} />
        </mesh>
        <mesh
          position={[0, -3.22, -25.0]}
          rotation={[0, 0, Math.PI / 2]}
          material={strutMaterial}
        >
          <cylinderGeometry args={[0.055, 0.055, 0.58, 10]} />
        </mesh>
        <Wheel
          position={[-0.22, -3.22, -25.0]}
          radius={0.48}
          width={0.22}
          tire={tireMaterial}
          hub={hubMaterial}
        />
        <Wheel
          position={[0.22, -3.22, -25.0]}
          radius={0.48}
          width={0.22}
          tire={tireMaterial}
          hub={hubMaterial}
        />
        <mesh position={[0, -0.83, -25.0]} material={wellMaterial}>
          <boxGeometry args={[0.7, 0.05, 1.8]} />
        </mesh>
        <mesh position={[-0.34, -1.24, -24.85]} rotation={[0.04, 0, -0.1]} material={doorMaterial}>
          <boxGeometry args={[0.045, 1.55, 1.7]} />
        </mesh>
        <mesh position={[0.34, -1.24, -24.85]} rotation={[0.04, 0, 0.1]} material={doorMaterial}>
          <boxGeometry args={[0.045, 1.55, 1.7]} />
        </mesh>
      </group>
    </group>
  );
}
