"use client";

import * as THREE from "three";

/**
 * Small canvas-painting helpers shared by the procedural aircraft textures.
 * Everything runs once on the client and is cached by the individual texture
 * modules, so there is no per-frame work here.
 */

export interface CanvasSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

export function createCanvas2D(width: number, height: number): CanvasSurface | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx };
}

export interface FinishCanvasOptions {
  srgb: boolean;
  repeatX?: boolean;
  repeatY?: boolean;
  anisotropy?: number;
}

export function finishCanvas(
  canvas: HTMLCanvasElement,
  options: FinishCanvasOptions,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = options.repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = options.repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.anisotropy = options.anisotropy ?? 8;
  texture.needsUpdate = true;
  return texture;
}

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Hairline panel seam with a faint highlight on the lit side. */
export function paintSeam(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  alpha: number,
  width = 1,
): void {
  ctx.save();
  ctx.lineCap = "butt";
  ctx.strokeStyle = `rgba(34,46,57,${alpha})`;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0 + 0.5, y0 + 0.5);
  ctx.lineTo(x1 + 0.5, y1 + 0.5);
  ctx.stroke();
  if (alpha > 0.08) {
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.5})`;
    ctx.lineWidth = Math.max(0.6, width * 0.75);
    ctx.beginPath();
    ctx.moveTo(x0 + 1.4, y0 + 1.4);
    ctx.lineTo(x1 + 1.4, y1 + 1.4);
    ctx.stroke();
  }
  ctx.restore();
}

/** Pale seam for dark (navy) paint where a dark hairline would disappear. */
export function paintLightSeam(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  alpha: number,
  width = 1,
): void {
  ctx.save();
  ctx.lineCap = "butt";
  ctx.strokeStyle = `rgba(168,198,226,${alpha})`;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0 + 0.5, y0 + 0.5);
  ctx.lineTo(x1 + 0.5, y1 + 0.5);
  ctx.stroke();
  ctx.strokeStyle = `rgba(0,4,10,${alpha * 0.8})`;
  ctx.lineWidth = Math.max(0.6, width * 0.7);
  ctx.beginPath();
  ctx.moveTo(x0 + 1.4, y0 + 1.4);
  ctx.lineTo(x1 + 1.4, y1 + 1.4);
  ctx.stroke();
  ctx.restore();
}

export function paintRivets(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  spacing: number,
  radius: number,
  alpha: number,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy);
  if (length < spacing || spacing <= 0) return;
  const steps = Math.max(1, Math.round(length / spacing));
  ctx.save();
  ctx.fillStyle = `rgba(30,42,52,${alpha})`;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    ctx.beginPath();
    ctx.arc(x0 + dx * t, y0 + dy * t, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function paintLightRivets(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  spacing: number,
  radius: number,
  alpha: number,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy);
  if (length < spacing || spacing <= 0) return;
  const steps = Math.max(1, Math.round(length / spacing));
  ctx.save();
  ctx.fillStyle = `rgba(176,204,230,${alpha})`;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    ctx.beginPath();
    ctx.arc(x0 + dx * t, y0 + dy * t, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Soft soot / dirt streak fading along +y (fuselage downstream direction). */
export function paintGrimeStreak(
  ctx: CanvasRenderingContext2D,
  x: number,
  yStart: number,
  yEnd: number,
  width: number,
  alpha: number,
  rgb = "44,52,59",
): void {
  const gradient = ctx.createLinearGradient(x, yStart, x, yEnd);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(0.45, `rgba(${rgb},${alpha * 0.45})`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save();
  ctx.strokeStyle = gradient;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, yStart);
  ctx.lineTo(x, yEnd);
  ctx.stroke();
  ctx.restore();
}

/** Horizontal dirt streak used on wing trailing edges. */
export function paintChordStreak(
  ctx: CanvasRenderingContext2D,
  xStart: number,
  xEnd: number,
  y: number,
  width: number,
  alpha: number,
  rgb = "48,58,68",
): void {
  const gradient = ctx.createLinearGradient(xStart, y, xEnd, y);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save();
  ctx.strokeStyle = gradient;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(xStart, y);
  ctx.lineTo(xEnd, y);
  ctx.stroke();
  ctx.restore();
}

/** Light paint mottling so the finish never reads as a flat fill. */
export function scatterMottle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  random: () => number,
  count: number,
  light: string,
  dark: string,
): void {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = random() < 0.5 ? light : dark;
    const size = 1 + random() * 2.2;
    ctx.fillRect(random() * width, random() * height, size, size);
  }
}
