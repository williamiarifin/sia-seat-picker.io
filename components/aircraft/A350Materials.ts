"use client";

import * as THREE from "three";

import { LIVERY } from "./materials";

export const A350_PAINT: THREE.MeshPhysicalMaterialParameters = {
  color: "#ffffff",
  roughness: 0.78,
  metalness: 0.04,
  clearcoat: 0.72,
  clearcoatRoughness: 0.2,
  envMapIntensity: 0.9,
  side: THREE.FrontSide,
};

export const A350_SKIN: THREE.MeshPhysicalMaterialParameters = {
  color: "#D9DEE2",
  roughness: 0.56,
  metalness: 0.08,
  clearcoat: 0.32,
  clearcoatRoughness: 0.38,
  envMapIntensity: 0.72,
  side: THREE.FrontSide,
};

export const A350_FAIRING: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.fairing,
  roughness: 0.64,
  metalness: 0.05,
  clearcoat: 0.2,
  clearcoatRoughness: 0.42,
  envMapIntensity: 0.62,
  side: THREE.FrontSide,
};

export const A350_NAVY: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.navy,
  roughness: 0.34,
  metalness: 0.08,
  clearcoat: 0.92,
  clearcoatRoughness: 0.09,
  envMapIntensity: 0.95,
  side: THREE.FrontSide,
};

export const A350_GOLD: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.gold,
  roughness: 0.25,
  metalness: 0.82,
  clearcoat: 0.55,
  clearcoatRoughness: 0.13,
  envMapIntensity: 1,
  side: THREE.FrontSide,
};

export const A350_CHROME: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.chrome,
  roughness: 0.18,
  metalness: 0.94,
  clearcoat: 0.42,
  clearcoatRoughness: 0.1,
  envMapIntensity: 1.1,
  side: THREE.FrontSide,
};

export const A350_GLASS: THREE.MeshPhysicalMaterialParameters = {
  color: "#0B1721",
  roughness: 0.12,
  metalness: 0.22,
  clearcoat: 1,
  clearcoatRoughness: 0.04,
  envMapIntensity: 1.25,
  side: THREE.FrontSide,
};

export const A350_DARK_METAL: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.darkMetal,
  roughness: 0.4,
  metalness: 0.72,
  envMapIntensity: 0.85,
  side: THREE.DoubleSide,
};

export const A350_FAN: THREE.MeshPhysicalMaterialParameters = {
  color: "#303940",
  roughness: 0.36,
  metalness: 0.76,
  envMapIntensity: 0.9,
  side: THREE.DoubleSide,
};

export const A350_TIRE: THREE.MeshStandardMaterialParameters = {
  color: LIVERY.tire,
  roughness: 0.93,
  metalness: 0.02,
};

export const A350_HUB: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.hub,
  roughness: 0.29,
  metalness: 0.9,
  clearcoat: 0.3,
  clearcoatRoughness: 0.18,
  envMapIntensity: 1,
};
