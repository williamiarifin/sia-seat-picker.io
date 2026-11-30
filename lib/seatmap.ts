import type {
  AircraftType,
  CabinClass,
  CabinConfig,
  Seat,
  SeatStatus,
} from "./types";

export interface AircraftDimensions {
  length: number;
  noseZ: number;
  tailZ: number;
  fuselageRadius: number;
  cabinRadius: number;
  fuselageAxisY: number;
  floorY: number;
  wingSpan: number;
  cabinFrontZ: number;
  cabinRearZ: number;
}

export interface SeatMapData {
  aircraft: AircraftType;
  dimensions: AircraftDimensions;
  cabins: CabinConfig[];
  exitRows: Set<number>;
  seats: Seat[];
}

// ---------------------------------------------------------------------------
// Aircraft geometry (metres).
// ---------------------------------------------------------------------------
export const AIRCRAFT: AircraftDimensions = {
  length: 39.5,
  noseZ: -19.75,
  tailZ: 19.75,
  fuselageRadius: 1.88,
  cabinRadius: 1.72,
  fuselageAxisY: 0.95,
  floorY: 0,
  wingSpan: 35.8,
  cabinFrontZ: -14.0,
  cabinRearZ: 12.6,
};

export const A350_AIRCRAFT: AircraftDimensions = {
  length: 66.8,
  noseZ: -33.4,
  tailZ: 33.4,
  fuselageRadius: 2.98,
  cabinRadius: 2.72,
  fuselageAxisY: 1.35,
  floorY: 0,
  wingSpan: 64.75,
  cabinFrontZ: -23.5,
  cabinRearZ: 16.5,
};

// ---------------------------------------------------------------------------
// Cabin layouts. Real SIA 737-800s are two-class; both layouts here are
// illustrative three-class demo configs.
// ---------------------------------------------------------------------------
export const CABINS: CabinConfig[] = [
  {
    class: "first",
    label: "First",
    startRow: 1,
    rows: 2,
    letters: ["A", "C", "D", "F"],
    aisleLetters: ["C", "D"],
    pitch: 0.965,
    xByLetter: { A: -1.18, C: -0.48, D: 0.48, F: 1.18 },
    seatWidth: 0.62,
    basePrice: 890,
    dividerAfter: 0.35,
  },
  {
    class: "business",
    label: "Business",
    startRow: 3,
    rows: 4,
    letters: ["A", "C", "D", "F"],
    aisleLetters: ["C", "D"],
    pitch: 0.864,
    xByLetter: { A: -1.16, C: -0.52, D: 0.52, F: 1.16 },
    seatWidth: 0.54,
    basePrice: 520,
    dividerAfter: 0.35,
  },
  {
    class: "economy",
    label: "Economy",
    startRow: 7,
    rows: 23,
    letters: ["A", "B", "C", "D", "E", "F"],
    aisleLetters: ["C", "D"],
    pitch: 0.762,
    xByLetter: { A: -1.34, B: -0.9, C: -0.46, D: 0.46, E: 0.9, F: 1.34 },
    seatWidth: 0.44,
    basePrice: 180,
    dividerAfter: 0,
  },
];

export const A350_CABINS: CabinConfig[] = [
  {
    class: "first",
    label: "First",
    startRow: 1,
    rows: 3,
    // 1-2-1 suites
    letters: ["A", "D", "G", "J"],
    aisleLetters: ["D", "G"],
    pitch: 1.05,
    xByLetter: { A: -2.05, D: -0.65, G: 0.65, J: 2.05 },
    seatWidth: 0.72,
    basePrice: 1890,
    dividerAfter: 0.45,
  },
  {
    class: "business",
    label: "Business",
    startRow: 4,
    rows: 4,
    // 2-2-2
    letters: ["A", "C", "D", "F", "G", "J"],
    aisleLetters: ["C", "D", "F", "G"],
    pitch: 0.95,
    xByLetter: {
      A: -2.12,
      C: -1.35,
      D: -0.38,
      F: 0.38,
      G: 1.35,
      J: 2.12,
    },
    seatWidth: 0.58,
    basePrice: 1290,
    dividerAfter: 0.45,
  },
  {
    class: "economy",
    label: "Economy",
    startRow: 8,
    rows: 32,
    // 3-3-3
    letters: ["A", "B", "C", "D", "E", "F", "G", "H", "J"],
    aisleLetters: ["C", "D", "F", "G"],
    pitch: 0.81,
    xByLetter: {
      A: -2.12,
      B: -1.62,
      C: -1.12,
      D: -0.52,
      E: 0,
      F: 0.52,
      G: 1.12,
      H: 1.62,
      J: 2.12,
    },
    seatWidth: 0.44,
    basePrice: 680,
    dividerAfter: 0,
  },
];

export const EXIT_ROWS = new Set([12, 13]);
export const A350_EXIT_ROWS = new Set([17, 18, 29, 30]);

export const CABIN_BY_CLASS = Object.fromEntries(
  CABINS.map((cabin) => [cabin.class, cabin]),
) as Record<CabinClass, CabinConfig>;

export const A350_CABIN_BY_CLASS = Object.fromEntries(
  A350_CABINS.map((cabin) => [cabin.class, cabin]),
) as Record<CabinClass, CabinConfig>;

// ---------------------------------------------------------------------------
// Deterministic occupancy so the server and client render the same plane.
// ---------------------------------------------------------------------------
function mulberry32(seed: number) {
  return function random() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function priceZone(
  aircraft: AircraftType,
  cabin: CabinClass,
  cabinConfig: CabinConfig,
  row: number,
): { delta: number; zone: string } {
  if (cabin === "first") return { delta: 0, zone: "First suite" };
  if (cabin === "business") return { delta: 0, zone: "Business cabin" };

  const exitRows = aircraft === "Airbus A350-900" ? A350_EXIT_ROWS : EXIT_ROWS;
  const economyStart = cabinConfig.startRow;
  const economyEnd = economyStart + cabinConfig.rows - 1;
  const longHaul = aircraft === "Airbus A350-900";

  if (exitRows.has(row)) {
    return {
      delta: longHaul ? 160 : 80,
      zone: "Exit row · extra legroom",
    };
  }
  if (row >= economyStart && row <= economyStart + 2) {
    return { delta: longHaul ? 90 : 45, zone: "Forward economy" };
  }
  if (row >= economyEnd - 3) {
    return { delta: longHaul ? -60 : -35, zone: "Rear economy" };
  }
  return { delta: 0, zone: "Economy" };
}

function buildSeats(
  aircraft: AircraftType,
  dimensions: AircraftDimensions,
  cabins: CabinConfig[],
  exitRows: Set<number>,
): Seat[] {
  const seats: Seat[] = [];
  let z = dimensions.cabinFrontZ;

  for (const cabin of cabins) {
    for (let offset = 0; offset < cabin.rows; offset += 1) {
      const row = cabin.startRow + offset;

      for (const letter of cabin.letters) {
        const label = `${row}${letter}`;
        const id = aircraft === "Airbus A350-900" ? `a350-${label}` : label;
        const isWindow =
          letter === cabin.letters[0] ||
          letter === cabin.letters[cabin.letters.length - 1];
        const isAisle = cabin.aisleLetters.includes(letter);

        const { delta, zone } = priceZone(aircraft, cabin.class, cabin, row);
        const longHaul = aircraft === "Airbus A350-900";
        const positionDelta =
          cabin.class === "economy"
            ? isWindow
              ? longHaul
                ? 35
                : 20
              : isAisle
                ? longHaul
                  ? 20
                  : 10
                : 0
            : 0;

        const rng = mulberry32(hashString(id));
        const loadFactor =
          cabin.class === "economy" &&
          row > cabin.startRow + cabin.rows * 0.6
            ? 0.55
            : 0.34;
        const status: SeatStatus = rng() < loadFactor ? "occupied" : "available";

        seats.push({
          id,
          label,
          aircraft,
          row,
          letter,
          cabin: cabin.class,
          x: cabin.xByLetter[letter],
          z,
          price: cabin.basePrice + delta + positionDelta,
          status,
          isExitRow: exitRows.has(row),
          isWindow,
          isAisle,
          isExtraLegroom: exitRows.has(row),
          zone,
        });
      }

      z += cabin.pitch;
    }

    z += cabin.dividerAfter;
  }

  return seats;
}

export const SEATS: Seat[] = buildSeats(
  "Boeing 737-800",
  AIRCRAFT,
  CABINS,
  EXIT_ROWS,
);

export const A350_SEATS: Seat[] = buildSeats(
  "Airbus A350-900",
  A350_AIRCRAFT,
  A350_CABINS,
  A350_EXIT_ROWS,
);

export const SEAT_MAPS: Record<AircraftType, SeatMapData> = {
  "Boeing 737-800": {
    aircraft: "Boeing 737-800",
    dimensions: AIRCRAFT,
    cabins: CABINS,
    exitRows: EXIT_ROWS,
    seats: SEATS,
  },
  "Airbus A350-900": {
    aircraft: "Airbus A350-900",
    dimensions: A350_AIRCRAFT,
    cabins: A350_CABINS,
    exitRows: A350_EXIT_ROWS,
    seats: A350_SEATS,
  },
};

export const SEAT_BY_ID = new Map(
  [...SEATS, ...A350_SEATS].map((seat) => [seat.id, seat]),
);

export const TOTAL_SEATS = SEATS.length;
export const A350_TOTAL_SEATS = A350_SEATS.length;

export function seatMapForAircraft(aircraft: AircraftType): SeatMapData {
  return SEAT_MAPS[aircraft];
}

export function seatsForAircraft(aircraft: AircraftType): Seat[] {
  return SEAT_MAPS[aircraft].seats;
}

export function seatById(id: string | null | undefined): Seat | undefined {
  if (!id) return undefined;
  return SEAT_BY_ID.get(id);
}

export function seatsInCabin(
  cabin: CabinClass,
  aircraft: AircraftType = "Boeing 737-800",
): Seat[] {
  return SEAT_MAPS[aircraft].seats.filter((seat) => seat.cabin === cabin);
}

export function seatsForRow(
  row: number,
  aircraft: AircraftType = "Boeing 737-800",
): Seat[] {
  return SEAT_MAPS[aircraft].seats.filter((seat) => seat.row === row);
}

export function cabinRows(
  cabin: CabinClass,
  aircraft: AircraftType = "Boeing 737-800",
): number[] {
  const config = SEAT_MAPS[aircraft].cabins.find((item) => item.class === cabin);
  if (!config) return [];
  return Array.from({ length: config.rows }, (_, i) => config.startRow + i);
}

/** World-space point at the centre of a seat cushion. */
export function seatWorldPosition(seat: Seat): [number, number, number] {
  return [seat.x, 0.46, seat.z];
}

/** World-space Z where each cabin begins/ends, for labels and bulkheads. */
export function cabinExtent(
  cabin: CabinClass,
  aircraft: AircraftType = "Boeing 737-800",
): { front: number; rear: number } {
  const seats = SEAT_MAPS[aircraft].seats.filter((seat) => seat.cabin === cabin);
  if (seats.length === 0) return { front: 0, rear: 0 };
  return { front: seats[0].z, rear: seats[seats.length - 1].z };
}

export const AISLE_X = 0;
