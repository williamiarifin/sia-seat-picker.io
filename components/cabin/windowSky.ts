"use client";

import * as THREE from "three";

function mulberry(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Shared view out of a cabin window: a warm high sun, soft crepuscular rays,
 * layered clouds and a hazy horizon. Drawn once and reused on every window
 * plane so the cabin feels sunlit rather than lit by a flat blue rectangle.
 */
export function createWindowSkyTexture(seed = 737): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const random = mulberry(seed);

  const sky = context.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, "#2f78bc");
  sky.addColorStop(0.42, "#79bfe9");
  sky.addColorStop(0.7, "#d6ebf7");
  sky.addColorStop(0.84, "#f7e8cc");
  sky.addColorStop(1, "#7797aa");
  context.fillStyle = sky;
  context.fillRect(0, 0, size, size);

  const sunX = size * (0.66 + random() * 0.06);
  const sunY = size * 0.27;

  // Broad warm bloom around the sun.
  const bloom = context.createRadialGradient(sunX, sunY, 0, sunX, sunY, size * 0.55);
  bloom.addColorStop(0, "rgba(255, 248, 224, 0.95)");
  bloom.addColorStop(0.08, "rgba(255, 236, 190, 0.7)");
  bloom.addColorStop(0.32, "rgba(255, 219, 160, 0.22)");
  bloom.addColorStop(1, "rgba(255, 219, 160, 0)");
  context.fillStyle = bloom;
  context.fillRect(0, 0, size, size);

  // Crepuscular rays fanning out of the sun.
  context.save();
  context.globalCompositeOperation = "lighter";
  const rayCount = 22;
  for (let index = 0; index < rayCount; index += 1) {
    const angle = Math.PI * (0.08 + (index / rayCount) * 0.84) + (random() - 0.5) * 0.09;
    const length = size * (0.55 + random() * 0.55);
    const spread = 0.012 + random() * 0.03;
    const x1 = sunX + Math.cos(angle - spread) * length;
    const y1 = sunY + Math.sin(angle - spread) * length;
    const x2 = sunX + Math.cos(angle + spread) * length;
    const y2 = sunY + Math.sin(angle + spread) * length;
    const ray = context.createLinearGradient(sunX, sunY, sunX + Math.cos(angle) * length, sunY + Math.sin(angle) * length);
    ray.addColorStop(0, "rgba(255, 244, 214, 0.34)");
    ray.addColorStop(0.45, "rgba(255, 233, 190, 0.12)");
    ray.addColorStop(1, "rgba(255, 233, 190, 0)");
    context.fillStyle = ray;
    context.beginPath();
    context.moveTo(sunX, sunY);
    context.lineTo(x1, y1);
    context.lineTo(x2, y2);
    context.closePath();
    context.fill();
  }
  context.restore();

  // Soft sun disc.
  const disc = context.createRadialGradient(sunX, sunY, 0, sunX, sunY, size * 0.085);
  disc.addColorStop(0, "rgba(255, 255, 250, 1)");
  disc.addColorStop(0.45, "rgba(255, 246, 218, 0.85)");
  disc.addColorStop(1, "rgba(255, 240, 200, 0)");
  context.fillStyle = disc;
  context.beginPath();
  context.arc(sunX, sunY, size * 0.085, 0, Math.PI * 2);
  context.fill();

  // Layered cloud banks.
  for (let index = 0; index < 46; index += 1) {
    const x = random() * size;
    const y = 165 + random() * 250;
    const radius = 20 + random() * 74;
    const cloud = context.createRadialGradient(x, y, 0, x, y, radius);
    const warm = random() > 0.72;
    cloud.addColorStop(0, warm ? "rgba(255, 244, 224, 0.72)" : "rgba(255, 255, 255, 0.72)");
    cloud.addColorStop(0.55, warm ? "rgba(255, 236, 206, 0.3)" : "rgba(246, 251, 255, 0.32)");
    cloud.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = cloud;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // Distant ridgelines / horizon.
  context.fillStyle = "rgba(54, 80, 100, 0.28)";
  context.beginPath();
  context.moveTo(0, 388);
  context.bezierCurveTo(110, 350, 186, 408, 286, 370);
  context.bezierCurveTo(370, 338, 432, 382, 512, 352);
  context.lineTo(512, 512);
  context.lineTo(0, 512);
  context.closePath();
  context.fill();

  context.fillStyle = "rgba(239, 248, 255, 0.62)";
  context.beginPath();
  context.moveTo(0, 410);
  context.bezierCurveTo(142, 376, 226, 436, 344, 398);
  context.bezierCurveTo(420, 374, 468, 400, 512, 388);
  context.lineTo(512, 512);
  context.lineTo(0, 512);
  context.closePath();
  context.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
