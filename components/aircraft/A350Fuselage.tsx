"use client";

import { useMemo, useRef } from "react";
import type { JSX } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

import { sceneState } from "@/components/scene/sceneState";
import { A350_AIRCRAFT } from "@/lib/seatmap";
import {
  A350_BARREL_FRONT_Z,
  A350_BARREL_REAR_Z,
  buildA350Shell,
  buildA350SurfacePatch,
  sampleA350Spine,
} from "./A350Geometry";
import { A350_GLASS, A350_PAINT } from "./A350Materials";
import { getA350FuselageMap, getA350RoughnessMap } from "./A350Textures";

const DEG = Math.PI / 180;
const ROOF_ANGLE = 54 * DEG;
const WALL_ANGLE = 106 * DEG;

/** Cutaway A350 pressure shell: nose, roof, side walls, belly and tail. */
export function A350Fuselage(): JSX.Element {
  const map = useMemo(() => getA350FuselageMap(), []);
  const roughnessMap = useMemo(() => getA350RoughnessMap(), []);

  const nose = useMemo(
    () =>
      buildA350Shell(
        sampleA350Spine(A350_AIRCRAFT.noseZ, A350_BARREL_FRONT_Z, 32),
        -Math.PI,
        Math.PI,
        64,
        { capStart: true },
      ),
    [],
  );
  const barrel = useMemo(
    () => sampleA350Spine(A350_BARREL_FRONT_Z, A350_BARREL_REAR_Z, 76),
    [],
  );
  const roof = useMemo(
    () => buildA350Shell(barrel, -ROOF_ANGLE, ROOF_ANGLE, 24),
    [barrel],
  );
  const starboardWall = useMemo(
    () => buildA350Shell(barrel, ROOF_ANGLE, WALL_ANGLE, 16),
    [barrel],
  );
  const portWall = useMemo(
    () => buildA350Shell(barrel, -WALL_ANGLE, -ROOF_ANGLE, 16),
    [barrel],
  );
  const belly = useMemo(
    () => buildA350Shell(barrel, WALL_ANGLE, 360 * DEG - WALL_ANGLE, 40),
    [barrel],
  );
  const tail = useMemo(
    () =>
      buildA350Shell(
        sampleA350Spine(A350_BARREL_REAR_Z, A350_AIRCRAFT.tailZ, 36),
        -Math.PI,
        Math.PI,
        64,
        { capEnd: true },
      ),
    [],
  );

  const cockpitPanes = useMemo(
    () => [
      /* Centre windshield panes */
      buildA350SurfacePatch(-30.45, -29.42, 2 * DEG, 26 * DEG),
      buildA350SurfacePatch(-30.45, -29.42, -26 * DEG, -2 * DEG),
      /* Forward and aft side windows */
      buildA350SurfacePatch(-30.45, -29.42, 28 * DEG, 44 * DEG),
      buildA350SurfacePatch(-29.38, -28.35, 47 * DEG, 64 * DEG),
      buildA350SurfacePatch(-30.45, -29.42, -44 * DEG, -28 * DEG),
      buildA350SurfacePatch(-29.38, -28.35, -64 * DEG, -47 * DEG),
    ],
    [],
  );

  const bodyMaterial = useMemo(
    () => new THREE.MeshPhysicalMaterial({ ...A350_PAINT, map, roughnessMap }),
    [map, roughnessMap],
  );
  const wallMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        ...A350_PAINT,
        map,
        roughnessMap,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    [map, roughnessMap],
  );
  const roofMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        ...A350_PAINT,
        map,
        roughnessMap,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [map, roughnessMap],
  );
  const glassMaterial = useMemo(() => new THREE.MeshPhysicalMaterial(A350_GLASS), []);

  const roofMesh = useRef<THREE.Mesh>(null);
  const roofOpacity = useRef(0);
  const wallOpacity = useRef(0.34);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const reveal = THREE.MathUtils.clamp(sceneState.reveal, 0, 1);

    const roofTarget = THREE.MathUtils.smoothstep(reveal, 0.2, 0.88);
    roofOpacity.current = THREE.MathUtils.damp(roofOpacity.current, roofTarget, 9, dt);
    let roofValue = THREE.MathUtils.clamp(roofOpacity.current, 0, 1);
    if (Math.abs(roofValue - roofTarget) < 0.001) roofValue = roofTarget;
    const roofTransparent = roofValue < 0.995;
    roofMaterial.opacity = roofValue;
    if (roofMaterial.transparent !== roofTransparent) {
      roofMaterial.transparent = roofTransparent;
      roofMaterial.depthWrite = !roofTransparent;
      roofMaterial.needsUpdate = true;
    }
    if (roofMesh.current) roofMesh.current.visible = roofValue > 0.012;

    const wallTarget = 0.34 + 0.66 * THREE.MathUtils.smoothstep(reveal, 0.04, 0.62);
    wallOpacity.current = THREE.MathUtils.damp(wallOpacity.current, wallTarget, 9, dt);
    let wallValue = THREE.MathUtils.clamp(wallOpacity.current, 0, 1);
    if (Math.abs(wallValue - wallTarget) < 0.001) wallValue = wallTarget;
    const wallTransparent = wallValue < 0.995;
    wallMaterial.opacity = wallValue;
    if (wallMaterial.transparent !== wallTransparent) {
      wallMaterial.transparent = wallTransparent;
      wallMaterial.depthWrite = !wallTransparent;
      wallMaterial.needsUpdate = true;
    }
  });

  return (
    <group name="a350-fuselage">
      <mesh geometry={nose} material={bodyMaterial} name="fuselage-nose" />
      <mesh geometry={tail} material={bodyMaterial} name="fuselage-tail" />
      <mesh geometry={belly} material={bodyMaterial} name="fuselage-belly" />
      <mesh
        ref={roofMesh}
        geometry={roof}
        material={roofMaterial}
        visible={false}
        name="fuselage-roof"
      />
      <mesh
        geometry={starboardWall}
        material={wallMaterial}
        name="fuselage-wall-starboard"
      />
      <mesh geometry={portWall} material={wallMaterial} name="fuselage-wall-port" />

      {cockpitPanes.map((geometry, index) => (
        <mesh
          key={`cockpit-pane-${index}`}
          geometry={geometry}
          material={glassMaterial}
          name={`cockpit-window-${index}`}
        />
      ))}
    </group>
  );
}
