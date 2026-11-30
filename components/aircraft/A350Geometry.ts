"use client";

import * as THREE from "three";

import { A350_AIRCRAFT } from "@/lib/seatmap";

export const A350_BARREL_FRONT_Z = -24.6;
export const A350_BARREL_REAR_Z = 21.4;

export interface A350Station {
  z: number;
  r: number;
  y: number;
  dr: number;
  dy: number;
}

interface Knot {
  z: number;
  r: number;
  y: number;
}

interface Spline {
  at(z: number): { value: number; slope: number };
}

const KNOTS: Knot[] = [
  { z: -33.4, r: 0.025, y: 1.05 },
  { z: -33.15, r: 0.2, y: 1.08 },
  { z: -32.65, r: 0.52, y: 1.12 },
  { z: -31.85, r: 1.05, y: 1.17 },
  { z: -30.75, r: 1.65, y: 1.22 },
  { z: -29.55, r: 2.18, y: 1.27 },
  { z: -28.25, r: 2.58, y: 1.31 },
  { z: -26.9, r: 2.86, y: 1.34 },
  { z: -25.6, r: 2.97, y: 1.35 },
  { z: -24.6, r: A350_AIRCRAFT.fuselageRadius, y: A350_AIRCRAFT.fuselageAxisY },
  { z: 20.8, r: A350_AIRCRAFT.fuselageRadius, y: A350_AIRCRAFT.fuselageAxisY },
  { z: 21.4, r: A350_AIRCRAFT.fuselageRadius, y: A350_AIRCRAFT.fuselageAxisY },
  { z: 23.0, r: 2.94, y: 1.38 },
  { z: 24.5, r: 2.76, y: 1.46 },
  { z: 26.0, r: 2.42, y: 1.58 },
  { z: 27.5, r: 1.96, y: 1.74 },
  { z: 29.0, r: 1.42, y: 1.94 },
  { z: 30.3, r: 0.92, y: 2.15 },
  { z: 31.4, r: 0.5, y: 2.32 },
  { z: 32.4, r: 0.18, y: 2.44 },
  { z: 33.05, r: 0.055, y: 2.49 },
  { z: 33.4, r: 0.018, y: 2.5 },
];

function edgeSlope(h0: number, h1: number, d0: number, d1: number): number {
  const slope = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
  if (Math.sign(slope) !== Math.sign(d0)) return 0;
  if (Math.sign(d0) !== Math.sign(d1) && Math.abs(slope) > Math.abs(3 * d0)) {
    return 3 * d0;
  }
  return slope;
}

function makeSpline(values: number[]): Spline {
  const count = values.length;
  const h = new Array<number>(count - 1);
  const delta = new Array<number>(count - 1);

  for (let i = 0; i < count - 1; i += 1) {
    h[i] = KNOTS[i + 1].z - KNOTS[i].z;
    delta[i] = (values[i + 1] - values[i]) / h[i];
  }

  const slopes = new Array<number>(count).fill(0);
  slopes[0] = edgeSlope(h[0], h[1], delta[0], delta[1]);
  slopes[count - 1] = edgeSlope(h[count - 2], h[count - 3], delta[count - 2], delta[count - 3]);

  for (let i = 1; i < count - 1; i += 1) {
    if (delta[i - 1] * delta[i] <= 0) {
      slopes[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      slopes[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }

  return {
    at(z: number) {
      const clamped = Math.min(Math.max(z, KNOTS[0].z), KNOTS[count - 1].z);
      let low = 0;
      let high = count - 1;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (KNOTS[middle].z > clamped) high = middle;
        else low = middle;
      }

      const i = Math.min(Math.max(low, 0), count - 2);
      const interval = h[i];
      const t = (clamped - KNOTS[i].z) / interval;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;

      return {
        value:
          h00 * values[i] +
          h10 * interval * slopes[i] +
          h01 * values[i + 1] +
          h11 * interval * slopes[i + 1],
        slope:
          ((6 * t2 - 6 * t) / interval) * values[i] +
          (3 * t2 - 4 * t + 1) * slopes[i] +
          ((-6 * t2 + 6 * t) / interval) * values[i + 1] +
          (3 * t2 - 2 * t) * slopes[i + 1],
      };
    },
  };
}

const radiusSpline = makeSpline(KNOTS.map((knot) => knot.r));
const axisSpline = makeSpline(KNOTS.map((knot) => knot.y));

export function sampleA350Station(z: number): A350Station {
  const radius = radiusSpline.at(z);
  const axis = axisSpline.at(z);
  return {
    z,
    r: Math.max(0.018, radius.value),
    y: axis.value,
    dr: radius.slope,
    dy: axis.slope,
  };
}

export function sampleA350Spine(z0: number, z1: number, count: number): A350Station[] {
  return Array.from({ length: count }, (_, index) => {
    const t = count <= 1 ? 0 : index / (count - 1);
    return sampleA350Station(z0 + (z1 - z0) * t);
  });
}

export interface A350ShellOptions {
  capStart?: boolean;
  capEnd?: boolean;
}

/** Outward-wound swept shell with A350-specific nose-to-tail UVs. */
export function buildA350Shell(
  stations: A350Station[],
  phiStart: number,
  phiEnd: number,
  segments: number,
  options: A350ShellOptions = {},
): THREE.BufferGeometry {
  const rows = stations.length;
  const columns = segments + 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rows; i += 1) {
    const station = stations[i];
    for (let j = 0; j < columns; j += 1) {
      const t = j / segments;
      const phi = phiStart + (phiEnd - phiStart) * t;
      const sine = Math.sin(phi);
      const cosine = Math.cos(phi);
      positions.push(station.r * sine, station.y + station.r * cosine, station.z);

      const nx = station.r * sine;
      const ny = station.r * cosine;
      const nz = -station.dr * station.r - station.dy * station.r * cosine;
      const length = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / length, ny / length, nz / length);
      uvs.push(
        (Math.PI - phi) / (2 * Math.PI),
        (station.z - A350_AIRCRAFT.noseZ) / A350_AIRCRAFT.length,
      );
    }
  }

  for (let i = 0; i < rows - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * columns + j;
      const b = (i + 1) * columns + j;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, c, a, c, d);
    }
  }

  if (options.capStart) {
    const station = stations[0];
    const center = positions.length / 3;
    positions.push(0, station.y, station.z);
    normals.push(0, 0, -1);
    uvs.push(0.5, 0);
    for (let j = 0; j < segments; j += 1) indices.push(center, j, j + 1);
  }

  if (options.capEnd) {
    const station = stations[rows - 1];
    const base = (rows - 1) * columns;
    const center = positions.length / 3;
    positions.push(0, station.y, station.z);
    normals.push(0, 0, 1);
    uvs.push(0.5, 1);
    for (let j = 0; j < segments; j += 1) {
      indices.push(center, base + j + 1, base + j);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildA350SurfacePatch(
  z0: number,
  z1: number,
  phiStart: number,
  phiEnd: number,
  rows = 3,
  segments = 3,
  offset = 0.025,
): THREE.BufferGeometry {
  const stations = sampleA350Spine(z0, z1, rows).map((station) => ({
    ...station,
    r: station.r + offset,
  }));
  return buildA350Shell(stations, phiStart, phiEnd, segments);
}

interface FairingStation {
  z: number;
  width: number;
  height: number;
  y: number;
}

export function buildA350WingBodyFairing(): THREE.BufferGeometry {
  const stations: FairingStation[] = [
    { z: -9.2, width: 0.04, height: 0.03, y: -0.78 },
    { z: -8.2, width: 0.5, height: 0.18, y: -0.76 },
    { z: -6.8, width: 1.05, height: 0.38, y: -0.71 },
    { z: -4.8, width: 1.52, height: 0.58, y: -0.65 },
    { z: -2.2, width: 1.78, height: 0.67, y: -0.61 },
    { z: 0.8, width: 1.82, height: 0.66, y: -0.61 },
    { z: 3.4, width: 1.7, height: 0.59, y: -0.64 },
    { z: 5.8, width: 1.34, height: 0.44, y: -0.7 },
    { z: 7.7, width: 0.72, height: 0.24, y: -0.75 },
    { z: 8.8, width: 0.04, height: 0.03, y: -0.79 },
  ];
  const segments = 24;
  const columns = segments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i += 1) {
    const station = stations[i];
    for (let j = 0; j < columns; j += 1) {
      const phi = -Math.PI + (2 * Math.PI * j) / segments;
      positions.push(
        station.width * Math.sin(phi),
        station.y + station.height * Math.cos(phi),
        station.z,
      );
      uvs.push(j / segments, i / (stations.length - 1));
    }
  }

  for (let i = 0; i < stations.length - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * columns + j;
      const b = (i + 1) * columns + j;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }

  const startCenter = positions.length / 3;
  positions.push(0, stations[0].y, stations[0].z);
  uvs.push(0.5, 0);
  for (let j = 0; j < segments; j += 1) indices.push(startCenter, j, j + 1);

  const endBase = (stations.length - 1) * columns;
  const endCenter = positions.length / 3;
  positions.push(0, stations[stations.length - 1].y, stations[stations.length - 1].z);
  uvs.push(0.5, 1);
  for (let j = 0; j < segments; j += 1) {
    indices.push(endCenter, endBase + j + 1, endBase + j);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

interface DorsalStation {
  z: number;
  width: number;
  base: number;
  top: number;
}

const DORSAL_STATIONS: DorsalStation[] = [
  { z: 20.9, width: 0.08, base: 4.05, top: 4.12 },
  { z: 21.9, width: 0.24, base: 4.1, top: 4.55 },
  { z: 23.1, width: 0.44, base: 4.12, top: 5.15 },
  { z: 24.4, width: 0.58, base: 4.08, top: 5.82 },
  { z: 25.7, width: 0.54, base: 3.98, top: 6.43 },
  { z: 27.0, width: 0.38, base: 3.77, top: 6.98 },
  { z: 28.4, width: 0.18, base: 3.45, top: 7.3 },
];

export function buildA350DorsalGeometry(): THREE.BufferGeometry {
  const segments = 12;
  const columns = segments + 1;
  const positions: number[] = [];
  const indices: number[] = [];

  for (const station of DORSAL_STATIONS) {
    for (let j = 0; j < columns; j += 1) {
      const theta = Math.PI * (1 - j / segments);
      positions.push(
        station.width * Math.cos(theta),
        station.base + (station.top - station.base) * Math.pow(Math.sin(theta), 0.72),
        station.z,
      );
    }
  }

  for (let i = 0; i < DORSAL_STATIONS.length - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * columns + j;
      const b = (i + 1) * columns + j;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
