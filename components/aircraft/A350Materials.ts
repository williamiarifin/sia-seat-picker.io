"use client";

import * as THREE from "three";

import { LIVERY } from "./materials";

export const A350_PAINT: THREE.MeshPhysicalMaterialParameters = {
  color: "#ffffff",
  roughness: 1,
  metalness: 0.06,
  clearcoat: 0.6,
  clearcoatRoughness: 0.16,
  envMapIntensity: 0.84,
  side: THREE.FrontSide,
};

export const A350_SKIN: THREE.MeshPhysicalMaterialParameters = {
  color: "#CBD3D9",
  roughness: 0.48,
  metalness: 0.08,
  clearcoat: 0.34,
  clearcoatRoughness: 0.28,
  envMapIntensity: 0.7,
  side: THREE.FrontSide,
};

export const A350_FAIRING: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.fairing,
  roughness: 0.58,
  metalness: 0.08,
  clearcoat: 0.24,
  clearcoatRoughness: 0.36,
  envMapIntensity: 0.68,
  side: THREE.FrontSide,
};

export const A350_NAVY: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.navy,
  roughness: 0.3,
  metalness: 0.08,
  clearcoat: 0.95,
  clearcoatRoughness: 0.09,
  envMapIntensity: 0.98,
  side: THREE.FrontSide,
};

export const A350_GOLD: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.gold,
  roughness: 0.24,
  metalness: 0.86,
  clearcoat: 0.5,
  clearcoatRoughness: 0.12,
  envMapIntensity: 1.05,
  side: THREE.FrontSide,
};

export const A350_CHROME: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.chrome,
  roughness: 0.15,
  metalness: 0.96,
  clearcoat: 0.36,
  clearcoatRoughness: 0.08,
  envMapIntensity: 1.15,
  side: THREE.FrontSide,
};

export const A350_GLASS: THREE.MeshPhysicalMaterialParameters = {
  color: "#07121B",
  roughness: 0.08,
  metalness: 0.1,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  envMapIntensity: 1.35,
  side: THREE.FrontSide,
};

export const A350_DARK_METAL: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.darkMetal,
  roughness: 0.4,
  metalness: 0.74,
  envMapIntensity: 0.85,
  side: THREE.DoubleSide,
};

export const A350_FAN: THREE.MeshPhysicalMaterialParameters = {
  color: "#76838D",
  roughness: 0.28,
  metalness: 0.9,
  envMapIntensity: 0.95,
  side: THREE.DoubleSide,
};

export const A350_TIRE: THREE.MeshStandardMaterialParameters = {
  color: LIVERY.tire,
  roughness: 0.94,
  metalness: 0.02,
};

export const A350_HUB: THREE.MeshPhysicalMaterialParameters = {
  color: LIVERY.hub,
  roughness: 0.29,
  metalness: 0.88,
  clearcoat: 0.28,
  clearcoatRoughness: 0.18,
  envMapIntensity: 1,
};
