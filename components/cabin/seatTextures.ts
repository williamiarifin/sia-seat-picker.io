"use client";

import * as THREE from "three";

/**
 * Procedural, module-cached surface maps for the instanced seats. Everything is
 * drawn into small 128px canvases once and reused across both aircraft and all
 * three cabins, so there is no network fetch and no per-frame canvas work.
 *
 * Maps are tangent-space normal maps + grayscale roughness maps (three reads
 * the green channel, so the value is written to R, G and B). Textures are
 * data-only (NoColorSpace) and tile in world metres because seat UVs are
 * projected in metres by seatGeometry.
 */

export type SeatSurfaceKind = "fabric" | "leather" | "nappa" | "brushed";

export interface SeatSurfaceMaps {
  normalMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
}

const EMPTY_MAPS: SeatSurfaceMaps = { normalMap: null, roughnessMap: null };
const surfaceCache = new Map<SeatSurfaceKind, SeatSurfaceMaps>();

function hash2(x: number, y: number, seed: number): number {
  let h =
    Math.imul((x | 0) + seed * 1013, 374761393) +
    Math.imul((y | 0) + seed * 7919, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function wrapIndex(value: number, period: number): number {
  return ((value % period) + period) % period;
}

/** Periodic smooth value noise with independent tiling frequency per axis. */
function valueNoise(
  u: number,
  v: number,
  periodU: number,
  periodV: number,
  seed: number,
): number {
  const x = u * periodU;
  const y = v * periodV;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const xa = wrapIndex(x0, periodU);
  const xb = wrapIndex(x0 + 1, periodU);
  const ya = wrapIndex(y0, periodV);
  const yb = wrapIndex(y0 + 1, periodV);
  const a = hash2(xa, ya, seed);
  const b = hash2(xb, ya, seed);
  const c = hash2(xa, yb, seed);
  const d = hash2(xb, yb, seed);
  const top = a + (b - a) * sx;
  const bottom = c + (d - c) * sx;
  return top + (bottom - top) * sy;
}

/** Periodic Worley/cellular distance (0 at a grain centre, ~1 in the crease). */
function worley(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells;
  const y = v * cells;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let best = 4;
  for (let oy = -1; oy <= 1; oy += 1) {
    for (let ox = -1; ox <= 1; ox += 1) {
      const gx = cx + ox;
      const gy = cy + oy;
      const wx = wrapIndex(gx, cells);
      const wy = wrapIndex(gy, cells);
      const px = gx + 0.12 + 0.76 * hash2(wx, wy, seed);
      const py = gy + 0.12 + 0.76 * hash2(wx, wy, seed + 17);
      const dx = px - x;
      const dy = py - y;
      const dist = dx * dx + dy * dy;
      if (dist < best) best = dist;
    }
  }
  return Math.sqrt(best);
}

/** 2/2 twill weave: alternating warp/weft ridges on a diagonal. */
function fabricHeight(u: number, v: number): number {
  const threads = 16;
  const tu = u * threads;
  const tv = v * threads;
  const warp = Math.pow(0.5 + 0.5 * Math.cos(tu * Math.PI * 2), 0.7);
  const weft = Math.pow(0.5 + 0.5 * Math.cos(tv * Math.PI * 2), 0.7);
  const twill = 0.5 + 0.5 * Math.sin(((tu + tv) * Math.PI) / 2);
  const woven = warp * (0.22 + 0.78 * twill) + weft * (0.22 + 0.78 * (1 - twill));
  const fuzz = valueNoise(u, v, 32, 32, 11) - 0.5;
  return woven * 0.82 + fuzz * 0.1 + 0.05;
}

/** Pebbled leather grain: raised cells with creases between them. */
function leatherHeight(u: number, v: number): number {
  const d = worley(u, v, 18, 5);
  const bump = Math.max(0, 1 - d / 0.82);
  const pebble = Math.pow(bump, 0.62);
  const fine = valueNoise(u, v, 48, 48, 13) - 0.5;
  return pebble * 0.78 + fine * 0.22 + 0.1;
}

/** Softer, finer nappa leather for the First cabin. */
function nappaHeight(u: number, v: number): number {
  const d = worley(u, v, 26, 9);
  const bump = Math.max(0, 1 - d / 0.9);
  const pebble = Math.pow(bump, 0.85);
  const fine = valueNoise(u, v, 64, 64, 19) - 0.5;
  return pebble * 0.6 + fine * 0.4 + 0.1;
}

/** Fine horizontal brushing for the graphite frame and gold piping. */
function brushedHeight(u: number, v: number): number {
  const streaks = valueNoise(u, v, 2, 96, 23);
  const sheen = valueNoise(u, v, 5, 32, 41);
  return streaks * 0.68 + sheen * 0.32;
}

interface SurfaceRecipe {
  size: number;
  repeat: number;
  normalStrength: number;
  height: (u: number, v: number) => number;
  roughness: (height: number, u: number, v: number) => number;
}

const RECIPES: Record<SeatSurfaceKind, SurfaceRecipe> = {
  fabric: {
    size: 128,
    repeat: 22,
    normalStrength: 2.2,
    height: fabricHeight,
    roughness: (h, u, v) =>
      0.9 -
      0.13 * h +
      0.06 * (valueNoise(u, v, 24, 24, 7) - 0.5),
  },
  leather: {
    size: 128,
    repeat: 10,
    normalStrength: 3,
    height: leatherHeight,
    roughness: (h, u, v) =>
      0.72 -
      0.2 * h +
      0.08 * (valueNoise(u, v, 18, 18, 9) - 0.5),
  },
  nappa: {
    size: 128,
    repeat: 12,
    normalStrength: 2.4,
    height: nappaHeight,
    roughness: (h, u, v) =>
      0.63 -
      0.16 * h +
      0.07 * (valueNoise(u, v, 22, 22, 15) - 0.5),
  },
  brushed: {
    size: 128,
    repeat: 18,
    normalStrength: 1.6,
    height: brushedHeight,
    roughness: (h) => 0.34 + 0.14 * h,
  },
};

function dataTexture(canvas: HTMLCanvasElement, repeat: number): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function buildSurface(kind: SeatSurfaceKind): SeatSurfaceMaps {
  const recipe = RECIPES[kind];
  const { size } = recipe;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      heights[y * size + x] = recipe.height(x / size, y / size);
    }
  }

  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const normalContext = normalCanvas.getContext("2d");
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughContext = roughCanvas.getContext("2d");
  if (!normalContext || !roughContext) return EMPTY_MAPS;

  const normalImage = normalContext.createImageData(size, size);
  const roughImage = roughContext.createImageData(size, size);

  for (let y = 0; y < size; y += 1) {
    const up = ((y - 1 + size) % size) * size;
    const down = ((y + 1) % size) * size;
    const row = y * size;
    for (let x = 0; x < size; x += 1) {
      const left = (x - 1 + size) % size;
      const right = (x + 1) % size;
      const h = heights[row + x];
      const dx = (heights[row + right] - heights[row + left]) * 0.5;
      const dy = (heights[down + x] - heights[up + x]) * 0.5;

      const nx = -dx * recipe.normalStrength;
      const ny = dy * recipe.normalStrength;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);

      const index = (row + x) * 4;
      normalImage.data[index] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      normalImage.data[index + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      normalImage.data[index + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normalImage.data[index + 3] = 255;

      const rough = Math.min(
        1,
        Math.max(0, recipe.roughness(h, x / size, y / size)),
      );
      const value = Math.round(rough * 255);
      roughImage.data[index] = value;
      roughImage.data[index + 1] = value;
      roughImage.data[index + 2] = value;
      roughImage.data[index + 3] = 255;
    }
  }

  normalContext.putImageData(normalImage, 0, 0);
  roughContext.putImageData(roughImage, 0, 0);

  return {
    normalMap: dataTexture(normalCanvas, recipe.repeat),
    roughnessMap: dataTexture(roughCanvas, recipe.repeat),
  };
}

export function getSeatSurfaceMaps(kind: SeatSurfaceKind): SeatSurfaceMaps {
  if (typeof document === "undefined") return EMPTY_MAPS;
  const cached = surfaceCache.get(kind);
  if (cached) return cached;
  const maps = buildSurface(kind);
  surfaceCache.set(kind, maps);
  return maps;
}
