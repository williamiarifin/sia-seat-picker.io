"use client";

import * as THREE from "three";

import {
  A350_AIRCRAFT,
  A350_CABINS,
  A350_EXIT_ROWS,
  A350_SEATS,
  cabinExtent,
} from "@/lib/seatmap";
import type { CabinClass } from "@/lib/types";
import {
  box,
  curtainGeometry,
  cylinder,
  mergeParts,
  place,
  softBox,
  type Side,
} from "./builders";

const AIRCRAFT_TYPE = "Airbus A350-900" as const;
const FRONT = A350_AIRCRAFT.cabinFrontZ;
const REAR = A350_AIRCRAFT.cabinRearZ;
const MID = (FRONT + REAR) / 2;
const LENGTH = REAR - FRONT;
const RADIUS = A350_AIRCRAFT.cabinRadius;
const AXIS_Y = A350_AIRCRAFT.fuselageAxisY;
const FLOOR_Y = A350_AIRCRAFT.floorY;
const WALL_TOP = 2.3;
const WINDOW_Y = 1.07;
const WINDOW_HALF_Z = 0.14;
const WINDOW_HALF_Y = 0.215;
const WINDOW_SILL = WINDOW_Y - WINDOW_HALF_Y;
const WINDOW_HEAD = WINDOW_Y + WINDOW_HALF_Y;
const SHOULDER_ANGLE = Math.acos((WALL_TOP - AXIS_Y) / RADIUS);
const FLOOR_ANGLE = Math.acos((FLOOR_Y - AXIS_Y) / RADIUS);

function metres(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function arcX(y: number, side: Side, radius = RADIUS): number {
  const dy = y - AXIS_Y;
  return side * Math.sqrt(Math.max(0.0001, radius * radius - dy * dy));
}

const AISLE_PAIRS: Record<
  CabinClass,
  ReadonlyArray<readonly [string, string]>
> = {
  first: [["D", "G"]],
  business: [
    ["C", "D"],
    ["F", "G"],
  ],
  economy: [
    ["C", "D"],
    ["F", "G"],
  ],
};

function aisleCenters(cabin: (typeof A350_CABINS)[number]): number[] {
  return AISLE_PAIRS[cabin.class].map(
    ([left, right]) => (cabin.xByLetter[left] + cabin.xByLetter[right]) / 2,
  );
}

function aisleWidth(cabin: (typeof A350_CABINS)[number]): number {
  const gaps = AISLE_PAIRS[cabin.class].map(
    ([left, right]) =>
      Math.abs(cabin.xByLetter[right] - cabin.xByLetter[left]) - cabin.seatWidth,
  );
  return Math.max(0.18, Math.min(...gaps) + 0.02);
}

export interface A350CabinZone {
  cabin: CabinClass;
  label: string;
  front: number;
  rear: number;
  startRow: number;
  endRow: number;
}

export interface A350CabinAisleZone {
  cabin: CabinClass;
  front: number;
  rear: number;
  centers: number[];
  width: number;
}

export interface A350CabinBoundary {
  z: number;
  rearCabin: CabinClass;
  forwardCabin: CabinClass;
  curtainCenters: number[];
  label: string;
  rows: string;
}

export interface A350CabinRow {
  row: number;
  z: number;
  pitch: number;
  aisleCenters: number[];
}

export interface A350CabinMetrics {
  front: number;
  rear: number;
  wallFront: number;
  radius: number;
  axisY: number;
  floorY: number;
  crownY: number;
  windowZs: number[];
  zones: A350CabinZone[];
  aisles: A350CabinAisleZone[];
  boundaries: A350CabinBoundary[];
  rows: A350CabinRow[];
}

function buildMetrics(): A350CabinMetrics {
  const windowZs = Array.from(
    new Set(A350_SEATS.map((seat) => metres(seat.z))),
  ).sort((a, b) => a - b);

  const zones: A350CabinZone[] = A350_CABINS.map((cabin) => {
    const extent = cabinExtent(cabin.class, AIRCRAFT_TYPE);
    return {
      cabin: cabin.class,
      label: cabin.label,
      front: extent.front,
      rear: extent.rear,
      startRow: cabin.startRow,
      endRow: cabin.startRow + cabin.rows - 1,
    };
  });

  const aisles: A350CabinAisleZone[] = A350_CABINS.map((cabin) => {
    const extent = cabinExtent(cabin.class, AIRCRAFT_TYPE);
    return {
      cabin: cabin.class,
      front: extent.front,
      rear: extent.rear,
      centers: aisleCenters(cabin),
      width: aisleWidth(cabin),
    };
  });

  const boundaries: A350CabinBoundary[] = A350_CABINS.slice(0, -1).map(
    (rearCabin, index) => {
      const forwardCabin = A350_CABINS[index + 1];
      const rearExtent = cabinExtent(rearCabin.class, AIRCRAFT_TYPE);
      const forwardExtent = cabinExtent(forwardCabin.class, AIRCRAFT_TYPE);
      return {
        z: (rearExtent.rear + forwardExtent.front) / 2,
        rearCabin: rearCabin.class,
        forwardCabin: forwardCabin.class,
        curtainCenters: aisleCenters(rearCabin),
        label: rearCabin.label.toUpperCase(),
        rows: `ROWS ${rearCabin.startRow}–${rearCabin.startRow + rearCabin.rows - 1}`,
      };
    },
  );

  const rows: A350CabinRow[] = [];
  for (const cabin of A350_CABINS) {
    const centers = aisleCenters(cabin);
    for (let offset = 0; offset < cabin.rows; offset += 1) {
      const row = cabin.startRow + offset;
      const seat = A350_SEATS.find((item) => item.row === row);
      if (seat) {
        rows.push({
          row,
          z: metres(seat.z),
          pitch: cabin.pitch,
          aisleCenters: centers,
        });
      }
    }
  }

  return {
    front: FRONT,
    rear: REAR,
    wallFront: Math.min(FRONT, windowZs[0] - WINDOW_HALF_Z - 0.06),
    radius: RADIUS,
    axisY: AXIS_Y,
    floorY: FLOOR_Y,
    crownY: AXIS_Y + RADIUS,
    windowZs,
    zones,
    aisles,
    boundaries,
    rows,
  };
}

export const A350_CABIN_METRICS = buildMetrics();

export interface A350CabinGeometry {
  floor: THREE.BufferGeometry;
  aisles: THREE.BufferGeometry;
  floorGold: THREE.BufferGeometry;
  exitMarkings: THREE.BufferGeometry;
  dado: THREE.BufferGeometry;
  windowWall: THREE.BufferGeometry;
  upperWall: THREE.BufferGeometry;
  wallGold: THREE.BufferGeometry;
  windowFrames: THREE.BufferGeometry;
  windowExterior: THREE.BufferGeometry;
  ceiling: THREE.BufferGeometry;
  ceilingPanels: THREE.BufferGeometry;
  ceilingNavy: THREE.BufferGeometry;
  ceilingSeams: THREE.BufferGeometry;
  bins: THREE.BufferGeometry;
  binDoors: THREE.BufferGeometry;
  psu: THREE.BufferGeometry;
  psuDark: THREE.BufferGeometry;
  roofGold: THREE.BufferGeometry;
  lightStrips: THREE.BufferGeometry;
  psuGlows: THREE.BufferGeometry;
  ivory: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  gold: THREE.BufferGeometry;
  curtains: THREE.BufferGeometry;
}

function horizontalPlane(
  width: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  segmentsX = 1,
  segmentsZ = 1,
): THREE.BufferGeometry {
  return place(
    new THREE.PlaneGeometry(width, depth, segmentsX, segmentsZ),
    x,
    y,
    z,
    -Math.PI / 2,
  );
}

/** Sidewall strip whose X coordinate follows the A350 cabin circle. */
function sidewallBand(
  z0: number,
  z1: number,
  y0: number,
  y1: number,
  side: Side,
  segmentZ: number,
  segmentY: number,
): THREE.BufferGeometry {
  const columns = Math.max(1, Math.ceil(Math.abs(z1 - z0) / segmentZ));
  const rows = Math.max(1, Math.ceil(Math.abs(y1 - y0) / segmentY));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let row = 0; row <= rows; row += 1) {
    const y = y0 + ((y1 - y0) * row) / rows;
    const x = arcX(y, side);
    for (let column = 0; column <= columns; column += 1) {
      const z = z0 + ((z1 - z0) * column) / columns;
      positions.push(x, y, z);
      uvs.push(column / columns, row / rows);
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = row * (columns + 1) + column;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Arched longitudinal panel, with the A350 axis rather than the 737 axis. */
function archedPanel(
  z0: number,
  z1: number,
  angle0: number,
  angle1: number,
  radius: number,
  segmentsZ: number,
  segmentsAngle: number,
): THREE.BufferGeometry {
  const columns = Math.max(1, Math.ceil(Math.abs(z1 - z0) / segmentsZ));
  const rows = Math.max(1, segmentsAngle);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let row = 0; row <= rows; row += 1) {
    const angle = angle0 + ((angle1 - angle0) * row) / rows;
    const x = Math.sin(angle) * radius;
    const y = AXIS_Y + Math.cos(angle) * radius;
    for (let column = 0; column <= columns; column += 1) {
      const z = z0 + ((z1 - z0) * column) / columns;
      positions.push(x, y, z);
      uvs.push(column / columns, row / rows);
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = row * (columns + 1) + column;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface RectPoint {
  horizontal: number;
  vertical: number;
}

function roundedRectPoints(
  width: number,
  height: number,
  radius: number,
  cornerSegments: number,
): RectPoint[] {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const cornerRadius = Math.min(radius, halfWidth, halfHeight);
  const corners = [
    { x: halfWidth - cornerRadius, y: halfHeight - cornerRadius, start: 0 },
    { x: -halfWidth + cornerRadius, y: halfHeight - cornerRadius, start: Math.PI / 2 },
    { x: -halfWidth + cornerRadius, y: -halfHeight + cornerRadius, start: Math.PI },
    { x: halfWidth - cornerRadius, y: -halfHeight + cornerRadius, start: Math.PI * 1.5 },
  ];
  const points: RectPoint[] = [];

  for (const corner of corners) {
    for (let index = 0; index <= cornerSegments; index += 1) {
      const angle = corner.start + (Math.PI / 2) * (index / cornerSegments);
      points.push({
        horizontal: corner.x + Math.cos(angle) * cornerRadius,
        vertical: corner.y + Math.sin(angle) * cornerRadius,
      });
    }
  }
  return points;
}

function roundedWindowPlane(
  width: number,
  height: number,
  x: number,
  z: number,
): THREE.BufferGeometry {
  const points = roundedRectPoints(width, height, 0.085, 3);
  const positions = [x, WINDOW_Y, z];
  const uvs = [0.5, 0.5];
  const indices: number[] = [];

  points.forEach((point) => {
    positions.push(x, WINDOW_Y + point.vertical, z + point.horizontal);
    uvs.push(0.5 + point.horizontal / width, 0.5 + point.vertical / height);
  });

  for (let index = 0; index < points.length; index += 1) {
    indices.push(0, index + 1, ((index + 1) % points.length) + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function roundedWindowFrame(x: number, z: number, side: Side): THREE.BufferGeometry {
  const outer = roundedRectPoints(0.334, 0.51, 0.11, 3);
  const inner = roundedRectPoints(0.274, 0.43, 0.078, 3);
  const count = outer.length;
  const frontX = x - side * 0.024;
  const backX = x + side * 0.024;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const loops = [outer, inner, outer, inner];
  const loopX = [frontX, frontX, backX, backX];

  loops.forEach((points, loopIndex) => {
    points.forEach((point) => {
      positions.push(loopX[loopIndex], WINDOW_Y + point.vertical, z + point.horizontal);
      uvs.push(0.5 + point.horizontal / 0.334, 0.5 + point.vertical / 0.51);
    });
  });

  const outerFront = 0;
  const innerFront = count;
  const outerBack = count * 2;
  const innerBack = count * 3;

  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    indices.push(
      outerFront + index,
      outerFront + next,
      innerFront + next,
      outerFront + index,
      innerFront + next,
      innerFront + index,
      outerBack + index,
      innerBack + next,
      outerBack + next,
      outerBack + index,
      innerBack + index,
      innerBack + next,
      outerFront + index,
      outerBack + index,
      outerBack + next,
      outerFront + index,
      outerBack + next,
      outerFront + next,
      innerFront + index,
      innerFront + next,
      innerBack + next,
      innerFront + index,
      innerBack + next,
      innerBack + index,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildFloor(): Pick<
  A350CabinGeometry,
  "floor" | "aisles" | "floorGold" | "exitMarkings"
> {
  const floorWidth = arcX(FLOOR_Y + 0.008, 1) * 2;
  const floor = horizontalPlane(
    floorWidth,
    LENGTH,
    0,
    FLOOR_Y + 0.008,
    MID,
    8,
    64,
  );
  const aisleParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const exitParts: THREE.BufferGeometry[] = [];

  for (const zone of A350_CABIN_METRICS.aisles) {
    const start = zone.front - 0.28;
    const end = zone.rear + 0.28;
    const depth = end - start;
    const centerZ = (start + end) / 2;
    for (const center of zone.centers) {
      aisleParts.push(
        horizontalPlane(zone.width, depth, center, FLOOR_Y + 0.014, centerZ, 1, 16),
      );
      for (const edge of [-1, 1]) {
        goldParts.push(
          box(
            0.012,
            0.004,
            depth,
            center + edge * (zone.width / 2 + 0.006),
            FLOOR_Y + 0.018,
            centerZ,
          ),
        );
      }
    }
  }

  for (const boundary of A350_CABIN_METRICS.boundaries) {
    for (const center of boundary.curtainCenters) {
      for (let index = -3; index <= 3; index += 1) {
        goldParts.push(
          box(0.075, 0.004, 0.026, center + index * 0.08, FLOOR_Y + 0.019, boundary.z),
        );
      }
    }
  }

  for (const row of A350_CABIN_METRICS.rows) {
    if (!A350_EXIT_ROWS.has(row.row)) continue;
    for (const center of row.aisleCenters) {
      exitParts.push(box(0.29, 0.004, 0.026, center, FLOOR_Y + 0.022, row.z + 0.31));
      exitParts.push(
        box(0.024, 0.004, 0.17, center - 0.07, FLOOR_Y + 0.022, row.z + 0.41, 0, -0.55),
      );
      exitParts.push(
        box(0.024, 0.004, 0.17, center + 0.07, FLOOR_Y + 0.022, row.z + 0.41, 0, 0.55),
      );
    }
  }

  return {
    floor,
    aisles: mergeParts(aisleParts),
    floorGold: mergeParts(goldParts),
    exitMarkings: mergeParts(exitParts),
  };
}

function buildWalls(): {
  dado: THREE.BufferGeometry;
  windowWall: THREE.BufferGeometry;
  upperWall: THREE.BufferGeometry;
  wallGold: THREE.BufferGeometry;
  kickPlates: THREE.BufferGeometry;
} {
  const dadoParts: THREE.BufferGeometry[] = [];
  const windowParts: THREE.BufferGeometry[] = [];
  const upperParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const kickParts: THREE.BufferGeometry[] = [];
  const wallLength = REAR - A350_CABIN_METRICS.wallFront;
  const wallMid = (A350_CABIN_METRICS.wallFront + REAR) / 2;

  for (const side of [1, -1] as Side[]) {
    dadoParts.push(
      sidewallBand(
        A350_CABIN_METRICS.wallFront,
        REAR,
        FLOOR_Y + 0.015,
        WINDOW_SILL,
        side,
        1.6,
        3,
      ),
    );
    kickParts.push(
      sidewallBand(
        A350_CABIN_METRICS.wallFront,
        REAR,
        FLOOR_Y + 0.02,
        FLOOR_Y + 0.16,
        side,
        2.4,
        1,
      ),
    );

    let cursor = A350_CABIN_METRICS.wallFront;
    for (const z of A350_CABIN_METRICS.windowZs) {
      const holeStart = z - WINDOW_HALF_Z;
      const holeEnd = z + WINDOW_HALF_Z;
      if (holeStart > cursor) {
        windowParts.push(
          sidewallBand(cursor, holeStart, WINDOW_SILL, WINDOW_HEAD, side, 0.45, 3),
        );
      }
      cursor = Math.max(cursor, holeEnd);
    }
    if (cursor < REAR) {
      windowParts.push(
        sidewallBand(cursor, REAR, WINDOW_SILL, WINDOW_HEAD, side, 0.45, 3),
      );
    }

    upperParts.push(
      sidewallBand(
        A350_CABIN_METRICS.wallFront,
        REAR,
        WINDOW_HEAD,
        WALL_TOP,
        side,
        1.6,
        4,
      ),
    );

    for (const y of [WINDOW_SILL - 0.018, WINDOW_HEAD + 0.018, 0.76]) {
      goldParts.push(
        box(
          0.018,
          0.022,
          wallLength,
          arcX(y, side) - side * 0.012,
          y,
          wallMid,
        ),
      );
    }
  }

  return {
    dado: mergeParts(dadoParts),
    windowWall: mergeParts(windowParts),
    upperWall: mergeParts(upperParts),
    wallGold: mergeParts(goldParts),
    kickPlates: mergeParts(kickParts),
  };
}

function buildWindows(): Pick<A350CabinGeometry, "windowFrames" | "windowExterior"> {
  const frameParts: THREE.BufferGeometry[] = [];
  const exteriorParts: THREE.BufferGeometry[] = [];

  for (const side of [1, -1] as Side[]) {
    const wallX = arcX(WINDOW_Y, side);
    for (const z of A350_CABIN_METRICS.windowZs) {
      frameParts.push(roundedWindowFrame(wallX - side * 0.055, z, side));
      exteriorParts.push(roundedWindowPlane(0.29, 0.445, wallX + side * 0.045, z));
    }
  }

  return {
    windowFrames: mergeParts(frameParts),
    windowExterior: mergeParts(exteriorParts),
  };
}

function ceilingHeight(x: number): number {
  return AXIS_Y + Math.sqrt(Math.max(0.01, 2.7 * 2.7 - x * x));
}

function buildRoof(): Pick<
  A350CabinGeometry,
  | "ceiling"
  | "ceilingPanels"
  | "ceilingNavy"
  | "ceilingSeams"
  | "bins"
  | "binDoors"
  | "psu"
  | "psuDark"
  | "roofGold"
  | "lightStrips"
  | "psuGlows"
> {
  const binFront = FRONT + 0.1;
  const binRear = A350_CABIN_METRICS.zones[2].rear + 0.58;
  const binLength = binRear - binFront;
  const binMid = (binFront + binRear) / 2;
  const binParts: THREE.BufferGeometry[] = [];
  const doorParts: THREE.BufferGeometry[] = [];
  const psuParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const lightParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];

  const ceiling = archedPanel(
    FRONT,
    REAR,
    -SHOULDER_ANGLE,
    SHOULDER_ANGLE,
    RADIUS,
    1.6,
    12,
  );
  const ceilingPanels = archedPanel(
    FRONT,
    REAR,
    -SHOULDER_ANGLE,
    SHOULDER_ANGLE,
    2.705,
    1.6,
    12,
  );
  const ceilingNavy = archedPanel(FRONT, REAR, -0.34, 0.34, 2.698, 1.6, 4);

  const seamParts: THREE.BufferGeometry[] = [];
  for (let z = FRONT + 1.4; z < REAR - 0.3; z += 3.2) {
    seamParts.push(archedPanel(z, z + 0.018, -SHOULDER_ANGLE, SHOULDER_ANGLE, 2.692, 1, 12));
  }

  for (const side of [1, -1] as Side[]) {
    binParts.push(softBox(0.84, 0.52, binLength, 0.065, side * 2.1, 2.03, binMid));
    binParts.push(box(0.86, 0.055, binLength, side * 2.1, 2.285, binMid));
    goldParts.push(box(0.022, 0.022, binLength, side * 1.674, 1.755, binMid));

    for (const row of A350_CABIN_METRICS.rows) {
      if (row.z < binFront + 0.12 || row.z > binRear - 0.12) continue;
      const doorDepth = Math.min(row.pitch * 0.84, 0.84);
      doorParts.push(box(0.74, 0.045, doorDepth, side * 2.06, 1.785, row.z));
      darkParts.push(box(0.72, 0.012, 0.012, side * 2.06, 1.756, row.z + doorDepth / 2));
      darkParts.push(box(0.13, 0.012, 0.022, side * 1.84, 1.754, row.z));
      goldParts.push(box(0.15, 0.01, 0.026, side * 1.84, 1.746, row.z));
    }

  }

  for (const center of [-0.82, 0.82]) {
    const y = ceilingHeight(center) - 0.032;
    const angle = -Math.atan(center / Math.sqrt(2.7 * 2.7 - center * center));
    darkParts.push(
      box(0.088, 0.026, binLength - 0.8, center, y + 0.022, binMid, 0, 0, angle),
    );
    lightParts.push(
      box(0.052, 0.018, binLength - 0.8, center, y, binMid, 0, 0, angle),
    );
  }

  for (const center of [-0.27, 0.27]) {
    const y = ceilingHeight(center) - 0.028;
    const angle = -Math.atan(center / Math.sqrt(2.7 * 2.7 - center * center));
    lightParts.push(box(0.038, 0.014, binLength - 1.2, center, y, binMid, 0, 0, angle));
  }

  for (const zone of A350_CABIN_METRICS.aisles) {
    const length = zone.rear - zone.front + 0.1;
    const centerZ = (zone.front + zone.rear) / 2;
    for (const center of zone.centers) {
      goldParts.push(box(0.028, 0.028, length, center, 2.55, centerZ));
    }
  }

  for (const row of A350_CABIN_METRICS.rows) {
    for (const center of row.aisleCenters) {
      psuParts.push(box(0.34, 0.12, 0.28, center, 2.47, row.z));
      psuParts.push(box(0.29, 0.018, 0.235, center, 2.398, row.z));
      darkParts.push(box(0.105, 0.008, 0.012, center - 0.067, 2.386, row.z + 0.058));
      darkParts.push(box(0.105, 0.008, 0.012, center + 0.067, 2.386, row.z + 0.058));
      glowParts.push(box(0.078, 0.012, 0.038, center, 2.382, row.z - 0.064));
      goldParts.push(box(0.02, 0.014, 0.02, center + 0.108, 2.381, row.z - 0.064));
    }
  }

  goldParts.push(archedPanel(FRONT, REAR, -0.012, 0.012, 2.69, 1.6, 1));
  goldParts.push(archedPanel(FRONT, REAR, 0.622, 0.638, 2.69, 1.6, 1));
  goldParts.push(archedPanel(FRONT, REAR, -0.638, -0.622, 2.69, 1.6, 1));

  return {
    ceiling,
    ceilingPanels,
    ceilingNavy,
    ceilingSeams: mergeParts(seamParts),
    bins: mergeParts(binParts),
    binDoors: mergeParts(doorParts),
    psu: mergeParts(psuParts),
    psuDark: mergeParts(darkParts),
    roofGold: mergeParts(goldParts),
    lightStrips: mergeParts(lightParts),
    psuGlows: mergeParts(glowParts),
  };
}

interface ServiceParts {
  ivory: THREE.BufferGeometry[];
  dark: THREE.BufferGeometry[];
  gold: THREE.BufferGeometry[];
}

function addLavatory(
  parts: ServiceParts,
  x: number,
  z: number,
  width: number,
  depth: number,
  side: Side,
): void {
  const doorX = x - side * (width / 2 + 0.025);
  parts.ivory.push(box(width, 0.08, depth, x, 0.04, z));
  parts.ivory.push(box(0.045, 2.16, depth, x + side * width / 2, 1.1, z));
  parts.ivory.push(box(width, 2.16, 0.05, x, 1.1, z - depth / 2));
  parts.ivory.push(box(width, 2.16, 0.05, x, 1.1, z + depth / 2));
  parts.ivory.push(box(width, 0.07, depth, x, 2.18, z));
  parts.dark.push(box(0.028, 1.96, Math.min(0.68, depth - 0.12), doorX, 1, z));
  parts.ivory.push(
    box(0.024, 1.84, Math.min(0.6, depth - 0.2), doorX - side * 0.022, 1, z),
  );
  parts.gold.push(box(0.026, 0.17, 0.026, doorX - side * 0.043, 1, z - 0.18));
  parts.dark.push(
    box(0.012, 0.055, 0.2, doorX - side * 0.044, 1.84, z + 0.08),
  );
}

function addGalley(
  parts: ServiceParts,
  x: number,
  z: number,
  width: number,
  depth: number,
): void {
  const faceZ = z - depth / 2 - 0.018;
  parts.ivory.push(box(width, 0.84, depth, x, 0.46, z));
  parts.ivory.push(box(width + 0.1, 0.06, depth + 0.12, x, 0.91, z));
  parts.ivory.push(box(width, 0.62, Math.min(1.55, depth - 0.35), x, 1.78, z + 0.08));
  parts.dark.push(
    box(
      width - 0.08,
      0.5,
      0.024,
      x,
      1.78,
      z + 0.08 - Math.min(1.55, depth - 0.35) / 2 - 0.018,
    ),
  );
  parts.dark.push(box(width - 0.08, 0.72, 0.024, x, 0.46, faceZ));

  for (const y of [0.28, 0.51, 0.74]) {
    parts.dark.push(box(width - 0.12, 0.016, 0.026, x, y, faceZ - 0.014));
  }
  for (const offset of [-depth * 0.27, depth * 0.27]) {
    parts.gold.push(box(0.18, 0.026, 0.032, x, 0.73, faceZ - 0.032 + offset));
  }

  const ovenX = x - width * 0.24;
  const coffeeX = x + width * 0.24;
  parts.dark.push(box(0.25, 0.3, 0.3, ovenX, 1.09, z - depth * 0.24));
  parts.gold.push(box(0.18, 0.18, 0.012, ovenX, 1.09, z - depth * 0.24 - 0.157));
  parts.dark.push(box(0.21, 0.28, 0.23, coffeeX, 1.08, z + depth * 0.22));
  parts.gold.push(cylinder(0.042, 0.075, 10, coffeeX, 1.08, z + depth * 0.22 - 0.19));
}

function buildBulkheadsAndServices(): {
  ivory: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  gold: THREE.BufferGeometry;
  curtains: THREE.BufferGeometry;
} {
  const parts: ServiceParts = { ivory: [], dark: [], gold: [] };
  const curtains: THREE.BufferGeometry[] = [];

  for (const boundary of A350_CABIN_METRICS.boundaries) {
    const panels =
      boundary.rearCabin === "first"
        ? [
            { x: -1.29, width: 1.84 },
            { x: 1.29, width: 1.84 },
          ]
        : [
            { x: 0, width: 1.02 },
            { x: -1.7, width: 1.14 },
            { x: 1.7, width: 1.14 },
          ];

    for (const panel of panels) {
      parts.ivory.push(box(panel.width, 2.22, 0.07, panel.x, 1.11, boundary.z));
      parts.gold.push(box(panel.width, 0.026, 0.095, panel.x, 2.235, boundary.z));
      parts.gold.push(box(panel.width, 0.018, 0.09, panel.x, 0.028, boundary.z));
    }

    for (const center of boundary.curtainCenters) {
      const width = boundary.rearCabin === "first" ? 0.66 : 0.58;
      parts.gold.push(box(width + 0.06, 0.035, 0.085, center, 2.22, boundary.z));
      curtains.push(
        place(curtainGeometry(width, 1.34, 2.2, boundary.z, 7, 16), center, 0, 0),
      );
    }
  }

  // Row 1 sits on the front datum, so the forward closure is a header above
  // the suite headrests rather than a wall through the first seat row.
  parts.ivory.push(box(4.42, 0.12, 0.09, 0, WALL_TOP, FRONT + 0.025));
  parts.ivory.push(box(1.66, 0.66, 0.08, -1.39, 1.94, FRONT + 0.025));
  parts.ivory.push(box(1.66, 0.66, 0.08, 1.39, 1.94, FRONT + 0.025));
  parts.ivory.push(box(0.075, 0.76, 0.09, -0.37, 1.92, FRONT + 0.03));
  parts.ivory.push(box(0.075, 0.76, 0.09, 0.37, 1.92, FRONT + 0.03));
  parts.dark.push(box(0.62, 0.73, 0.04, 0, 1.91, FRONT + 0.085));
  parts.gold.push(box(0.026, 0.18, 0.026, 0.2, 1.91, FRONT + 0.118));
  parts.gold.push(box(4.4, 0.024, 0.1, 0, 2.31, FRONT + 0.025));

  const firstFront = A350_CABIN_METRICS.zones[0].front;
  addLavatory(parts, -1.35, firstFront + 1.02, 0.62, 1.66, -1);
  addGalley(parts, 1.35, firstFront + 1.15, 0.62, 2.15);

  const economyRear = A350_CABIN_METRICS.zones[2].rear;
  addGalley(parts, 0, economyRear + 3.65, 1.3, 2.6);
  addLavatory(parts, -1.73, economyRear + 5.14, 1.04, 2.22, -1);
  addLavatory(parts, 1.73, economyRear + 5.14, 1.04, 2.22, 1);

  parts.ivory.push(
    archedPanel(REAR - 0.045, REAR - 0.045, -FLOOR_ANGLE, FLOOR_ANGLE, RADIUS, 1, 20),
  );
  parts.gold.push(
    archedPanel(REAR - 0.082, REAR - 0.082, -FLOOR_ANGLE, FLOOR_ANGLE, RADIUS - 0.04, 1, 20),
  );
  parts.dark.push(box(0.74, 1.96, 0.045, 0, 0.99, REAR - 0.095));
  parts.ivory.push(box(0.64, 1.86, 0.032, 0, 0.98, REAR - 0.125));
  parts.gold.push(box(0.026, 0.18, 0.026, 0.235, 1, REAR - 0.15));
  parts.dark.push(box(0.2, 0.055, 0.016, 0, 1.82, REAR - 0.147));

  return {
    ivory: mergeParts(parts.ivory),
    dark: mergeParts(parts.dark),
    gold: mergeParts(parts.gold),
    curtains: mergeParts(curtains),
  };
}

export function buildA350CabinGeometry(): A350CabinGeometry {
  const floor = buildFloor();
  const walls = buildWalls();
  const windows = buildWindows();
  const roof = buildRoof();
  const services = buildBulkheadsAndServices();

  return {
    ...floor,
    dado: walls.dado,
    windowWall: walls.windowWall,
    upperWall: walls.upperWall,
    wallGold: walls.wallGold,
    ...windows,
    ...roof,
    ivory: services.ivory,
    dark: mergeParts([walls.kickPlates, services.dark]),
    gold: services.gold,
    curtains: services.curtains,
  };
}
