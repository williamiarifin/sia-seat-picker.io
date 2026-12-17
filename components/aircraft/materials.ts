"use client";

import * as THREE from "three";

/** Shared palette for the exterior. Tuned for the ACES studio rig. */
export const LIVERY = {
  ivory: "#E6E1D6",
  ivoryWarm: "#EEE9DE",
  belly: "#B4C0C9",
  navy: "#0A1B33",
  navyLight: "#16304F",
  gold: "#D4AA52",
  goldBright: "#F2D493",
  glass: "#0B151E",
  chrome: "#D3DBE1",
  darkMetal: "#1A2127",
  tire: "#121316",
  hub: "#A2ABB2",
  fairing: "#BFC7CB",
} as const;

/**
 * Painted fuselage shell: the livery map carries the colour. Roughness is 1 so
 * the roughness map supplies the full 0.4–0.7 range, and a thin clearcoat adds
 * a soft painted-aluminium sheen without blowing out under the key light.
 */
export const PAINT: THREE.MeshPhysicalMaterialParameters = {
  color: "#ffffff",
  roughness: 1,
  metalness: 0.06,
  clearcoat: 0.6,
  clearcoatRoughness: 0.16,
  envMapIntensity: 0.82,
  side: THREE.FrontSide,
};

/** Solid painted parts (pylons, untextured panels). */
export const PAINT_SOLID: THREE.MeshPhysicalMaterialParameters = {
  color: "#CBD2D8",
  roughness: 0.52,
  metalness: 0.08,
  clearcoat: 0.34,
  clearcoatRoughness: 0.3,
  envMapIntensity: 0.68,
  side: THREE.FrontSide,
};

/** Under-wing fairings and flap-track canoes: duller, slightly darker. */
export const PAINT_FAIRING: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.fairing,
  roughness: 0.58,
  metalness: 0.08,
  clearcoat: 0.24,
  clearcoatRoughness: 0.36,
  envMapIntensity: 0.68,
  side: THREE.FrontSide,
};

export const CHROME: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.chrome,
  roughness: 0.14,
  metalness: 1,
  clearcoat: 0.35,
  clearcoatRoughness: 0.08,
  envMapIntensity: 1.2,
};

export const DARK_METAL: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.darkMetal,
  roughness: 0.4,
  metalness: 0.74,
  envMapIntensity: 0.85,
};

export const FAN_METAL: THREE.MeshPhysicalMaterialParameters = {
  color: "#76838D",
  roughness: 0.3,
  metalness: 0.88,
  side: THREE.DoubleSide,
  envMapIntensity: 0.9,
};

export const TIRE: THREE.MeshStandardMaterialParameters = {
  color: LIVERY.tire,
  roughness: 0.95,
  metalness: 0.02,
};

export const HUB: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.hub,
  roughness: 0.3,
  metalness: 0.88,
  clearcoat: 0.28,
  clearcoatRoughness: 0.2,
  envMapIntensity: 1,
};

export const NAVY_PAINT: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.navy,
  roughness: 0.3,
  metalness: 0.08,
  clearcoat: 0.95,
  clearcoatRoughness: 0.09,
  envMapIntensity: 1,
};
