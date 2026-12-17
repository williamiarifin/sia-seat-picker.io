"use client";

import * as THREE from "three";

import type { CabinClass } from "@/lib/types";
import { box, mergeParts, place } from "./builders";

export interface SeatParts {
  upholstery: THREE.BufferGeometry;
  frame: THREE.BufferGeometry;
  accent: THREE.BufferGeometry;
}

const RECLINE: Record<CabinClass, number> = {
  first: 0.16,
  business: 0.15,
  economy: 0.12,
};

interface PillowOptions {
  /** Perimeter segments around the rounded plan (triangles = 6 × segments). */
  segments?: number;
  /** Superellipse exponent: 2 = ellipse, higher = squarer rounded rectangle. */
  exponent?: number;
  /** Fraction of the half extents rounded off on the back and front rims. */
  soft?: number;
  /** How far the front face domes outward, metres. */
  crown?: number;
  /** Width change from bottom to top of the local Y axis. */
  taper?: number;
  /** Skip the flat back cap when it is buried in a shell. */
  openBack?: boolean;
}

interface TiltFrame {
  y: number;
  z: number;
  tilt: number;
}

/**
 * World position of a point given in a tilted seat-back frame:
 * dy = up along the back, dz = aft (out of the back), x = lateral.
 */
function framePoint(
  frame: TiltFrame,
  dy: number,
  dz: number,
  x = 0,
): [number, number, number] {
  const c = Math.cos(frame.tilt);
  const s = Math.sin(frame.tilt);
  return [x, frame.y + dy * c - dz * s, frame.z + dy * s + dz * c];
}

/**
 * Low-poly domed cushion/shell: three superellipse rings (rounded back rim,
 * widest mid ring, rounded front rim) bridged into a smooth pillow with a
 * fan-domed front face. Local front is -Z. Cost is 6 × segments triangles
 * (5 × segments when the hidden back cap is skipped).
 */
function createPillowGeometry(
  width: number,
  height: number,
  depth: number,
  options: PillowOptions = {},
): THREE.BufferGeometry {
  const segments = Math.max(6, Math.round(options.segments ?? 10));
  const exponent = options.exponent ?? 3.2;
  const soft = options.soft ?? 0.15;
  const crown = options.crown ?? 0.012;
  const taper = options.taper ?? 0;
  const openBack = options.openBack ?? false;

  const halfW = width / 2;
  const halfH = height / 2;
  const halfD = depth / 2;
  const power = 2 / exponent;
  const ringScales = [1 - soft, 1, 1 - soft * 0.78];
  const ringZ = [halfD, -halfD * 0.1, -halfD];

  const positions: number[] = [];
  const indices: number[] = [];

  for (let ring = 0; ring < 3; ring += 1) {
    const scale = ringScales[ring];
    const z = ringZ[ring];
    for (let i = 0; i < segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2 + Math.PI / segments;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const px = Math.sign(cos) * Math.pow(Math.abs(cos), power);
      const py = Math.sign(sin) * Math.pow(Math.abs(sin), power);
      positions.push(
        px * halfW * (1 + taper * py) * scale,
        py * halfH * scale,
        z,
      );
    }
  }

  const frontApex = 3 * segments;
  positions.push(0, 0, -halfD - crown);
  let backApex = -1;
  if (!openBack) {
    backApex = frontApex + 1;
    positions.push(0, 0, halfD);
  }

  for (let ring = 0; ring < 2; ring += 1) {
    for (let i = 0; i < segments; i += 1) {
      const j = (i + 1) % segments;
      const a = ring * segments + i;
      const b = ring * segments + j;
      const c = (ring + 1) * segments + i;
      const d = (ring + 1) * segments + j;
      indices.push(a, c, b, b, c, d);
    }
  }

  for (let i = 0; i < segments; i += 1) {
    const j = (i + 1) % segments;
    indices.push(2 * segments + i, frontApex, 2 * segments + j);
    if (!openBack) {
      indices.push(i, j, backApex);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.setAttribute(
    "uv",
    new THREE.BufferAttribute(new Float32Array((positions.length / 3) * 2), 2),
  );
  return geometry;
}

function pillow(
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  options: PillowOptions = {},
): THREE.BufferGeometry {
  return place(
    createPillowGeometry(width, height, depth, options),
    x,
    y,
    z,
    rx,
    ry,
    rz,
  );
}

/**
 * Box-projected UVs in metres so the tiling fabric, leather and brushed maps
 * keep a constant real-world scale across every face of the seat.
 */
function applyMetricUV(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    normal.crossVectors(ab, ac);
    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);
    for (let k = 0; k < 3; k += 1) {
      const px = position.getX(i + k);
      const py = position.getY(i + k);
      const pz = position.getZ(i + k);
      if (ay >= ax && ay >= az) uv.setXY(i + k, px, pz);
      else if (az >= ax) uv.setXY(i + k, px, py);
      else uv.setXY(i + k, pz, py);
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

function assemble(
  upholstery: THREE.BufferGeometry[],
  frame: THREE.BufferGeometry[],
  accent: THREE.BufferGeometry[],
): SeatParts {
  return {
    upholstery: applyMetricUV(mergeParts(upholstery)),
    frame: applyMetricUV(mergeParts(frame)),
    accent: applyMetricUV(mergeParts(accent)),
  };
}

/** Economy slimline seat: skids, padded pan, sculpted back, headrest, tray + screen. */
function economyParts(): SeatParts {
  const tilt = RECLINE.economy;
  // Back frame origin sits at the lumbar break; the back leans aft toward +Z.
  const back: TiltFrame = { y: 0.5, z: 0.16, tilt };
  const shellRear = 0.088; // local dz of the shell's flat-ish rear surface

  // ---- Upholstery ---------------------------------------------------------
  const pan = pillow(0.4, 0.42, 0.095, 0, 0.475, -0.005, Math.PI / 2, 0, 0, {
    segments: 10,
    exponent: 3.2,
    soft: 0.16,
    crown: 0.014,
    taper: -0.02,
  });

  const backPadPos = framePoint(back, 0.29, 0);
  const backPad = pillow(
    0.4,
    0.48,
    0.078,
    backPadPos[0],
    backPadPos[1],
    backPadPos[2],
    tilt,
    0,
    0,
    {
      segments: 10,
      exponent: 3,
      soft: 0.14,
      crown: 0.02,
      taper: 0.05,
      openBack: true,
    },
  );

  const headTilt = tilt - 0.045;
  const headPos = framePoint(back, 0.6, -0.004);
  const headrest = pillow(
    0.335,
    0.165,
    0.088,
    headPos[0],
    headPos[1],
    headPos[2],
    headTilt,
    0,
    0,
    {
      segments: 10,
      exponent: 3,
      soft: 0.16,
      crown: 0.016,
      taper: -0.05,
      openBack: true,
    },
  );

  // ---- Frame --------------------------------------------------------------
  const shellPos = framePoint(back, 0.29, 0.058);
  const shell = pillow(
    0.45,
    0.62,
    0.05,
    shellPos[0],
    shellPos[1],
    shellPos[2],
    tilt,
    Math.PI,
    0,
    {
      segments: 10,
      exponent: 3.2,
      soft: 0.15,
      crown: 0.005,
      taper: 0.05,
      openBack: true,
    },
  );

  const trayPos = framePoint(back, 0.235, shellRear + 0.007);
  const pocketPos = framePoint(back, 0.045, shellRear - 0.002);
  const screenPos = framePoint(back, 0.475, shellRear + 0.005);

  const frame: THREE.BufferGeometry[] = [
    // Skids and pan cradle
    box(0.045, 0.37, 0.34, -0.15, 0.205, 0.03),
    box(0.045, 0.37, 0.34, 0.15, 0.205, 0.03),
    box(0.42, 0.05, 0.4, 0, 0.425, 0.01),
    // Back shell
    shell,
    // Cantilevered armrests
    box(0.048, 0.055, 0.36, -0.19, 0.62, 0.045),
    box(0.048, 0.055, 0.36, 0.19, 0.62, 0.045),
    // Tray table, seat-back pocket, IFE screen
    box(0.33, 0.25, 0.02, trayPos[0], trayPos[1], trayPos[2], tilt),
    box(0.31, 0.11, 0.034, pocketPos[0], pocketPos[1], pocketPos[2], tilt),
    box(0.215, 0.122, 0.02, screenPos[0], screenPos[1], screenPos[2], tilt),
  ];

  // ---- Accent (cream piping, latch, bezel) --------------------------------
  const headFrame: TiltFrame = { y: headPos[1], z: headPos[2], tilt: headTilt };
  const bandPos = framePoint(headFrame, 0.05, -0.046);
  const bezelPos = framePoint(back, 0.475, shellRear - 0.002);
  const latchPos = framePoint(back, 0.372, shellRear + 0.011);

  const accent: THREE.BufferGeometry[] = [
    // Headrest antimacassar band
    box(0.27, 0.018, 0.018, bandPos[0], bandPos[1], bandPos[2], headTilt),
    // Piping along the front edge of the pan
    box(0.32, 0.012, 0.024, 0, 0.502, -0.2),
    // Armrest inlays
    box(0.032, 0.008, 0.3, -0.19, 0.651, 0.035),
    box(0.032, 0.008, 0.3, 0.19, 0.651, 0.035),
    // Tray latch and screen bezel
    box(0.075, 0.028, 0.022, latchPos[0], latchPos[1], latchPos[2], tilt),
    box(0.25, 0.155, 0.024, bezelPos[0], bezelPos[1], bezelPos[2], tilt),
  ];

  return assemble([pan, backPad, headrest], frame, accent);
}

/** Business recliner: plinth, padded privacy wings, armrest pads, leg rest. */
function businessParts(): SeatParts {
  const tilt = RECLINE.business;
  const back: TiltFrame = { y: 0.5, z: 0.16, tilt };
  const shellRear = 0.1205;

  // ---- Upholstery ---------------------------------------------------------
  const pan = pillow(0.52, 0.46, 0.105, 0, 0.475, -0.005, Math.PI / 2, 0, 0, {
    segments: 12,
    exponent: 3.2,
    soft: 0.14,
    crown: 0.018,
    taper: -0.03,
  });

  const backPadPos = framePoint(back, 0.31, 0);
  const backPad = pillow(
    0.48,
    0.54,
    0.085,
    backPadPos[0],
    backPadPos[1],
    backPadPos[2],
    tilt,
    0,
    0,
    {
      segments: 12,
      exponent: 3,
      soft: 0.14,
      crown: 0.022,
      taper: 0.05,
      openBack: true,
    },
  );

  const headTilt = tilt - 0.05;
  const headPos = framePoint(back, 0.665, -0.004);
  const headrest = pillow(
    0.4,
    0.185,
    0.095,
    headPos[0],
    headPos[1],
    headPos[2],
    headTilt,
    0,
    0,
    {
      segments: 10,
      exponent: 3,
      soft: 0.16,
      crown: 0.018,
      taper: -0.04,
      openBack: true,
    },
  );

  const padOptions: PillowOptions = {
    segments: 6,
    exponent: 3.2,
    soft: 0.2,
    crown: 0.007,
  };

  const legRest = pillow(
    0.44,
    0.3,
    0.075,
    0,
    0.305,
    -0.37,
    Math.PI / 2 - 0.22,
    0,
    0,
    {
      segments: 10,
      exponent: 3.2,
      soft: 0.16,
      crown: 0.014,
      openBack: true,
    },
  );

  // ---- Frame --------------------------------------------------------------
  const shellPos = framePoint(back, 0.3, 0.062);
  const shell = pillow(
    0.56,
    0.68,
    0.105,
    shellPos[0],
    shellPos[1],
    shellPos[2],
    tilt,
    Math.PI,
    0,
    {
      segments: 12,
      exponent: 3.2,
      soft: 0.14,
      crown: 0.006,
      taper: 0.04,
      openBack: true,
    },
  );

  // Wings: padded cheeks whose domed faces turn inward toward the sitter.
  const wingOptions: PillowOptions = {
    segments: 8,
    exponent: 3,
    soft: 0.22,
    crown: 0.006,
    taper: -0.08,
    openBack: true,
  };
  const leftWing = pillow(
    0.3,
    0.42,
    0.055,
    -0.285,
    0.85,
    0.115,
    0.06,
    -Math.PI / 2,
    0,
    wingOptions,
  );
  const rightWing = pillow(
    0.3,
    0.42,
    0.055,
    0.285,
    0.85,
    0.115,
    0.06,
    Math.PI / 2,
    0,
    wingOptions,
  );

  const trayPos = framePoint(back, 0.255, shellRear + 0.007);
  const pocketPos = framePoint(back, 0.055, shellRear - 0.002);
  const screenPos = framePoint(back, 0.505, shellRear + 0.005);

  const frame: THREE.BufferGeometry[] = [
    // Plinth and pedestal
    box(0.5, 0.09, 0.44, 0, 0.045, 0.02),
    box(0.3, 0.28, 0.34, 0, 0.22, 0.03),
    // Back shell and privacy wings
    shell,
    leftWing,
    rightWing,
    // Armrest beams and leg-rest pan
    box(0.055, 0.06, 0.44, -0.28, 0.655, 0.02),
    box(0.055, 0.06, 0.44, 0.28, 0.655, 0.02),
    box(0.42, 0.04, 0.24, 0, 0.26, -0.37, -0.22),
    // Tray, pocket, screen
    box(0.4, 0.25, 0.02, trayPos[0], trayPos[1], trayPos[2], tilt),
    box(0.36, 0.13, 0.034, pocketPos[0], pocketPos[1], pocketPos[2], tilt),
    box(0.265, 0.14, 0.02, screenPos[0], screenPos[1], screenPos[2], tilt),
  ];

  // ---- Accent -------------------------------------------------------------
  const upholstery: THREE.BufferGeometry[] = [
    pan,
    backPad,
    headrest,
    pillow(0.068, 0.36, 0.042, -0.28, 0.701, 0.02, Math.PI / 2, 0, 0, padOptions),
    pillow(0.068, 0.36, 0.042, 0.28, 0.701, 0.02, Math.PI / 2, 0, 0, padOptions),
    legRest,
  ];

  const headFrame: TiltFrame = { y: headPos[1], z: headPos[2], tilt: headTilt };
  const bandPos = framePoint(headFrame, 0.055, -0.052);
  const bezelPos = framePoint(back, 0.505, shellRear - 0.002);
  const latchPos = framePoint(back, 0.392, shellRear + 0.011);
  const lipPos = framePoint(back, 0.118, shellRear + 0.002);
  const leftPipe = framePoint(back, 0.31, -0.008, -0.237);
  const rightPipe = framePoint(back, 0.31, -0.008, 0.237);

  const accent: THREE.BufferGeometry[] = [
    box(0.32, 0.018, 0.024, bandPos[0], bandPos[1], bandPos[2], headTilt),
    // Backrest side piping follows the shoulder taper
    box(0.012, 0.44, 0.03, leftPipe[0], leftPipe[1], leftPipe[2], tilt, 0, 0.044),
    box(0.012, 0.44, 0.03, rightPipe[0], rightPipe[1], rightPipe[2], tilt, 0, -0.044),
    // Cream caps on the privacy wings
    box(0.042, 0.014, 0.2, -0.285, 1.038, 0.125, 0.06),
    box(0.042, 0.014, 0.2, 0.285, 1.038, 0.125, 0.06),
    // Armrest edge piping
    box(0.01, 0.014, 0.4, -0.308, 0.662, 0.02),
    box(0.01, 0.014, 0.4, 0.308, 0.662, 0.02),
    // Pan piping, tray latch, pocket lip, screen bezel
    box(0.42, 0.016, 0.026, 0, 0.506, -0.22),
    box(0.085, 0.03, 0.024, latchPos[0], latchPos[1], latchPos[2], tilt),
    box(0.36, 0.014, 0.04, lipPos[0], lipPos[1], lipPos[2], tilt),
    box(0.3, 0.175, 0.024, bezelPos[0], bezelPos[1], bezelPos[2], tilt),
  ];

  return assemble(upholstery, frame, accent);
}

/** First suite: wide shell, tall privacy wings, padded armrests, ottoman leg rest. */
function firstParts(): SeatParts {
  const tilt = RECLINE.first;
  const back: TiltFrame = { y: 0.5, z: 0.16, tilt };
  const shellRear = 0.126;

  // ---- Upholstery ---------------------------------------------------------
  const pan = pillow(0.57, 0.5, 0.12, 0, 0.49, -0.005, Math.PI / 2, 0, 0, {
    segments: 12,
    exponent: 3.2,
    soft: 0.14,
    crown: 0.02,
    taper: -0.02,
  });

  const backPadPos = framePoint(back, 0.36, 0);
  const backPad = pillow(
    0.54,
    0.68,
    0.095,
    backPadPos[0],
    backPadPos[1],
    backPadPos[2],
    tilt,
    0,
    0,
    {
      segments: 12,
      exponent: 3,
      soft: 0.14,
      crown: 0.024,
      taper: 0.05,
      openBack: true,
    },
  );

  const headTilt = tilt - 0.05;
  const headPos = framePoint(back, 0.795, -0.004);
  const headrest = pillow(
    0.44,
    0.22,
    0.105,
    headPos[0],
    headPos[1],
    headPos[2],
    headTilt,
    0,
    0,
    {
      segments: 12,
      exponent: 3,
      soft: 0.16,
      crown: 0.018,
      taper: -0.04,
      openBack: true,
    },
  );

  const padOptions: PillowOptions = {
    segments: 6,
    exponent: 3.2,
    soft: 0.2,
    crown: 0.008,
  };

  const legRest = pillow(
    0.5,
    0.34,
    0.09,
    0,
    0.315,
    -0.42,
    Math.PI / 2 - 0.22,
    0,
    0,
    {
      segments: 10,
      exponent: 3.2,
      soft: 0.16,
      crown: 0.016,
      openBack: true,
    },
  );

  // ---- Frame --------------------------------------------------------------
  const shellPos = framePoint(back, 0.36, 0.06);
  const shell = pillow(
    0.62,
    0.76,
    0.12,
    shellPos[0],
    shellPos[1],
    shellPos[2],
    tilt,
    Math.PI,
    0,
    {
      segments: 12,
      exponent: 3.2,
      soft: 0.14,
      crown: 0.006,
      taper: 0.04,
      openBack: true,
    },
  );

  const wingOptions: PillowOptions = {
    segments: 10,
    exponent: 3,
    soft: 0.22,
    crown: 0.008,
    taper: -0.08,
    openBack: true,
  };
  const leftWing = pillow(
    0.42,
    0.54,
    0.062,
    -0.31,
    0.88,
    0.14,
    0.06,
    -Math.PI / 2,
    0,
    wingOptions,
  );
  const rightWing = pillow(
    0.42,
    0.54,
    0.062,
    0.31,
    0.88,
    0.14,
    0.06,
    Math.PI / 2,
    0,
    wingOptions,
  );

  const trayPos = framePoint(back, 0.28, shellRear + 0.007);
  const pocketPos = framePoint(back, 0.065, shellRear - 0.002);
  const screenPos = framePoint(back, 0.55, shellRear + 0.005);

  const frame: THREE.BufferGeometry[] = [
    // Plinth and pedestal
    box(0.6, 0.09, 0.55, 0, 0.045, 0.02),
    box(0.44, 0.28, 0.44, 0, 0.22, 0.02),
    // Shell and privacy wings
    shell,
    leftWing,
    rightWing,
    // Armrest beams and ottoman pan
    box(0.06, 0.065, 0.5, -0.3, 0.655, 0.02),
    box(0.06, 0.065, 0.5, 0.3, 0.655, 0.02),
    box(0.46, 0.045, 0.26, 0, 0.26, -0.43, -0.24),
    // Tray, pocket, screen
    box(0.46, 0.25, 0.02, trayPos[0], trayPos[1], trayPos[2], tilt),
    box(0.42, 0.14, 0.034, pocketPos[0], pocketPos[1], pocketPos[2], tilt),
    box(0.34, 0.17, 0.02, screenPos[0], screenPos[1], screenPos[2], tilt),
  ];

  // ---- Accent -------------------------------------------------------------
  const upholstery: THREE.BufferGeometry[] = [
    pan,
    backPad,
    headrest,
    pillow(0.075, 0.42, 0.045, -0.3, 0.704, 0.02, Math.PI / 2, 0, 0, padOptions),
    pillow(0.075, 0.42, 0.045, 0.3, 0.704, 0.02, Math.PI / 2, 0, 0, padOptions),
    legRest,
  ];

  const headFrame: TiltFrame = { y: headPos[1], z: headPos[2], tilt: headTilt };
  const bandPos = framePoint(headFrame, 0.065, -0.056);
  const bezelPos = framePoint(back, 0.55, shellRear - 0.002);
  const latchPos = framePoint(back, 0.417, shellRear + 0.011);
  const lipPos = framePoint(back, 0.132, shellRear + 0.002);
  const leftPipe = framePoint(back, 0.36, -0.008, -0.266);
  const rightPipe = framePoint(back, 0.36, -0.008, 0.266);

  const accent: THREE.BufferGeometry[] = [
    box(0.36, 0.02, 0.024, bandPos[0], bandPos[1], bandPos[2], headTilt),
    // Backrest side piping follows the shoulder taper
    box(0.012, 0.56, 0.032, leftPipe[0], leftPipe[1], leftPipe[2], tilt, 0, 0.04),
    box(0.012, 0.56, 0.032, rightPipe[0], rightPipe[1], rightPipe[2], tilt, 0, -0.04),
    // Cream caps on the privacy wings
    box(0.048, 0.016, 0.27, -0.31, 1.122, 0.153, 0.06),
    box(0.048, 0.016, 0.27, 0.31, 1.122, 0.153, 0.06),
    // Armrest edge piping
    box(0.01, 0.016, 0.46, -0.332, 0.662, 0.02),
    box(0.01, 0.016, 0.46, 0.332, 0.662, 0.02),
    // Pan piping, tray latch, pocket lip, screen bezel
    box(0.46, 0.016, 0.028, 0, 0.523, -0.24),
    box(0.095, 0.032, 0.026, latchPos[0], latchPos[1], latchPos[2], tilt),
    box(0.42, 0.016, 0.042, lipPos[0], lipPos[1], lipPos[2], tilt),
    box(0.36, 0.2, 0.026, bezelPos[0], bezelPos[1], bezelPos[2], tilt),
  ];

  return assemble(upholstery, frame, accent);
}

export function buildSeatParts(cabin: CabinClass): SeatParts {
  if (cabin === "first") return firstParts();
  if (cabin === "business") return businessParts();
  return economyParts();
}
