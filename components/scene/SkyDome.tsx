"use client";

import { useEffect, useMemo, useRef } from "react";
import type { JSX } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function wrap(value: number, period: number): number {
  return ((value % period) + period) % period;
}

function valueNoise(x: number, y: number, period: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const x0 = wrap(ix, period);
  const x1 = wrap(ix + 1, period);
  const y0 = wrap(iy, period);
  const y1 = wrap(iy + 1, period);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

function fbm(
  u: number,
  v: number,
  baseFrequency: number,
  octaves: number,
  seed: number,
): number {
  let amplitude = 0.5;
  let frequency = baseFrequency;
  let total = 0;
  let norm = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    total += amplitude * valueNoise(u * frequency, v * frequency, frequency, seed + octave * 31);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / norm;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/**
 * Paints a tileable sunny-day cloudscape as seen from above: saturated blue
 * sky, warm sun haze, puffy cumulus with sunlit tops and cool shaded bases.
 */
function createSkyTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const width = 1024;
  const height = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const image = context.createImageData(width, height);
  const sunU = 0.72;
  const sunV = 0.28;

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1);

      // Vivid tropical blue with a gentle gradient.
      const depth = 0.5 + 0.5 * Math.sin((v + 0.12) * Math.PI);
      let r = 42 + depth * 26;
      let g = 128 + depth * 34;
      let b = 211 + depth * 24;

      // Warm sun haze toward the upper-right.
      const dx = (u - sunU) * 2;
      const dy = (v - sunV) * 2;
      const sunDist = Math.hypot(dx, dy);
      const halo = Math.exp(-sunDist * sunDist * 5.5);
      const wide = Math.exp(-sunDist * sunDist * 1.2);
      r += halo * 58 + wide * 20;
      g += halo * 46 + wide * 16;
      b += halo * 16 + wide * 4;

      // Domain warp makes cloud edges billow rather than look like noise.
      const warpU = fbm(u, v, 3, 3, 23) - 0.5;
      const warpV = fbm(u + 0.37, v + 0.61, 3, 3, 47) - 0.5;
      const wu = u + warpU * 0.16;
      const wv = v + warpV * 0.16;

      const density = fbm(wu, wv, 5, 6, 101);
      const detail = fbm(wu + 0.21, wv + 0.43, 13, 4, 211);
      const value = density * 0.82 + detail * 0.18;
      const coverage = 0.54;
      const cloud = smooth(clamp01((value - coverage) / 0.11));

      if (cloud > 0.002) {
        // Compare density toward the sun to shade the tops.
        const towardSun = fbm(wu + 0.012, wv - 0.016, 5, 6, 101);
        const lit = clamp01(0.54 + (density - towardSun) * 5.5 + (detail - 0.5) * 0.5 + halo * 0.35);
        const shadowR = 176;
        const shadowG = 196;
        const shadowB = 220;
        const cloudR = shadowR + (255 - shadowR) * lit;
        const cloudG = shadowG + (253 - shadowG) * lit;
        const cloudB = shadowB + (247 - shadowB) * lit;
        r = r * (1 - cloud) + cloudR * cloud;
        g = g * (1 - cloud) + cloudG * cloud;
        b = b * (1 - cloud) + cloudB * cloud;
      }

      const index = (y * width + x) * 4;
      image.data[index] = clamp01(r / 255) * 255;
      image.data[index + 1] = clamp01(g / 255) * 255;
      image.data[index + 2] = clamp01(b / 255) * 255;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.6, 2.6);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Sunny aerial backdrop for the seat picker: a huge cloud-sea plane below the
 * aircraft, so the top-down map floats over a bright day instead of a dark
 * studio. The plane is well below the cabin floor and never intersects it.
 */
export function SkyDome(): JSX.Element | null {
  const texture = useMemo(() => createSkyTexture(), []);
  const meshRef = useRef<THREE.Mesh>(null);

  useEffect(
    () => () => {
      texture?.dispose();
    },
    [texture],
  );

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.position.x = Math.sin(state.clock.elapsedTime * 0.015) * 5;
      meshRef.current.position.z = Math.cos(state.clock.elapsedTime * 0.012) * 4;
      meshRef.current.rotation.z += Math.min(delta, 0.05) * 0.0008;
    }
  });

  if (!texture) return null;

  return (
    <mesh
      ref={meshRef}
      position={[0, -82, 0]}
      rotation={[-Math.PI / 2, 0, 0.35]}
      renderOrder={-100}
      frustumCulled={false}
    >
      <planeGeometry args={[620, 620]} />
      <meshBasicMaterial
        map={texture}
        depthWrite={false}
        toneMapped={false}
        fog={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
