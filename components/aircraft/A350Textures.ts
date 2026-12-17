"use client";

import * as THREE from "three";

import { A350_AIRCRAFT } from "@/lib/seatmap";
import {
  createCanvas2D,
  finishCanvas,
  paintChordStreak,
  paintGrimeStreak,
  paintLightRivets,
  paintLightSeam,
  paintRivets,
  paintSeam,
  roundedRect,
  scatterMottle,
  seededRandom,
} from "./canvasKit";

const IVORY = "#E7E3D9";
const NAVY = "#0A1B33";
const GOLD = "#D9B15C";
const GOLD_LIGHT = "#F2D493";

/* Winglet starts at station 17 of 24 (v = 17/23) in A350Wings.tsx. */
const WINGLET_START = 17 / 23;

const cache = new Map<string, THREE.Texture>();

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

/* -------------------------------------------------------------------------- */
/* Fuselage livery                                                            */
/* -------------------------------------------------------------------------- */

function createFuselageMap(): THREE.Texture | null {
  const surface = createCanvas2D(1024, 2048);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const width = canvas.width;
  const height = canvas.height;
  const random = seededRandom(0xa35009);
  const zToY = (z: number) =>
    height * (1 - (z - A350_AIRCRAFT.noseZ) / A350_AIRCRAFT.length);
  const uAtAngle = (degrees: number) => (180 - degrees) / 360;

  /* Base paint ------------------------------------------------------------- */
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, width, height);

  const paintSheen = ctx.createLinearGradient(0, 0, 0, height);
  paintSheen.addColorStop(0, "rgba(16,32,50,0.07)");
  paintSheen.addColorStop(0.32, "rgba(255,255,255,0)");
  paintSheen.addColorStop(0.74, "rgba(255,255,255,0.045)");
  paintSheen.addColorStop(1, "rgba(255,255,255,0.02)");
  ctx.fillStyle = paintSheen;
  ctx.fillRect(0, 0, width, height);

  const crown = ctx.createLinearGradient(0, 0, width, 0);
  crown.addColorStop(0, "rgba(255,255,255,0)");
  crown.addColorStop(0.5, "rgba(255,255,255,0.055)");
  crown.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = crown;
  ctx.fillRect(0, 0, width, height);

  /* Frame seams and rivet rows --------------------------------------------- */
  for (let z = A350_AIRCRAFT.noseZ + 0.8; z < A350_AIRCRAFT.tailZ - 0.5; z += 0.68) {
    paintSeam(ctx, 0, zToY(z), width, zToY(z), 0.14, 1.1);
  }
  for (const u of [0.07, 0.14, 0.335, 0.5, 0.665, 0.86, 0.93]) {
    paintSeam(ctx, u * width, zToY(-31.9), u * width, zToY(32.9), 0.11, 1);
    paintRivets(
      ctx,
      u * width + 2.4,
      zToY(-31.8),
      u * width + 2.4,
      zToY(32.7),
      9,
      0.55,
      0.1,
    );
  }

  /* Cool grey belly with a darker keel ------------------------------------- */
  const bellyPort = ctx.createLinearGradient(0, 0, width * 0.18, 0);
  bellyPort.addColorStop(0, "#A5B3BD");
  bellyPort.addColorStop(0.32, "#BCC9D1");
  bellyPort.addColorStop(0.7, "#D2DADE");
  bellyPort.addColorStop(1, "rgba(210,218,222,0)");
  ctx.fillStyle = bellyPort;
  ctx.fillRect(0, 0, width * 0.18, height);

  const bellyStarboard = ctx.createLinearGradient(width, 0, width * 0.82, 0);
  bellyStarboard.addColorStop(0, "#A5B3BD");
  bellyStarboard.addColorStop(0.32, "#BCC9D1");
  bellyStarboard.addColorStop(0.7, "#D2DADE");
  bellyStarboard.addColorStop(1, "rgba(210,218,222,0)");
  ctx.fillStyle = bellyStarboard;
  ctx.fillRect(width * 0.82, 0, width * 0.18, height);

  const keelPort = ctx.createLinearGradient(0, 0, width * 0.06, 0);
  keelPort.addColorStop(0, "rgba(52,63,72,0.22)");
  keelPort.addColorStop(1, "rgba(52,63,72,0)");
  ctx.fillStyle = keelPort;
  ctx.fillRect(0, 0, width * 0.06, height);

  const keelStarboard = ctx.createLinearGradient(width, 0, width * 0.94, 0);
  keelStarboard.addColorStop(0, "rgba(52,63,72,0.22)");
  keelStarboard.addColorStop(1, "rgba(52,63,72,0)");
  ctx.fillStyle = keelStarboard;
  ctx.fillRect(width * 0.94, 0, width * 0.06, height);

  /* Navy tail -------------------------------------------------------------- */
  const tailBoundary = (u: number) => 21.55 + 3.75 * Math.abs(2 * u - 1);
  const tailPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= width; x += 8) {
      ctx.lineTo(x, zToY(tailBoundary(x / width)));
    }
    ctx.lineTo(width, 0);
    ctx.closePath();
  };
  tailPath();
  const tailGradient = ctx.createLinearGradient(0, 0, 0, zToY(22));
  tailGradient.addColorStop(0, "#11304F");
  tailGradient.addColorStop(0.46, NAVY);
  tailGradient.addColorStop(1, "#06132A");
  ctx.fillStyle = tailGradient;
  ctx.fill();

  ctx.save();
  tailPath();
  ctx.clip();
  const navySheen = ctx.createLinearGradient(0, 0, width, 0);
  navySheen.addColorStop(0, "rgba(0,0,0,0.16)");
  navySheen.addColorStop(0.36, "rgba(96,142,188,0.09)");
  navySheen.addColorStop(0.5, "rgba(96,142,188,0.16)");
  navySheen.addColorStop(0.64, "rgba(96,142,188,0.09)");
  navySheen.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = navySheen;
  ctx.fillRect(0, 0, width, height);

  for (let z = 22; z < 33.2; z += 0.68) {
    paintLightSeam(ctx, 0, zToY(z), width, zToY(z), 0.07, 1);
  }
  for (const u of [0.25, 0.5, 0.75]) {
    paintLightSeam(ctx, u * width, 0, u * width, zToY(22), 0.05, 1);
  }
  /* APU / tail-cone soot */
  const apuSoot = ctx.createLinearGradient(0, 0, 0, zToY(31.0));
  apuSoot.addColorStop(0, "rgba(2,6,10,0.62)");
  apuSoot.addColorStop(0.35, "rgba(4,8,12,0.28)");
  apuSoot.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = apuSoot;
  ctx.fillRect(0, 0, width, zToY(31.0));
  ctx.restore();

  const goldEdge = ctx.createLinearGradient(0, 0, width, 0);
  goldEdge.addColorStop(0, "#B58D3E");
  goldEdge.addColorStop(0.5, GOLD_LIGHT);
  goldEdge.addColorStop(1, "#B58D3E");
  ctx.beginPath();
  for (let x = 0; x <= width; x += 8) {
    const y = zToY(tailBoundary(x / width));
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = goldEdge;
  ctx.lineWidth = 4.2;
  ctx.stroke();

  /* Doors ------------------------------------------------------------------ */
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

      ctx.fillStyle = "rgba(231,227,217,0.97)";
      roundedRect(ctx, left, y, doorWidth, doorHeight, 9);
      ctx.fill();
      ctx.strokeStyle = "rgba(98,113,124,0.88)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1;
      roundedRect(ctx, left + 3, y + 3, doorWidth - 6, doorHeight - 6, 7);
      ctx.stroke();

      const windowU = side === "starboard" ? 0.25 : 0.75;
      const windowX = windowU * width;
      const windowY = zToY(door.z + 0.12);
      ctx.fillStyle = "#14212B";
      roundedRect(ctx, windowX - 8, windowY - 7, 16, 14, 5);
      ctx.fill();

      const handleU = side === "starboard" ? 0.218 : 0.782;
      const handleX = handleU * width;
      ctx.strokeStyle = "rgba(114,127,137,0.68)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(handleX, y + 13);
      ctx.lineTo(handleX, y + doorHeight - 13);
      ctx.stroke();

      if (!door.main) {
        ctx.fillStyle = "rgba(10,27,51,0.86)";
        ctx.font = "700 9px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("EXIT", left + doorWidth / 2, y + doorHeight - 10);
      }
    };

    for (const door of DOORS) drawDoor(door);
  }

  /* Cabin windows ---------------------------------------------------------- */
  for (const u of [0.25, 0.75]) {
    const centerX = u * width;
    for (let z = -22.25; z <= 16.45; z += 0.81) {
      if (nearDoor(z)) continue;
      const centerY = zToY(z);
      ctx.fillStyle = "rgba(90,104,115,0.56)";
      roundedRect(ctx, centerX - 10, centerY - 7.2, 20, 14.4, 5.5);
      ctx.fill();
      ctx.fillStyle = "#131F28";
      roundedRect(ctx, centerX - 8.4, centerY - 5.9, 16.8, 11.8, 4.3);
      ctx.fill();
      const glint = ctx.createLinearGradient(centerX - 8, centerY - 6, centerX + 8, centerY + 6);
      glint.addColorStop(0, "rgba(180,214,236,0.68)");
      glint.addColorStop(0.4, "rgba(92,128,152,0.22)");
      glint.addColorStop(1, "rgba(9,20,30,0)");
      ctx.fillStyle = glint;
      roundedRect(ctx, centerX - 7.7, centerY - 5.2, 15.4, 10.4, 3.6);
      ctx.fill();
    }
  }

  /* Gold cheatline, widened for readability -------------------------------- */
  const drawCheatline = (centerX: number) => {
    const yTop = zToY(21.9);
    const yBottom = zToY(-30.6);
    const half = 4.8;
    const fill = ctx.createLinearGradient(centerX - half, 0, centerX + half, 0);
    fill.addColorStop(0, "#846324");
    fill.addColorStop(0.22, "#CDA64E");
    fill.addColorStop(0.45, "#F4DA95");
    fill.addColorStop(0.64, "#D2A951");
    fill.addColorStop(0.86, "#9E7930");
    fill.addColorStop(1, "#6E511B");
    ctx.fillStyle = fill;
    ctx.fillRect(centerX - half, yTop, half * 2, yBottom - yTop);
    ctx.fillStyle = "rgba(7,19,36,0.9)";
    ctx.fillRect(centerX - half - 1.1, yTop, 1.1, yBottom - yTop);
    ctx.fillRect(centerX + half, yTop, 1.1, yBottom - yTop);
    ctx.fillStyle = "rgba(255,246,214,0.7)";
    ctx.fillRect(centerX - half * 0.24, yTop, 1.4, yBottom - yTop);
  };
  for (const centerX of [0.211 * width, 0.789 * width]) {
    drawCheatline(centerX);
  }

  /* Registration near the tail -------------------------------------------- */
  const drawRegistration = (x: number, z: number) => {
    ctx.save();
    ctx.translate(x, zToY(z));
    ctx.rotate(x < width / 2 ? Math.PI / 2 : -Math.PI / 2);
    ctx.font = "700 29px ui-sans-serif, system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.fillText("9V-SHA", 1.4, 1.4);
    ctx.fillStyle = "#F1ECE2";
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
    ctx.fillStyle = "rgba(10,27,51,0.88)";
    ctx.fillText("S I L V E R K R I S", 0, 0);
    ctx.restore();
  };
  drawWordmark(0.274 * width, -10.1);
  drawWordmark(0.726 * width, -10.1);

  /* Iconic dark cockpit mask behind the glass panes ------------------------ */
  const maskLeft = 0.3 * width;
  const maskWidth = 0.4 * width;
  const maskTop = zToY(-27.75);
  const maskHeight = zToY(-31.2) - maskTop;
  ctx.fillStyle = "#0B131A";
  roundedRect(ctx, maskLeft, maskTop, maskWidth, maskHeight, 24);
  ctx.fill();
  ctx.save();
  roundedRect(ctx, maskLeft, maskTop, maskWidth, maskHeight, 24);
  ctx.clip();
  const maskSheen = ctx.createLinearGradient(
    maskLeft,
    maskTop,
    maskLeft + maskWidth,
    maskTop + maskHeight,
  );
  maskSheen.addColorStop(0, "rgba(100,146,184,0.32)");
  maskSheen.addColorStop(0.45, "rgba(28,52,74,0.08)");
  maskSheen.addColorStop(1, "rgba(0,0,0,0.24)");
  ctx.fillStyle = maskSheen;
  ctx.fillRect(maskLeft, maskTop, maskWidth, maskHeight);
  ctx.fillStyle = "rgba(190,220,242,0.11)";
  ctx.beginPath();
  ctx.moveTo(maskLeft + maskWidth * 0.12, maskTop);
  ctx.lineTo(maskLeft + maskWidth * 0.2, maskTop);
  ctx.lineTo(maskLeft + maskWidth * 0.34, maskTop + maskHeight);
  ctx.lineTo(maskLeft + maskWidth * 0.28, maskTop + maskHeight);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  /* Radome seam and cool grey nose cone ----------------------------------- */
  const radomeY = zToY(-31.55);
  const radomeFill = ctx.createLinearGradient(0, radomeY, 0, height);
  radomeFill.addColorStop(0, "rgba(198,206,211,0.42)");
  radomeFill.addColorStop(1, "rgba(214,220,223,0.6)");
  ctx.fillStyle = radomeFill;
  ctx.fillRect(0, radomeY, width, height - radomeY);
  paintSeam(ctx, 0, radomeY, width, radomeY, 0.32, 2);

  /* Subtle grime around the gear bays and behind the engines -------------- */
  const sootBand = (
    zStart: number,
    zEnd: number,
    count: number,
    alpha: number,
    maxU: number,
  ) => {
    for (let i = 0; i < count; i += 1) {
      const side = random() < 0.5 ? 0 : 1;
      const u = random() * maxU;
      const x = side === 0 ? u * width : width - u * width;
      const z = zStart + random() * (zEnd - zStart);
      const len = 0.8 + random() * 3.2;
      paintGrimeStreak(
        ctx,
        x,
        zToY(z),
        zToY(Math.min(32.8, z + len)),
        1.2 + random() * 2,
        alpha * (0.4 + random() * 0.6),
      );
    }
  };
  sootBand(-3.8, 3.6, 42, 0.12, 0.14);
  sootBand(-26.2, -23.6, 24, 0.09, 0.11);
  sootBand(1.2, 4.6, 28, 0.1, 0.11);

  scatterMottle(ctx, width, height, random, 850, "rgba(255,255,255,0.03)", "rgba(72,84,94,0.024)");

  return finishCanvas(canvas, { srgb: true, repeatX: true });
}

/* -------------------------------------------------------------------------- */
/* Wings and stabilisers                                                      */
/* -------------------------------------------------------------------------- */

interface WingSkinOptions {
  withWinglet: boolean;
  seed: number;
  size: [number, number];
}

const A350_WING_SKIN: WingSkinOptions = {
  withWinglet: true,
  seed: 0xa35031,
  size: [1024, 512],
};

const A350_STABILISER_SKIN: WingSkinOptions = {
  withWinglet: false,
  seed: 0xa35042,
  size: [512, 256],
};

function createWingMap(options: WingSkinOptions): THREE.CanvasTexture | null {
  const [W, H] = options.size;
  const surface = createCanvas2D(W, H);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const k = W / 1024;
  const X = (u: number) => u * W;
  const Y = (v: number) => H * (1 - v);
  const mainEnd = options.withWinglet ? WINGLET_START : 1;
  const mainTop = Y(mainEnd);
  const mainBottom = Y(0);
  const random = seededRandom(options.seed);

  /* Painted composite skin: cool silver-white with subtle span variation -- */
  const span = ctx.createLinearGradient(0, H, 0, 0);
  span.addColorStop(0, "#BAC5CD");
  span.addColorStop(0.12, "#D3DBE0");
  span.addColorStop(0.46, "#DBE1E4");
  span.addColorStop(Math.max(0.5, mainEnd * 0.88), "#D1D9DE");
  span.addColorStop(1, "#CAD3D9");
  ctx.fillStyle = span;
  ctx.fillRect(0, 0, W, H);

  const chordShade = ctx.createLinearGradient(0, 0, W, 0);
  chordShade.addColorStop(0, "rgba(255,255,255,0.12)");
  chordShade.addColorStop(0.2, "rgba(255,255,255,0.02)");
  chordShade.addColorStop(0.66, "rgba(66,82,95,0.05)");
  chordShade.addColorStop(0.94, "rgba(46,58,68,0.16)");
  chordShade.addColorStop(1, "rgba(34,44,52,0.28)");
  ctx.fillStyle = chordShade;
  ctx.fillRect(0, 0, W, H);

  /* Navy blended winglet (sharklet) with gold livery bands ---------------- */
  if (options.withWinglet) {
    const navy = ctx.createLinearGradient(0, 0, 0, mainTop);
    navy.addColorStop(0, "#11304F");
    navy.addColorStop(0.55, NAVY);
    navy.addColorStop(1, "#06152B");
    ctx.fillStyle = navy;
    ctx.fillRect(0, 0, W, mainTop);

    const sheen = ctx.createLinearGradient(0, 0, W, mainTop);
    sheen.addColorStop(0, "rgba(110,160,205,0.24)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.03)");
    sheen.addColorStop(1, "rgba(0,0,0,0.24)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, mainTop);

    paintLightSeam(ctx, X(0.82), Math.max(2, mainTop * 0.1), X(0.82), mainTop, 0.14, 1.2 * k);
    ctx.strokeStyle = "rgba(150,182,214,0.16)";
    ctx.lineWidth = Math.max(0.8, 1.2 * k);
    ctx.beginPath();
    ctx.moveTo(0, mainTop * 0.44);
    ctx.lineTo(W, mainTop * 0.44);
    ctx.stroke();

    const bandY = mainTop - 6 * k;
    const bandGrad = ctx.createLinearGradient(0, 0, W, 0);
    bandGrad.addColorStop(0, "#9C7A35");
    bandGrad.addColorStop(0.35, GOLD_LIGHT);
    bandGrad.addColorStop(0.6, GOLD);
    bandGrad.addColorStop(1, "#96732F");
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, bandY, W, 6 * k);
    ctx.fillStyle = "rgba(255,244,208,0.6)";
    ctx.fillRect(0, bandY + 1.2 * k, W, 1.2 * k);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, mainTop * 0.7, W, 1.8 * k);
  }

  /* Bare-metal leading-edge strip ----------------------------------------- */
  const leX = X(0.036);
  const le = ctx.createLinearGradient(0, 0, leX, 0);
  le.addColorStop(0, "#8997A2");
  le.addColorStop(0.32, "#DBE3E8");
  le.addColorStop(0.62, "#B9C5CE");
  le.addColorStop(1, "#93A1AC");
  ctx.fillStyle = le;
  ctx.fillRect(0, mainTop, leX, mainBottom - mainTop);
  paintSeam(ctx, X(0.038), mainTop, X(0.038), mainBottom, 0.34, 1.4 * k);

  const top = mainTop + 4 * k;
  const bottom = mainBottom - 4 * k;

  /* Leading-edge slats */
  paintSeam(ctx, X(0.155), top, X(0.155), bottom, 0.26, 1.2 * k);
  for (const v of [0.05, 0.16, 0.27, 0.38, 0.49, 0.6, mainEnd - 0.03]) {
    paintSeam(ctx, X(0.038), Y(v), X(0.155), Y(v), 0.22, 1 * k);
  }

  /* Wing-box ribs and spar seams */
  for (const u of [0.28, 0.42, 0.56, 0.7]) {
    paintSeam(ctx, X(u), top, X(u), bottom, 0.1, 1 * k);
  }
  for (const v of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) {
    if (v < mainEnd - 0.04) {
      paintSeam(ctx, X(0.16), Y(v), X(0.765), Y(v), 0.085, 1 * k);
    }
  }

  /* Trailing-edge flaps and ailerons */
  paintSeam(ctx, X(0.765), top, X(0.765), bottom, 0.3, 1.4 * k);
  const teBreaks = options.withWinglet
    ? [0.03, 0.19, 0.24, 0.42, 0.47, 0.6, 0.64, mainEnd - 0.015]
    : [0.04, 0.32, 0.36, 0.68, 0.72, 0.97];
  for (const v of teBreaks) {
    paintSeam(ctx, X(0.765), Y(v), W, Y(v), 0.28, 1.2 * k);
  }
  const flapSeamEnd = options.withWinglet ? 0.47 : 0.72;
  paintSeam(ctx, X(0.865), Y(0.03), X(0.865), Y(flapSeamEnd), 0.22, 1 * k);

  /* Spoiler panels */
  const spoilerEnd = options.withWinglet ? 0.56 : 0.62;
  const spoilerCount = options.withWinglet ? 5 : 4;
  ctx.strokeStyle = "rgba(42,56,68,0.16)";
  ctx.lineWidth = Math.max(0.8, 1 * k);
  for (let i = 0; i < spoilerCount; i += 1) {
    const v0 = 0.06 + i * 0.098;
    const v1 = v0 + 0.09;
    if (v1 > spoilerEnd) break;
    ctx.strokeRect(X(0.55), Y(v1), X(0.2), Y(v0) - Y(v1));
  }

  /* Rivet rows */
  const rivetSpacing = 7 * k;
  const rivetRadius = 0.55 * k;
  for (const u of [0.28, 0.42, 0.56, 0.765, 0.865]) {
    paintRivets(
      ctx,
      X(u) + 2.2 * k,
      top + 2 * k,
      X(u) + 2.2 * k,
      bottom - 2 * k,
      rivetSpacing,
      rivetRadius,
      0.16,
    );
  }
  paintRivets(
    ctx,
    X(0.02),
    top + 2 * k,
    X(0.02),
    bottom - 2 * k,
    rivetSpacing,
    rivetRadius,
    0.14,
  );
  for (const v of [0.04, 0.14, 0.24, 0.34, 0.44, 0.54]) {
    if (v < mainEnd - 0.03) {
      paintRivets(
        ctx,
        X(0.17),
        Y(v) + 2.2 * k,
        X(0.76),
        Y(v) + 2.2 * k,
        rivetSpacing,
        rivetRadius,
        0.13,
      );
    }
  }

  /* Grime along the trailing edge and the wing root */
  for (let i = 0; i < 28; i += 1) {
    const v = 0.02 + random() * (mainEnd - 0.05);
    const y = Y(v);
    const x0 = X(0.78 + random() * 0.1);
    paintChordStreak(ctx, x0, W, y, (1 + random() * 1.6) * k, 0.09 + random() * 0.08);
  }
  const rootGrime = ctx.createLinearGradient(0, H - 46 * k, 0, H);
  rootGrime.addColorStop(0, "rgba(56,70,82,0)");
  rootGrime.addColorStop(1, "rgba(56,70,82,0.17)");
  ctx.fillStyle = rootGrime;
  ctx.fillRect(0, H - 46 * k, W, 46 * k);

  scatterMottle(
    ctx,
    W,
    H,
    random,
    options.withWinglet ? 540 : 200,
    "rgba(255,255,255,0.03)",
    "rgba(64,78,90,0.026)",
  );
  return finishCanvas(canvas, { srgb: true });
}

function createWingDetailMap(options: WingSkinOptions): THREE.CanvasTexture | null {
  const [W, H] = options.size;
  const surface = createCanvas2D(W, H);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const k = W / 1024;
  const X = (u: number) => u * W;
  const Y = (v: number) => H * (1 - v);
  const mainEnd = options.withWinglet ? WINGLET_START : 1;
  const mainTop = Y(mainEnd);
  const mainBottom = Y(0);
  const random = seededRandom(options.seed ^ 0x5bd1);

  const image = ctx.createImageData(W, H);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const grain = random();
      const streak =
        Math.sin(x * 0.045 + y * 0.015) * 7 + Math.sin(y * 0.085 + x * 0.01) * 4;
      const rough = Math.round(Math.min(188, Math.max(94, 124 + grain * 26 + streak)));
      const metal = Math.round(10 + grain * 9);
      const offset = (y * W + x) * 4;
      image.data[offset] = 250;
      image.data[offset + 1] = rough;
      image.data[offset + 2] = metal;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  /* Bare-metal leading edge */
  ctx.fillStyle = "rgb(250,58,222)";
  ctx.fillRect(0, mainTop, X(0.036), mainBottom - mainTop);

  /* Smoother paint over the wing box */
  const polish = ctx.createLinearGradient(0, mainBottom, 0, mainTop);
  polish.addColorStop(0, "rgba(250,104,12,0.35)");
  polish.addColorStop(0.45, "rgba(250,96,12,0.2)");
  polish.addColorStop(0.8, "rgba(250,112,12,0.05)");
  polish.addColorStop(1, "rgba(250,112,12,0)");
  ctx.fillStyle = polish;
  ctx.fillRect(X(0.04), mainTop, X(0.72), mainBottom - mainTop);

  if (options.withWinglet) {
    ctx.fillStyle = "rgb(250,64,18)";
    ctx.fillRect(0, 0, W, mainTop);
    ctx.fillStyle = "rgb(250,82,20)";
    ctx.fillRect(0, mainTop - 6 * k, W, 6 * k);
  }

  ctx.strokeStyle = "rgba(250,188,10,0.62)";
  ctx.lineWidth = Math.max(0.8, 1.2 * k);
  ctx.beginPath();
  ctx.moveTo(X(0.038), mainTop);
  ctx.lineTo(X(0.038), mainBottom);
  ctx.moveTo(X(0.155), mainTop);
  ctx.lineTo(X(0.155), mainBottom);
  ctx.moveTo(X(0.765), mainTop);
  ctx.lineTo(X(0.765), mainBottom);
  ctx.moveTo(X(0.865), Y(0.03));
  ctx.lineTo(X(0.865), Y(options.withWinglet ? 0.47 : 0.72));
  ctx.stroke();

  ctx.strokeStyle = "rgba(250,172,8,0.34)";
  ctx.lineWidth = Math.max(0.6, 1 * k);
  ctx.beginPath();
  for (const u of [0.28, 0.42, 0.56, 0.7]) {
    ctx.moveTo(X(u), mainTop);
    ctx.lineTo(X(u), mainBottom);
  }
  ctx.stroke();

  const teGrime = ctx.createLinearGradient(X(0.72), 0, W, 0);
  teGrime.addColorStop(0, "rgba(250,178,8,0)");
  teGrime.addColorStop(1, "rgba(250,186,8,0.42)");
  ctx.fillStyle = teGrime;
  ctx.fillRect(X(0.72), mainTop, W - X(0.72), mainBottom - mainTop);

  for (let i = 0; i < 30; i += 1) {
    const v = 0.02 + random() * (mainEnd - 0.04);
    const y = Y(v);
    const x0 = X(0.76 + random() * 0.1);
    const grime = ctx.createLinearGradient(x0, 0, W, 0);
    grime.addColorStop(0, `rgba(250,190,6,${0.18 + random() * 0.16})`);
    grime.addColorStop(1, "rgba(250,190,6,0)");
    ctx.strokeStyle = grime;
    ctx.lineWidth = (1 + random() * 1.8) * k;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(W, y + (random() - 0.5) * 4 * k);
    ctx.stroke();
  }

  const rootRough = ctx.createLinearGradient(0, H - 50 * k, 0, H);
  rootRough.addColorStop(0, "rgba(250,176,6,0)");
  rootRough.addColorStop(1, "rgba(250,176,6,0.3)");
  ctx.fillStyle = rootRough;
  ctx.fillRect(0, H - 50 * k, W, 50 * k);

  return finishCanvas(canvas, { srgb: false });
}

/* -------------------------------------------------------------------------- */
/* Engine nacelle: seams and exhaust soot                                     */
/* -------------------------------------------------------------------------- */

function createNacelleMap(): THREE.CanvasTexture | null {
  const surface = createCanvas2D(512, 512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const W = canvas.width;
  const H = canvas.height;
  const random = seededRandom(0xa350e1);
  const Y = (v: number) => H * (1 - v);

  const base = ctx.createLinearGradient(0, H, 0, 0);
  base.addColorStop(0, "#EBE9E3");
  base.addColorStop(0.3, "#E2E0DA");
  base.addColorStop(0.7, "#D6D5D1");
  base.addColorStop(1, "#A9A7A3");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  for (const v of [0.15, 0.36, 0.58, 0.78]) {
    paintSeam(ctx, 0, Y(v), W, Y(v), 0.2, 1.3);
  }
  for (const u of [0.08, 0.33, 0.58, 0.83]) {
    paintSeam(ctx, u * W, Y(0.09), u * W, Y(0.86), 0.13, 1);
    paintRivets(ctx, u * W + 2, Y(0.86), u * W + 2, Y(0.09), 7, 0.6, 0.12);
  }

  const soot = ctx.createLinearGradient(0, 0, 0, H * 0.28);
  soot.addColorStop(0, "rgba(38,36,34,0.72)");
  soot.addColorStop(0.4, "rgba(46,43,40,0.34)");
  soot.addColorStop(1, "rgba(50,47,44,0)");
  ctx.fillStyle = soot;
  ctx.fillRect(0, 0, W, H * 0.28);
  for (let i = 0; i < 70; i += 1) {
    const x = random() * W;
    const len = H * (0.08 + random() * 0.24);
    const grime = ctx.createLinearGradient(0, 0, 0, len);
    grime.addColorStop(0, `rgba(34,32,31,${0.15 + random() * 0.22})`);
    grime.addColorStop(1, "rgba(34,32,31,0)");
    ctx.strokeStyle = grime;
    ctx.lineWidth = 1 + random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (random() - 0.5) * 6, len);
    ctx.stroke();
  }

  const inlet = ctx.createLinearGradient(0, H, 0, H * 0.9);
  inlet.addColorStop(0, "rgba(50,56,62,0.16)");
  inlet.addColorStop(1, "rgba(50,56,62,0)");
  ctx.fillStyle = inlet;
  ctx.fillRect(0, H * 0.9, W, H * 0.1);

  scatterMottle(ctx, W, H, random, 360, "rgba(255,255,255,0.03)", "rgba(60,60,58,0.03)");
  return finishCanvas(canvas, { srgb: true });
}

/* -------------------------------------------------------------------------- */
/* Tail fin: navy with an abstract gold bird                                  */
/* -------------------------------------------------------------------------- */

function createFinMap(): THREE.Texture | null {
  const surface = createCanvas2D(512, 1024);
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

  /* Rudder hinge and spanwise panel seams */
  paintLightSeam(ctx, width * 0.75, 8, width * 0.75, height - 20, 0.15, 1.3);
  paintLightRivets(ctx, width * 0.744, 20, width * 0.744, height - 30, 10, 0.8, 0.14);
  for (const v of [0.2, 0.4, 0.6, 0.8]) {
    paintLightSeam(ctx, 0, height * v, width, height * v, 0.06, 1);
  }

  const rootGold = ctx.createLinearGradient(0, 0, width, 0);
  rootGold.addColorStop(0, "#A9822F");
  rootGold.addColorStop(0.5, GOLD_LIGHT);
  rootGold.addColorStop(1, "#A9822F");
  ctx.fillStyle = rootGold;
  ctx.fillRect(0, height - 14, width, 7);
  ctx.fillStyle = "rgba(7,20,38,0.8)";
  ctx.fillRect(0, height - 16, width, 2);

  return finishCanvas(canvas, { srgb: true });
}

/* -------------------------------------------------------------------------- */
/* Paint roughness                                                            */
/* -------------------------------------------------------------------------- */

function createRoughnessMap(): THREE.Texture | null {
  const surface = createCanvas2D(512, 512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const random = seededRandom(0x350900);

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const grain = random();
      const streak =
        Math.sin(y * 0.11 + x * 0.017) * 5 +
        Math.sin(y * 0.37) * 2.5 +
        Math.sin(x * 0.1) * 3;
      const value = Math.round(Math.min(188, Math.max(92, 120 + grain * 30 + streak)));
      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  for (let i = 0; i < 24; i += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const len = 24 + random() * 110;
    const dark = random() < 0.5;
    const gradient = ctx.createLinearGradient(x, y, x, y + len);
    gradient.addColorStop(0, dark ? "rgba(82,82,82,0)" : "rgba(202,202,202,0)");
    gradient.addColorStop(0.4, dark ? "rgba(82,82,82,0.3)" : "rgba(202,202,202,0.28)");
    gradient.addColorStop(1, dark ? "rgba(82,82,82,0)" : "rgba(202,202,202,0)");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2 + random() * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - 0.5) * 6, y + len);
    ctx.stroke();
  }

  return finishCanvas(canvas, { srgb: false, repeatX: true });
}

/* -------------------------------------------------------------------------- */
/* Public, cached accessors                                                   */
/* -------------------------------------------------------------------------- */

function cachedTexture(key: string, create: () => THREE.Texture | null): THREE.Texture | null {
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = create();
  if (texture) cache.set(key, texture);
  return texture;
}

export function getA350FuselageMap(): THREE.Texture | null {
  return cachedTexture("a350-fuselage-map", createFuselageMap);
}

export function getA350WingMap(): THREE.Texture | null {
  return cachedTexture("a350-wing-map", () => createWingMap(A350_WING_SKIN));
}

export function getA350WingDetailMap(): THREE.Texture | null {
  return cachedTexture("a350-wing-detail", () => createWingDetailMap(A350_WING_SKIN));
}

export function getA350StabilizerMap(): THREE.Texture | null {
  return cachedTexture("a350-stabiliser-map", () => createWingMap(A350_STABILISER_SKIN));
}

export function getA350StabilizerDetailMap(): THREE.Texture | null {
  return cachedTexture("a350-stabiliser-detail", () => createWingDetailMap(A350_STABILISER_SKIN));
}

export function getA350FinMap(): THREE.Texture | null {
  return cachedTexture("a350-fin-map", createFinMap);
}

export function getA350RoughnessMap(): THREE.Texture | null {
  return cachedTexture("a350-roughness-map", createRoughnessMap);
}

export function getA350NacelleMap(): THREE.Texture | null {
  return cachedTexture("a350-nacelle-map", createNacelleMap);
}
