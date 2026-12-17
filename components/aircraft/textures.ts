"use client";

import * as THREE from "three";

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

/**
 * Procedural livery textures for the 737. Everything is drawn on a <canvas> at
 * runtime and cached at module scope — no network requests, no binary assets.
 *
 * UV convention for the fuselage shell:
 *   u = (PI - phi) / 2PI   (phi = 0 at the roof, +PI/2 starboard, PI at the belly)
 *   v = (z - noseZ) / length
 * The canvas therefore runs nose -> tail from bottom to top. u = 0 / 1 is the
 * belly centreline and u = 0.5 is the crown, so the wrap is seamless.
 *
 * Wing / stabiliser UVs are u = chord fraction (0 leading edge, 1 trailing edge)
 * and v = span fraction (0 root, 1 tip). Livery maps are sRGB; the wing detail
 * texture packs roughness in green and metalness in blue (ORM style).
 */

const NOSE_Z = -19.75;
const TAIL_Z = 19.75;
const LENGTH = TAIL_Z - NOSE_Z;

const IVORY = "#E6E1D6";
const NAVY = "#0A1B33";
const GOLD = "#C9A24D";
const GOLD_LIGHT = "#F2D493";

/* Winglet starts at station 16 of 24 (v = 16/23) in Wings.tsx. */
const WINGLET_START = 16 / 23;

const cache = new Map<string, THREE.Texture>();

/* -------------------------------------------------------------------------- */
/* Fuselage livery                                                            */
/* -------------------------------------------------------------------------- */

function createFuselageMap(): THREE.CanvasTexture | null {
  const surface = createCanvas2D(1024, 2048);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const W = canvas.width;
  const H = canvas.height;
  const random = seededRandom(0x51a7b3);
  const zToY = (z: number) => H * (1 - (z - NOSE_Z) / LENGTH);

  /* Base paint ------------------------------------------------------------- */
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, W, H);

  const lengthShade = ctx.createLinearGradient(0, 0, 0, H);
  lengthShade.addColorStop(0, "rgba(16,32,50,0.06)");
  lengthShade.addColorStop(0.3, "rgba(255,255,255,0)");
  lengthShade.addColorStop(0.72, "rgba(255,255,255,0.04)");
  lengthShade.addColorStop(1, "rgba(255,255,255,0.02)");
  ctx.fillStyle = lengthShade;
  ctx.fillRect(0, 0, W, H);

  const crown = ctx.createLinearGradient(0, 0, W, 0);
  crown.addColorStop(0, "rgba(255,255,255,0)");
  crown.addColorStop(0.5, "rgba(255,255,255,0.05)");
  crown.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = crown;
  ctx.fillRect(0, 0, W, H);

  /* Frame / panel seams and rivet rows ------------------------------------- */
  for (let z = -19.05; z < 19.35; z += 0.61) {
    paintSeam(ctx, 0, zToY(z), W, zToY(z), 0.15, 1.1);
  }
  const longitudinal = [0.085, 0.155, 0.335, 0.5, 0.665, 0.845, 0.915];
  for (const u of longitudinal) {
    paintSeam(ctx, u * W, zToY(-19.15), u * W, zToY(19.3), 0.12, 1);
    paintRivets(ctx, u * W + 2.4, zToY(-19.05), u * W + 2.4, zToY(19.2), 9, 0.55, 0.1);
  }

  /* Cool grey belly with a darker keel ------------------------------------- */
  const bellyStarboard = ctx.createLinearGradient(0, 0, W * 0.2, 0);
  bellyStarboard.addColorStop(0, "#A6B3BD");
  bellyStarboard.addColorStop(0.3, "#BCC8D0");
  bellyStarboard.addColorStop(0.68, "#D2DADE");
  bellyStarboard.addColorStop(1, "rgba(210,218,222,0)");
  ctx.fillStyle = bellyStarboard;
  ctx.fillRect(0, 0, W * 0.2, H);

  const bellyPort = ctx.createLinearGradient(W, 0, W * 0.8, 0);
  bellyPort.addColorStop(0, "#A6B3BD");
  bellyPort.addColorStop(0.3, "#BCC8D0");
  bellyPort.addColorStop(0.68, "#D2DADE");
  bellyPort.addColorStop(1, "rgba(210,218,222,0)");
  ctx.fillStyle = bellyPort;
  ctx.fillRect(W * 0.8, 0, W * 0.2, H);

  const keelStarboard = ctx.createLinearGradient(0, 0, W * 0.07, 0);
  keelStarboard.addColorStop(0, "rgba(52,63,72,0.22)");
  keelStarboard.addColorStop(1, "rgba(52,63,72,0)");
  ctx.fillStyle = keelStarboard;
  ctx.fillRect(0, 0, W * 0.07, H);

  const keelPort = ctx.createLinearGradient(W, 0, W * 0.93, 0);
  keelPort.addColorStop(0, "rgba(52,63,72,0.22)");
  keelPort.addColorStop(1, "rgba(52,63,72,0)");
  ctx.fillStyle = keelPort;
  ctx.fillRect(W * 0.93, 0, W * 0.07, H);

  /* Navy tail with a curved forward edge ----------------------------------- */
  const tailBoundary = (u: number) => 12.55 + 2.45 * Math.abs(2 * u - 1);
  const tailPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= W; x += 8) {
      ctx.lineTo(x, zToY(tailBoundary(x / W)));
    }
    ctx.lineTo(W, 0);
    ctx.closePath();
  };
  tailPath();
  const navyFill = ctx.createLinearGradient(0, 0, 0, zToY(12.5));
  navyFill.addColorStop(0, "#0E2A49");
  navyFill.addColorStop(0.45, "#0A1B33");
  navyFill.addColorStop(1, "#071426");
  ctx.fillStyle = navyFill;
  ctx.fill();

  ctx.save();
  tailPath();
  ctx.clip();
  const navySheen = ctx.createLinearGradient(0, 0, W, 0);
  navySheen.addColorStop(0, "rgba(0,0,0,0.16)");
  navySheen.addColorStop(0.36, "rgba(96,142,188,0.09)");
  navySheen.addColorStop(0.5, "rgba(96,142,188,0.16)");
  navySheen.addColorStop(0.64, "rgba(96,142,188,0.09)");
  navySheen.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = navySheen;
  ctx.fillRect(0, 0, W, H);

  for (let z = 12.8; z < 19.3; z += 0.61) {
    paintLightSeam(ctx, 0, zToY(z), W, zToY(z), 0.07, 1);
  }
  for (const u of [0.25, 0.5, 0.75]) {
    paintLightSeam(ctx, u * W, 0, u * W, zToY(12.8), 0.05, 1);
  }
  /* APU / tail-cone soot */
  const apuSoot = ctx.createLinearGradient(0, 0, 0, zToY(18.25));
  apuSoot.addColorStop(0, "rgba(2,6,10,0.62)");
  apuSoot.addColorStop(0.35, "rgba(4,8,12,0.28)");
  apuSoot.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = apuSoot;
  ctx.fillRect(0, 0, W, zToY(18.25));
  ctx.restore();

  /* Gold pinstripe following the tail sweep -------------------------------- */
  const goldEdge = ctx.createLinearGradient(0, 0, W, 0);
  goldEdge.addColorStop(0, "#B58D3E");
  goldEdge.addColorStop(0.5, GOLD_LIGHT);
  goldEdge.addColorStop(1, "#B58D3E");
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const y = zToY(tailBoundary(x / W));
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = goldEdge;
  ctx.lineWidth = 4;
  ctx.stroke();

  /* Gold cheatline running nose to tail ------------------------------------ */
  const drawCheatline = (centerX: number) => {
    const yTop = zToY(19.45);
    const yBottom = zToY(-18.72);
    const half = 6.5;
    const fill = ctx.createLinearGradient(centerX - half, 0, centerX + half, 0);
    fill.addColorStop(0, "#7E5F23");
    fill.addColorStop(0.2, "#C79E45");
    fill.addColorStop(0.44, "#F4DA95");
    fill.addColorStop(0.62, "#CFA64E");
    fill.addColorStop(0.86, "#9B762E");
    fill.addColorStop(1, "#6C4F1B");
    ctx.fillStyle = fill;
    ctx.fillRect(centerX - half, yTop, half * 2, yBottom - yTop);
    ctx.fillStyle = "rgba(7,19,36,0.9)";
    ctx.fillRect(centerX - half - 1.2, yTop, 1.2, yBottom - yTop);
    ctx.fillRect(centerX + half, yTop, 1.2, yBottom - yTop);
    ctx.fillStyle = "rgba(255,246,214,0.72)";
    ctx.fillRect(centerX - half * 0.24, yTop, 1.6, yBottom - yTop);
  };

  /* Cabin windows ---------------------------------------------------------- */
  const doors = [
    { z: -12.9, width: 0.95 },
    { z: 8.25, width: 0.95 },
    { z: -2.5, width: 0.5 },
    { z: -1.6, width: 0.5 },
  ];
  const nearDoor = (z: number) =>
    doors.some((door) => Math.abs(z - door.z) < door.width / 2 + 0.18);

  for (const u of [0.25, 0.75]) {
    const cx = u * W;
    for (let z = -12.1; z <= 7.5; z += 0.53) {
      if (nearDoor(z)) continue;
      const cy = zToY(z);
      ctx.fillStyle = "rgba(92,105,115,0.55)";
      roundedRect(ctx, cx - 13.5, cy - 7.5, 27, 15, 6);
      ctx.fill();
      ctx.fillStyle = "#16222B";
      roundedRect(ctx, cx - 11.5, cy - 6.3, 23, 12.6, 5);
      ctx.fill();
      const glint = ctx.createLinearGradient(cx - 11, cy - 6, cx + 11, cy + 6);
      glint.addColorStop(0, "rgba(188,220,240,0.7)");
      glint.addColorStop(0.36, "rgba(104,142,166,0.26)");
      glint.addColorStop(1, "rgba(9,20,30,0)");
      ctx.fillStyle = glint;
      roundedRect(ctx, cx - 10.5, cy - 5.4, 21, 10.8, 4.5);
      ctx.fill();
    }
  }

  /* Passenger doors + overwing exits -------------------------------------- */
  const drawDoor = (side: "port" | "starboard", z: number, width: number, main: boolean) => {
    const uLeft = main ? (side === "starboard" ? 0.171 : 0.666) : side === "starboard" ? 0.205 : 0.705;
    const uRight = main ? (side === "starboard" ? 0.334 : 0.829) : side === "starboard" ? 0.295 : 0.795;
    const x = uLeft * W;
    const w = (uRight - uLeft) * W;
    const y = zToY(z + width / 2);
    const h = zToY(z - width / 2) - y;

    ctx.fillStyle = "rgba(230,225,214,0.97)";
    roundedRect(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = "rgba(104,117,127,0.9)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.62)";
    ctx.lineWidth = 1;
    roundedRect(ctx, x + 3, y + 3, w - 6, h - 6, 7);
    ctx.stroke();

    /* Door porthole, set higher than the cabin windows */
    const wx = side === "starboard" ? 0.302 * W : 0.698 * W;
    const wy = zToY(z);
    ctx.fillStyle = "#16232D";
    roundedRect(ctx, wx - 8, wy - 7, 16, 14, 6);
    ctx.fill();

    if (main) {
      ctx.strokeStyle = "rgba(120,133,143,0.65)";
      ctx.lineWidth = 1.5;
      const gx = side === "starboard" ? 0.258 * W : 0.742 * W;
      ctx.beginPath();
      ctx.moveTo(gx, y + 14);
      ctx.lineTo(gx, y + h - 14);
      ctx.stroke();
    }
  };

  for (const side of ["port", "starboard"] as const) {
    for (const door of doors) {
      drawDoor(side, door.z, door.width, door.z !== -2.5 && door.z !== -1.6);
    }
  }

  /* Cheatline last so it continues across the doors, as on a real airframe. */
  drawCheatline(0.216 * W);
  drawCheatline(0.784 * W);

  /* Registration near the tail -------------------------------------------- */
  const drawRegistration = (x: number, z: number) => {
    ctx.save();
    ctx.translate(x, zToY(z));
    ctx.rotate(x < W / 2 ? Math.PI / 2 : -Math.PI / 2);
    ctx.font = "700 30px ui-sans-serif, system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.fillText("9V-MBA", 1.5, 1.5);
    ctx.fillStyle = "#F1ECE2";
    ctx.fillText("9V-MBA", 0, 0);
    ctx.restore();
  };
  drawRegistration(0.25 * W, 15.4);
  drawRegistration(0.75 * W, 15.4);

  /* Abstract wordmark above the windows ----------------------------------- */
  const drawWordmark = (x: number, z: number) => {
    ctx.save();
    ctx.translate(x, zToY(z));
    ctx.rotate(x < W / 2 ? Math.PI / 2 : -Math.PI / 2);
    ctx.font = "600 17px ui-sans-serif, system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(10,27,51,0.86)";
    ctx.fillText("S I L V E R K R I S", 0, 0);
    ctx.restore();
  };
  drawWordmark(0.3 * W, -9.4);
  drawWordmark(0.7 * W, -9.4);

  /* Cockpit glazing with sky reflections ---------------------------------- */
  const cockpitY = zToY(-17.0);
  const cockpitH = zToY(-18.55) - cockpitY;
  ctx.fillStyle = "#0B141C";
  roundedRect(ctx, 0.352 * W, cockpitY + 2, 0.296 * W, cockpitH - 4, 14);
  ctx.fill();

  ctx.save();
  roundedRect(ctx, 0.355 * W, cockpitY + 4, 0.29 * W, cockpitH - 8, 12);
  ctx.clip();
  const glassGrad = ctx.createLinearGradient(0, cockpitY, 0, cockpitY + cockpitH);
  glassGrad.addColorStop(0, "#29475E");
  glassGrad.addColorStop(0.35, "#132A3A");
  glassGrad.addColorStop(1, "#060F18");
  ctx.fillStyle = glassGrad;
  ctx.fillRect(0.35 * W, cockpitY, 0.3 * W, cockpitH);

  const glassGlint = ctx.createLinearGradient(
    0.37 * W,
    cockpitY,
    0.56 * W,
    cockpitY + cockpitH,
  );
  glassGlint.addColorStop(0, "rgba(176,212,236,0.62)");
  glassGlint.addColorStop(0.32, "rgba(104,148,178,0.24)");
  glassGlint.addColorStop(0.62, "rgba(30,62,86,0.05)");
  glassGlint.addColorStop(1, "rgba(5,14,22,0)");
  ctx.fillStyle = glassGlint;
  ctx.fillRect(0.35 * W, cockpitY, 0.3 * W, cockpitH);

  ctx.fillStyle = "rgba(205,229,244,0.26)";
  ctx.beginPath();
  ctx.moveTo(0.425 * W, cockpitY + cockpitH);
  ctx.lineTo(0.475 * W, cockpitY + cockpitH);
  ctx.lineTo(0.525 * W, cockpitY);
  ctx.lineTo(0.485 * W, cockpitY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(205,229,244,0.14)";
  ctx.beginPath();
  ctx.moveTo(0.5 * W, cockpitY + cockpitH);
  ctx.lineTo(0.525 * W, cockpitY + cockpitH);
  ctx.lineTo(0.565 * W, cockpitY);
  ctx.lineTo(0.545 * W, cockpitY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(232,228,218,0.9)";
  ctx.lineWidth = 3.2;
  for (const u of [0.415, 0.5, 0.585]) {
    ctx.beginPath();
    ctx.moveTo(u * W, cockpitY + 6);
    ctx.lineTo(u * W, cockpitY + cockpitH - 6);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(12,22,30,0.55)";
  ctx.lineWidth = 1.2;
  roundedRect(ctx, 0.352 * W, cockpitY + 2, 0.296 * W, cockpitH - 4, 14);
  ctx.stroke();

  /* Anti-glare nose panel in front of the windshield ----------------------- */
  const agWindshieldY = zToY(-18.58);
  const agNoseY = zToY(-19.08);
  const drawAntiGlare = () => {
    ctx.beginPath();
    ctx.moveTo(0.392 * W, agWindshieldY);
    ctx.lineTo(0.608 * W, agWindshieldY);
    ctx.lineTo(0.55 * W, agNoseY);
    ctx.lineTo(0.45 * W, agNoseY);
    ctx.closePath();
  };
  drawAntiGlare();
  ctx.fillStyle = "#1C242B";
  ctx.fill();
  drawAntiGlare();
  const agSheen = ctx.createLinearGradient(0.44 * W, agNoseY, 0.56 * W, agWindshieldY);
  agSheen.addColorStop(0, "rgba(130,150,166,0.2)");
  agSheen.addColorStop(0.55, "rgba(50,62,72,0.05)");
  agSheen.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = agSheen;
  ctx.fill();

  /* Radome ---------------------------------------------------------------- */
  const radomeTop = zToY(-19.35);
  const radomeGrad = ctx.createLinearGradient(0, radomeTop, 0, H);
  radomeGrad.addColorStop(0, "#D9DCDA");
  radomeGrad.addColorStop(1, "#CDD2D2");
  ctx.fillStyle = radomeGrad;
  ctx.fillRect(0, radomeTop, W, H - radomeTop);
  paintSeam(ctx, 0, radomeTop, W, radomeTop, 0.3, 2);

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
      const x = side === 0 ? u * W : W - u * W;
      const z = zStart + random() * (zEnd - zStart);
      const len = 0.5 + random() * 2.4;
      paintGrimeStreak(
        ctx,
        x,
        zToY(z),
        zToY(Math.min(19.0, z + len)),
        1 + random() * 1.8,
        alpha * (0.4 + random() * 0.6),
      );
    }
  };
  sootBand(-2.4, 3.8, 34, 0.12, 0.15);
  sootBand(-14.4, -12.2, 22, 0.09, 0.12);
  sootBand(-0.4, 2.8, 26, 0.1, 0.12);

  /* Very light paint mottling --------------------------------------------- */
  scatterMottle(ctx, W, H, random, 900, "rgba(255,255,255,0.03)", "rgba(80,86,92,0.022)");

  return finishCanvas(canvas, { srgb: true, repeatX: true });
}

/* -------------------------------------------------------------------------- */
/* Paint roughness                                                            */
/* -------------------------------------------------------------------------- */

function createRoughnessMap(): THREE.CanvasTexture | null {
  const surface = createCanvas2D(512, 512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const W = canvas.width;
  const H = canvas.height;
  const image = ctx.createImageData(W, H);
  const random = seededRandom(0x2f61c9);

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const grain = random();
      const streak =
        Math.sin(y * 0.085 + x * 0.021) * 6 +
        Math.sin(y * 0.31 + x * 0.05) * 2.5 +
        Math.sin(x * 0.12) * 3;
      const value = Math.round(Math.min(190, Math.max(92, 122 + grain * 30 + streak)));
      const i = (y * W + x) * 4;
      image.data[i] = value;
      image.data[i + 1] = value;
      image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  /* A few polished / weathered streaks along the fuselage */
  for (let i = 0; i < 26; i += 1) {
    const x = random() * W;
    const y = random() * H;
    const len = 20 + random() * 120;
    const dark = random() < 0.5;
    const gradient = ctx.createLinearGradient(x, y, x, y + len);
    gradient.addColorStop(0, dark ? "rgba(82,82,82,0)" : "rgba(202,202,202,0)");
    gradient.addColorStop(0.4, dark ? "rgba(82,82,82,0.32)" : "rgba(202,202,202,0.3)");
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
/* Tail fin: navy with an abstract gold bird                                  */
/* -------------------------------------------------------------------------- */

function drawBirdMark(ctx: CanvasRenderingContext2D): void {
  const cx = 256;
  const cy = 348;
  const scale = 1.32;
  const grad = ctx.createLinearGradient(cx, cy - 170 * scale, cx, cy + 180 * scale);
  grad.addColorStop(0, "#F8E4B1");
  grad.addColorStop(0.42, GOLD_LIGHT);
  grad.addColorStop(0.72, GOLD);
  grad.addColorStop(1, "#A87D2D");

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = grad;

  /* Port wing */
  ctx.beginPath();
  ctx.moveTo(-5, 4);
  ctx.bezierCurveTo(-44, -14, -104, -50, -166, -104);
  ctx.bezierCurveTo(-124, -44, -96, 0, -62, 28);
  ctx.bezierCurveTo(-42, 44, -22, 44, -5, 32);
  ctx.closePath();
  ctx.fill();

  /* Starboard wing */
  ctx.beginPath();
  ctx.moveTo(5, 4);
  ctx.bezierCurveTo(44, -14, 104, -50, 166, -104);
  ctx.bezierCurveTo(124, -44, 96, 0, 62, 28);
  ctx.bezierCurveTo(42, 44, 22, 44, 5, 32);
  ctx.closePath();
  ctx.fill();

  /* Body */
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(15, -20, 15, 36, 0, 86);
  ctx.bezierCurveTo(-15, 36, -15, -20, 0, -58);
  ctx.closePath();
  ctx.fill();

  /* Tail feathers */
  ctx.beginPath();
  ctx.moveTo(-6, 62);
  ctx.quadraticCurveTo(-30, 86, -48, 118);
  ctx.quadraticCurveTo(-18, 106, -3, 86);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 62);
  ctx.quadraticCurveTo(30, 86, 48, 118);
  ctx.quadraticCurveTo(18, 106, 3, 86);
  ctx.closePath();
  ctx.fill();

  /* A couple of fine feather cuts for depth */
  ctx.strokeStyle = "rgba(60,40,10,0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-42, -2);
  ctx.quadraticCurveTo(-88, -36, -134, -78);
  ctx.moveTo(42, -2);
  ctx.quadraticCurveTo(88, -36, 134, -78);
  ctx.stroke();

  ctx.restore();
}

function createFinMap(): THREE.CanvasTexture | null {
  const surface = createCanvas2D(512, 768);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const W = canvas.width;
  const H = canvas.height;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#10304F");
  bg.addColorStop(0.35, NAVY);
  bg.addColorStop(1, "#06111F");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  /* Soft studio sheen across the fin */
  const sheen = ctx.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0, "rgba(96,146,196,0.18)");
  sheen.addColorStop(0.45, "rgba(96,146,196,0.02)");
  sheen.addColorStop(1, "rgba(0,0,0,0.2)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  drawBirdMark(ctx);

  /* Rudder hinge and spanwise panel seams over the paint */
  paintLightSeam(ctx, W * 0.74, 6, W * 0.74, H - 18, 0.15, 1.2);
  paintLightRivets(ctx, W * 0.735, 16, W * 0.735, H - 26, 9, 0.7, 0.14);
  for (const v of [0.24, 0.48, 0.72]) {
    paintLightSeam(ctx, 0, H * v, W, H * v, 0.06, 1);
  }
  const lowerHinge = ctx.createLinearGradient(0, H - 170, 0, H - 20);
  lowerHinge.addColorStop(0, "rgba(155,186,216,0)");
  lowerHinge.addColorStop(0.55, "rgba(155,186,216,0.07)");
  lowerHinge.addColorStop(1, "rgba(155,186,216,0)");
  ctx.fillStyle = lowerHinge;
  ctx.fillRect(W * 0.74, H - 170, W * 0.02, 150);

  /* Gold pinstripe along the fin root edge */
  const rootGold = ctx.createLinearGradient(0, 0, W, 0);
  rootGold.addColorStop(0, "#A9822F");
  rootGold.addColorStop(0.5, GOLD_LIGHT);
  rootGold.addColorStop(1, "#A9822F");
  ctx.fillStyle = rootGold;
  ctx.fillRect(0, H - 12, W, 6);
  ctx.fillStyle = "rgba(6,17,31,0.8)";
  ctx.fillRect(0, H - 14, W, 2);

  return finishCanvas(canvas, { srgb: true });
}

/* -------------------------------------------------------------------------- */
/* Wings and stabilisers                                                      */
/* -------------------------------------------------------------------------- */

interface WingSkinOptions {
  withWinglet: boolean;
  seed: number;
  size: [number, number];
}

const WING_SKIN: WingSkinOptions = {
  withWinglet: true,
  seed: 0x737a11,
  size: [1024, 512],
};

const STABILISER_SKIN: WingSkinOptions = {
  withWinglet: false,
  seed: 0x737b22,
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

  /* Painted skin: grey-white with a cooler root and dirtier tip ----------- */
  const span = ctx.createLinearGradient(0, H, 0, 0);
  span.addColorStop(0, "#BEC7CE");
  span.addColorStop(0.14, "#D5DCE0");
  span.addColorStop(0.48, "#DCE2E4");
  span.addColorStop(Math.max(0.5, mainEnd * 0.86), "#D2D9DE");
  span.addColorStop(1, "#CCD4D9");
  ctx.fillStyle = span;
  ctx.fillRect(0, 0, W, H);

  const chordShade = ctx.createLinearGradient(0, 0, W, 0);
  chordShade.addColorStop(0, "rgba(255,255,255,0.12)");
  chordShade.addColorStop(0.2, "rgba(255,255,255,0.02)");
  chordShade.addColorStop(0.66, "rgba(70,84,96,0.05)");
  chordShade.addColorStop(0.94, "rgba(48,58,68,0.16)");
  chordShade.addColorStop(1, "rgba(36,44,52,0.28)");
  ctx.fillStyle = chordShade;
  ctx.fillRect(0, 0, W, H);

  /* Navy blended winglet with gold livery bands ---------------------------- */
  if (options.withWinglet) {
    const navy = ctx.createLinearGradient(0, 0, 0, mainTop);
    navy.addColorStop(0, "#0F2B4A");
    navy.addColorStop(0.55, NAVY);
    navy.addColorStop(1, "#07162A");
    ctx.fillStyle = navy;
    ctx.fillRect(0, 0, W, mainTop);

    const sheen = ctx.createLinearGradient(0, 0, W, mainTop);
    sheen.addColorStop(0, "rgba(110,160,205,0.22)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.03)");
    sheen.addColorStop(1, "rgba(0,0,0,0.24)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, mainTop);

    paintLightSeam(ctx, X(0.8), Math.max(2, mainTop * 0.1), X(0.8), mainTop, 0.14, 1.2 * k);
    ctx.strokeStyle = "rgba(150,182,214,0.16)";
    ctx.lineWidth = Math.max(0.8, 1.2 * k);
    ctx.beginPath();
    ctx.moveTo(0, mainTop * 0.42);
    ctx.lineTo(W, mainTop * 0.42);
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

  /* Bare-metal leading-edge strip (colour + separate metalness map) ------- */
  const leX = X(0.038);
  const le = ctx.createLinearGradient(0, 0, leX, 0);
  le.addColorStop(0, "#8B98A3");
  le.addColorStop(0.32, "#DDE4E8");
  le.addColorStop(0.62, "#BCC7CF");
  le.addColorStop(1, "#95A2AC");
  ctx.fillStyle = le;
  ctx.fillRect(0, mainTop, leX, mainBottom - mainTop);
  paintSeam(ctx, X(0.04), mainTop, X(0.04), mainBottom, 0.34, 1.4 * k);

  const top = mainTop + 4 * k;
  const bottom = mainBottom - 4 * k;

  /* Leading-edge slat lines */
  paintSeam(ctx, X(0.155), top, X(0.155), bottom, 0.26, 1.2 * k);
  for (const v of [0.06, 0.19, 0.32, 0.45, 0.56, mainEnd - 0.035]) {
    paintSeam(ctx, X(0.04), Y(v), X(0.155), Y(v), 0.22, 1 * k);
  }

  /* Wing-box ribs and spanwise spar seams */
  for (const u of [0.3, 0.45, 0.6, 0.72]) {
    paintSeam(ctx, X(u), top, X(u), bottom, 0.1, 1 * k);
  }
  for (const v of [0.11, 0.22, 0.33, 0.44, 0.55]) {
    if (v < mainEnd - 0.04) {
      paintSeam(ctx, X(0.16), Y(v), X(0.765), Y(v), 0.085, 1 * k);
    }
  }

  /* Trailing-edge flaps and ailerons */
  paintSeam(ctx, X(0.765), top, X(0.765), bottom, 0.3, 1.4 * k);
  const teBreaks = options.withWinglet
    ? [0.03, 0.245, 0.28, 0.535, 0.565, mainEnd - 0.02]
    : [0.04, 0.32, 0.36, 0.68, 0.72, 0.97];
  for (const v of teBreaks) {
    paintSeam(ctx, X(0.765), Y(v), W, Y(v), 0.28, 1.2 * k);
  }
  const flapSeamEnd = options.withWinglet ? 0.535 : 0.72;
  paintSeam(ctx, X(0.865), Y(0.03), X(0.865), Y(flapSeamEnd), 0.22, 1 * k);

  /* Spoiler panel outlines */
  const spoilerEnd = options.withWinglet ? 0.46 : 0.62;
  ctx.strokeStyle = "rgba(42,56,68,0.16)";
  ctx.lineWidth = Math.max(0.8, 1 * k);
  for (let i = 0; i < 4; i += 1) {
    const v0 = 0.07 + i * 0.1;
    const v1 = v0 + 0.095;
    if (v1 > spoilerEnd) break;
    ctx.strokeRect(X(0.55), Y(v1), X(0.2), Y(v0) - Y(v1));
  }

  /* Rivet rows */
  const rivetSpacing = 7 * k;
  const rivetRadius = 0.55 * k;
  for (const u of [0.3, 0.45, 0.6, 0.765, 0.865]) {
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
    X(0.022),
    top + 2 * k,
    X(0.022),
    bottom - 2 * k,
    rivetSpacing,
    rivetRadius,
    0.14,
  );
  for (const v of [0.04, 0.16, 0.28, 0.4, 0.52]) {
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
  for (let i = 0; i < 26; i += 1) {
    const v = 0.02 + random() * (mainEnd - 0.05);
    const y = Y(v);
    const x0 = X(0.78 + random() * 0.1);
    paintChordStreak(ctx, x0, W, y, (1 + random() * 1.6) * k, 0.09 + random() * 0.08);
  }
  const rootGrime = ctx.createLinearGradient(0, H - 46 * k, 0, H);
  rootGrime.addColorStop(0, "rgba(58,70,80,0)");
  rootGrime.addColorStop(1, "rgba(58,70,80,0.16)");
  ctx.fillStyle = rootGrime;
  ctx.fillRect(0, H - 46 * k, W, 46 * k);

  scatterMottle(
    ctx,
    W,
    H,
    random,
    options.withWinglet ? 520 : 200,
    "rgba(255,255,255,0.03)",
    "rgba(68,80,90,0.026)",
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

  /* Base ORM: R unused, G roughness ~0.5, B metalness ~0.05 */
  const image = ctx.createImageData(W, H);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const grain = random();
      const streak =
        Math.sin(x * 0.045 + y * 0.015) * 7 + Math.sin(y * 0.085 + x * 0.01) * 4;
      const rough = Math.round(Math.min(190, Math.max(96, 126 + grain * 26 + streak)));
      const metal = Math.round(10 + grain * 9);
      const offset = (y * W + x) * 4;
      image.data[offset] = 250;
      image.data[offset + 1] = rough;
      image.data[offset + 2] = metal;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  /* Bare-metal leading edge: low roughness, high metalness */
  ctx.fillStyle = "rgb(250,58,222)";
  ctx.fillRect(0, mainTop, X(0.038), mainBottom - mainTop);

  /* Slightly smoother paint along the wing box high point */
  const polish = ctx.createLinearGradient(0, mainBottom, 0, mainTop);
  polish.addColorStop(0, "rgba(250,104,12,0.35)");
  polish.addColorStop(0.45, "rgba(250,96,12,0.2)");
  polish.addColorStop(0.8, "rgba(250,112,12,0.05)");
  polish.addColorStop(1, "rgba(250,112,12,0)");
  ctx.fillStyle = polish;
  ctx.fillRect(X(0.04), mainTop, X(0.72), mainBottom - mainTop);

  if (options.withWinglet) {
    /* Navy winglet paint is glossier and less metallic */
    ctx.fillStyle = "rgb(250,64,18)";
    ctx.fillRect(0, 0, W, mainTop);
    ctx.fillStyle = "rgb(250,82,20)";
    ctx.fillRect(0, mainTop - 6 * k, W, 6 * k);
  }

  /* Seams collect dirt: slightly rougher */
  ctx.strokeStyle = "rgba(250,188,10,0.62)";
  ctx.lineWidth = Math.max(0.8, 1.2 * k);
  ctx.beginPath();
  ctx.moveTo(X(0.04), mainTop);
  ctx.lineTo(X(0.04), mainBottom);
  ctx.moveTo(X(0.155), mainTop);
  ctx.lineTo(X(0.155), mainBottom);
  ctx.moveTo(X(0.765), mainTop);
  ctx.lineTo(X(0.765), mainBottom);
  ctx.moveTo(X(0.865), Y(0.03));
  ctx.lineTo(X(0.865), Y(options.withWinglet ? 0.535 : 0.72));
  ctx.stroke();

  ctx.strokeStyle = "rgba(250,172,8,0.34)";
  ctx.lineWidth = Math.max(0.6, 1 * k);
  ctx.beginPath();
  for (const u of [0.3, 0.45, 0.6, 0.72]) {
    ctx.moveTo(X(u), mainTop);
    ctx.lineTo(X(u), mainBottom);
  }
  ctx.stroke();

  /* Rough trailing-edge grime and root wear */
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
/* Engine nacelle: panel seams and exhaust soot                               */
/* -------------------------------------------------------------------------- */

function createNacelleMap(): THREE.CanvasTexture | null {
  const surface = createCanvas2D(512, 512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const W = canvas.width;
  const H = canvas.height;
  const random = seededRandom(0x9ac317);
  const Y = (v: number) => H * (1 - v);

  const base = ctx.createLinearGradient(0, H, 0, 0);
  base.addColorStop(0, "#E9E5DC");
  base.addColorStop(0.3, "#E0DCD2");
  base.addColorStop(0.7, "#D4D0C8");
  base.addColorStop(1, "#A79F96");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  /* Circumferential panel seams */
  for (const v of [0.16, 0.38, 0.6, 0.79]) {
    paintSeam(ctx, 0, Y(v), W, Y(v), 0.2, 1.3);
  }
  /* Longitudinal seams with rivet rows */
  for (const u of [0.08, 0.33, 0.58, 0.83]) {
    paintSeam(ctx, u * W, Y(0.09), u * W, Y(0.86), 0.13, 1);
    paintRivets(ctx, u * W + 2, Y(0.86), u * W + 2, Y(0.09), 7, 0.6, 0.12);
  }

  /* Exhaust soot on the aft end (v -> 1, canvas top) */
  const soot = ctx.createLinearGradient(0, 0, 0, H * 0.28);
  soot.addColorStop(0, "rgba(38,35,32,0.72)");
  soot.addColorStop(0.4, "rgba(46,42,38,0.34)");
  soot.addColorStop(1, "rgba(50,46,42,0)");
  ctx.fillStyle = soot;
  ctx.fillRect(0, 0, W, H * 0.28);
  for (let i = 0; i < 70; i += 1) {
    const x = random() * W;
    const len = H * (0.08 + random() * 0.24);
    const grime = ctx.createLinearGradient(0, 0, 0, len);
    grime.addColorStop(0, `rgba(34,32,30,${0.15 + random() * 0.22})`);
    grime.addColorStop(1, "rgba(34,32,30,0)");
    ctx.strokeStyle = grime;
    ctx.lineWidth = 1 + random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (random() - 0.5) * 6, len);
    ctx.stroke();
  }

  /* Grime ring at the inlet (v -> 0, canvas bottom) */
  const inlet = ctx.createLinearGradient(0, H, 0, H * 0.9);
  inlet.addColorStop(0, "rgba(52,58,64,0.16)");
  inlet.addColorStop(1, "rgba(52,58,64,0)");
  ctx.fillStyle = inlet;
  ctx.fillRect(0, H * 0.9, W, H * 0.1);

  scatterMottle(ctx, W, H, random, 360, "rgba(255,255,255,0.03)", "rgba(60,58,54,0.03)");
  return finishCanvas(canvas, { srgb: true });
}

/* -------------------------------------------------------------------------- */
/* Public, cached accessors                                                   */
/* -------------------------------------------------------------------------- */

function cachedTexture(key: string, create: () => THREE.CanvasTexture | null): THREE.Texture | null {
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = create();
  if (texture) cache.set(key, texture);
  return texture;
}

export function getFuselageMap(): THREE.Texture | null {
  return cachedTexture("fuselage-map", createFuselageMap);
}

export function getFuselageRoughness(): THREE.Texture | null {
  return cachedTexture("fuselage-roughness", createRoughnessMap);
}

export function getFinMap(): THREE.Texture | null {
  return cachedTexture("fin-map", createFinMap);
}

export function getWingMap(): THREE.Texture | null {
  return cachedTexture("wing-map", () => createWingMap(WING_SKIN));
}

export function getWingDetailMap(): THREE.Texture | null {
  return cachedTexture("wing-detail", () => createWingDetailMap(WING_SKIN));
}

export function getStabilizerMap(): THREE.Texture | null {
  return cachedTexture("stabiliser-map", () => createWingMap(STABILISER_SKIN));
}

export function getStabilizerDetailMap(): THREE.Texture | null {
  return cachedTexture("stabiliser-detail", () => createWingDetailMap(STABILISER_SKIN));
}

export function getNacelleMap(): THREE.Texture | null {
  return cachedTexture("nacelle-map", createNacelleMap);
}
