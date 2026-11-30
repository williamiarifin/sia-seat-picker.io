"use client";

import * as THREE from "three";

import { A350_AIRCRAFT } from "@/lib/seatmap";

const IVORY = "#F4F1E8";
const NAVY = "#0A1B33";
const GOLD = "#D9B15C";
const GOLD_LIGHT = "#F2D493";

const cache = new Map<string, THREE.Texture>();

function makeSurface(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  return ctx ? { canvas, ctx } : null;
}

function finalize(
  canvas: HTMLCanvasElement,
  srgb: boolean,
  repeatX: boolean,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRect(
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

interface DoorSpec {
  z: number;
  width: number;
  main: boolean;
}

const DOORS: DoorSpec[] = [
  { z: -21.6, width: 1.7, main: true },
  { z: -6.95, width: 1.15, main: false },
  { z: -4.7, width: 1.65, main: true },
  { z: 2.02, width: 1.15, main: false },
  { z: 6.9, width: 1.65, main: true },
  { z: 13.8, width: 1.7, main: true },
];

function createFuselageMap(): THREE.Texture | null {
  const surface = makeSurface(1024, 2048);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const width = canvas.width;
  const height = canvas.height;
  const random = seededRandom(0xa35009);
  const zToY = (z: number) =>
    height * (1 - (z - A350_AIRCRAFT.noseZ) / A350_AIRCRAFT.length);
  const uAtAngle = (degrees: number) => (180 - degrees) / 360;

  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, width, height);

  const paintSheen = ctx.createLinearGradient(0, 0, 0, height);
  paintSheen.addColorStop(0, "rgba(255,255,255,0.12)");
  paintSheen.addColorStop(0.45, "rgba(255,255,255,0)");
  paintSheen.addColorStop(1, "rgba(119,132,143,0.10)");
  ctx.fillStyle = paintSheen;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(101,113,123,0.12)";
  ctx.lineWidth = 1;
  for (let z = A350_AIRCRAFT.noseZ + 0.8; z < A350_AIRCRAFT.tailZ - 0.5; z += 0.68) {
    const y = zToY(z);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(101,113,123,0.065)";
  for (const u of [0.07, 0.14, 0.335, 0.5, 0.665, 0.86, 0.93]) {
    ctx.beginPath();
    ctx.moveTo(u * width, zToY(-31.8));
    ctx.lineTo(u * width, zToY(32.8));
    ctx.stroke();
  }

  const bellyPort = ctx.createLinearGradient(0, 0, width * 0.17, 0);
  bellyPort.addColorStop(0, "#C4CCD1");
  bellyPort.addColorStop(0.42, "#D7DDE0");
  bellyPort.addColorStop(1, "rgba(215,221,224,0)");
  ctx.fillStyle = bellyPort;
  ctx.fillRect(0, 0, width * 0.17, height);

  const bellyStarboard = ctx.createLinearGradient(width, 0, width * 0.83, 0);
  bellyStarboard.addColorStop(0, "#C4CCD1");
  bellyStarboard.addColorStop(0.42, "#D7DDE0");
  bellyStarboard.addColorStop(1, "rgba(215,221,224,0)");
  ctx.fillStyle = bellyStarboard;
  ctx.fillRect(width * 0.83, 0, width * 0.17, height);

  const tailBoundary = (u: number) => 21.55 + 3.75 * Math.abs(2 * u - 1);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= width; x += 8) {
    ctx.lineTo(x, zToY(tailBoundary(x / width)));
  }
  ctx.lineTo(width, 0);
  ctx.closePath();
  const tailGradient = ctx.createLinearGradient(0, 0, 0, zToY(22));
  tailGradient.addColorStop(0, "#102D4D");
  tailGradient.addColorStop(0.48, NAVY);
  tailGradient.addColorStop(1, "#071426");
  ctx.fillStyle = tailGradient;
  ctx.fill();

  ctx.beginPath();
  for (let x = 0; x <= width; x += 8) {
    const y = zToY(tailBoundary(x / width));
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();

  const nearDoor = (z: number) =>
    DOORS.some((door) => Math.abs(z - door.z) < door.width / 2 + 0.28);

  for (const side of ["port", "starboard"] as const) {
    const drawDoor = (door: DoorSpec) => {
      const angleStart = door.main ? 76 : 82;
      const angleEnd = door.main ? 111 : 104;
      const u0 = uAtAngle(angleEnd);
      const u1 = uAtAngle(angleStart);
      const left = (side === "starboard" ? u0 : 1 - u1) * width;
      const doorWidth = (u1 - u0) * width;
      const y = zToY(door.z + door.width / 2);
      const doorHeight = zToY(door.z - door.width / 2) - y;

      ctx.fillStyle = "rgba(244,241,232,0.97)";
      roundedRect(ctx, left, y, doorWidth, doorHeight, 9);
      ctx.fill();
      ctx.strokeStyle = "rgba(135,148,157,0.8)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.62)";
      ctx.lineWidth = 1;
      roundedRect(ctx, left + 3, y + 3, doorWidth - 6, doorHeight - 6, 7);
      ctx.stroke();

      const windowU = side === "starboard" ? 0.25 : 0.75;
      const windowX = windowU * width;
      const windowY = zToY(door.z + 0.12);
      ctx.fillStyle = "#15232D";
      roundedRect(ctx, windowX - 8, windowY - 7, 16, 14, 5);
      ctx.fill();

      const handleU = side === "starboard" ? 0.218 : 0.782;
      const handleX = handleU * width;
      ctx.strokeStyle = "rgba(121,132,140,0.62)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(handleX, y + 13);
      ctx.lineTo(handleX, y + doorHeight - 13);
      ctx.stroke();

      if (!door.main) {
        ctx.fillStyle = "rgba(10,27,51,0.82)";
        ctx.font = "700 9px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("EXIT", left + doorWidth / 2, y + doorHeight - 10);
      }
    };

    for (const door of DOORS) drawDoor(door);
  }

  for (const u of [0.25, 0.75]) {
    const centerX = u * width;
    for (let z = -22.25; z <= 16.45; z += 0.81) {
      if (nearDoor(z)) continue;
      const centerY = zToY(z);
      ctx.fillStyle = "rgba(126,139,148,0.48)";
      roundedRect(ctx, centerX - 10, centerY - 7.2, 20, 14.4, 5.5);
      ctx.fill();
      ctx.fillStyle = "#14222C";
      roundedRect(ctx, centerX - 8.4, centerY - 5.9, 16.8, 11.8, 4.3);
      ctx.fill();
      const glint = ctx.createLinearGradient(centerX - 8, centerY - 6, centerX + 8, centerY + 6);
      glint.addColorStop(0, "rgba(151,190,217,0.5)");
      glint.addColorStop(0.5, "rgba(80,112,134,0.1)");
      glint.addColorStop(1, "rgba(9,20,30,0)");
      ctx.fillStyle = glint;
      roundedRect(ctx, centerX - 7.7, centerY - 5.2, 15.4, 10.4, 3.6);
      ctx.fill();
    }
  }

  for (const centerX of [0.211 * width, 0.789 * width]) {
    ctx.fillStyle = "rgba(10,27,51,0.82)";
    ctx.fillRect(centerX - 3.6, zToY(21.9), 7.2, zToY(-30.6) - zToY(21.9));
    ctx.fillStyle = GOLD;
    ctx.fillRect(centerX - 2.8, zToY(21.9), 5.6, zToY(-30.6) - zToY(21.9));
    ctx.fillStyle = "rgba(255,239,193,0.55)";
    ctx.fillRect(centerX - 2.5, zToY(21.9), 1.4, zToY(-30.6) - zToY(21.9));
  }

  const drawRegistration = (x: number, z: number) => {
    ctx.save();
    ctx.translate(x, zToY(z));
    ctx.rotate(x < width / 2 ? Math.PI / 2 : -Math.PI / 2);
    ctx.font = "700 29px ui-sans-serif, system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillText("9V-SHA", 1.4, 1.4);
    ctx.fillStyle = IVORY;
    ctx.fillText("9V-SHA", 0, 0);
    ctx.restore();
  };
  drawRegistration(0.284 * width, 26.1);
  drawRegistration(0.716 * width, 26.1);

  const drawWordmark = (x: number, z: number) => {
    ctx.save();
    ctx.translate(x, zToY(z));
    ctx.rotate(x < width / 2 ? Math.PI / 2 : -Math.PI / 2);
    ctx.font = "600 18px ui-sans-serif, system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(10,27,51,0.86)";
    ctx.fillText("S I L V E R K R I S", 0, 0);
    ctx.restore();
  };
  drawWordmark(0.274 * width, -10.1);
  drawWordmark(0.726 * width, -10.1);

  ctx.strokeStyle = "rgba(117,129,137,0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, zToY(-31.55));
  ctx.lineTo(width, zToY(-31.55));
  ctx.stroke();

  ctx.strokeStyle = "rgba(103,115,122,0.055)";
  for (let i = 0; i < 80; i += 1) {
    const x = (random() < 0.5 ? random() * 0.12 : 0.88 + random() * 0.12) * width;
    const z = -26 + random() * 56;
    ctx.beginPath();
    ctx.moveTo(x, zToY(z));
    ctx.lineTo(x + (random() - 0.5) * 7, zToY(Math.min(32.7, z + 0.5 + random() * 2)));
    ctx.stroke();
  }

  for (let i = 0; i < 850; i += 1) {
    ctx.fillStyle =
      random() < 0.5 ? "rgba(255,255,255,0.032)" : "rgba(72,84,94,0.024)";
    ctx.fillRect(random() * width, random() * height, 1 + random() * 2, 1 + random() * 2);
  }

  return finalize(canvas, true, true);
}

function createWingMap(): THREE.Texture | null {
  const surface = makeSurface(512, 1024);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const width = canvas.width;
  const height = canvas.height;
  const vToY = (v: number) => height * (1 - v);

  const skin = ctx.createLinearGradient(0, 0, width, 0);
  skin.addColorStop(0, "#B9C2C9");
  skin.addColorStop(0.16, "#E3E7E8");
  skin.addColorStop(0.62, "#D4DCE1");
  skin.addColorStop(1, "#AEB9C1");
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, width, vToY(0.84));
  const wingletSheen = ctx.createLinearGradient(0, 0, width, 0);
  wingletSheen.addColorStop(0, "rgba(80,126,170,0.24)");
  wingletSheen.addColorStop(0.55, "rgba(255,255,255,0.03)");
  wingletSheen.addColorStop(1, "rgba(0,0,0,0.2)");
  ctx.fillStyle = wingletSheen;
  ctx.fillRect(0, 0, width, vToY(0.84));
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, vToY(0.965), width, 5);

  ctx.strokeStyle = "rgba(61,78,91,0.22)";
  ctx.lineWidth = 1;
  for (let v = 0.06; v < 0.84; v += 0.065) {
    ctx.beginPath();
    ctx.moveTo(8, vToY(v));
    ctx.lineTo(width - 8, vToY(v));
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(50,68,82,0.26)";
  ctx.beginPath();
  ctx.moveTo(width * 0.7, vToY(0));
  ctx.lineTo(width * 0.82, vToY(0.86));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width * 0.9, vToY(0));
  ctx.lineTo(width * 0.94, vToY(0.84));
  ctx.stroke();

  ctx.fillStyle = GOLD;
  ctx.fillRect(0, vToY(0.84), 7, vToY(0) - vToY(0.84));
  return finalize(canvas, true, false);
}

function createFinMap(): THREE.Texture | null {
  const surface = makeSurface(512, 1024);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const width = canvas.width;
  const height = canvas.height;

  const navy = ctx.createLinearGradient(0, 0, 0, height);
  navy.addColorStop(0, "#123454");
  navy.addColorStop(0.4, NAVY);
  navy.addColorStop(1, "#071426");
  ctx.fillStyle = navy;
  ctx.fillRect(0, 0, width, height);

  const sheen = ctx.createLinearGradient(0, 0, width, height);
  sheen.addColorStop(0, "rgba(100,151,199,0.2)");
  sheen.addColorStop(0.5, "rgba(100,151,199,0.02)");
  sheen.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height * 0.57);
  const gold = ctx.createLinearGradient(0, -240, 0, 240);
  gold.addColorStop(0, "#F8E4B1");
  gold.addColorStop(0.45, GOLD_LIGHT);
  gold.addColorStop(0.78, GOLD);
  gold.addColorStop(1, "#A87D2D");
  ctx.fillStyle = gold;

  ctx.beginPath();
  ctx.moveTo(-8, 10);
  ctx.bezierCurveTo(-68, -36, -154, -108, -220, -188);
  ctx.bezierCurveTo(-168, -72, -104, 4, -58, 58);
  ctx.bezierCurveTo(-36, 80, -14, 72, -8, 42);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(8, 10);
  ctx.bezierCurveTo(68, -36, 154, -108, 220, -188);
  ctx.bezierCurveTo(168, -72, 104, 4, 58, 58);
  ctx.bezierCurveTo(36, 80, 14, 72, 8, 42);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -126);
  ctx.bezierCurveTo(28, -54, 25, 84, 0, 184);
  ctx.bezierCurveTo(-25, 84, -28, -54, 0, -126);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-8, 116);
  ctx.quadraticCurveTo(-58, 168, -96, 228);
  ctx.quadraticCurveTo(-42, 202, -8, 170);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, 116);
  ctx.quadraticCurveTo(58, 168, 96, 228);
  ctx.quadraticCurveTo(42, 202, 8, 170);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(67,43,11,0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-62, 18);
  ctx.quadraticCurveTo(-124, -52, -184, -126);
  ctx.moveTo(62, 18);
  ctx.quadraticCurveTo(124, -52, 184, -126);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = "rgba(128,154,181,0.14)";
  ctx.lineWidth = 1;
  for (let y = 120; y < height - 30; y += 120) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, height - 14, width, 6);
  return finalize(canvas, true, false);
}

function createRoughnessMap(): THREE.Texture | null {
  const surface = makeSurface(256, 256);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const random = seededRandom(0x350900);

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const grain = random();
      const streak = Math.sin(y * 0.11 + x * 0.017) * 4 + Math.sin(y * 0.37) * 2;
      const value = Math.round(132 + grain * 30 + streak);
      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return finalize(canvas, false, true);
}

export function getA350FuselageMap(): THREE.Texture | null {
  const key = "a350-fuselage-map";
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = createFuselageMap();
  if (texture) cache.set(key, texture);
  return texture;
}

export function getA350WingMap(): THREE.Texture | null {
  const key = "a350-wing-map";
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = createWingMap();
  if (texture) cache.set(key, texture);
  return texture;
}

export function getA350FinMap(): THREE.Texture | null {
  const key = "a350-fin-map";
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = createFinMap();
  if (texture) cache.set(key, texture);
  return texture;
}

export function getA350RoughnessMap(): THREE.Texture | null {
  const key = "a350-roughness-map";
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = createRoughnessMap();
  if (texture) cache.set(key, texture);
  return texture;
}
