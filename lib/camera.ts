import { seatById } from "./seatmap";
import type { AircraftType, CabinClass, Seat, Step } from "./types";

export interface Pose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/**
 * Camera presets per booking step. The SceneDirector damps between these so
 * the aircraft feels like one continuous object rather than six pages.
 */
export const STEP_POSE: Record<Step, Pose> = {
  // 737-800 presets. The aircraft is 39.5 m long and 35.8 m wide, so hero
  // shots need a long lens from far away (~80 m).
  search: {
    position: [-60, 32, 66],
    target: [-10, -2, -3],
    fov: 32,
  },
  results: {
    position: [64, 26, 44],
    target: [-6, 1, 0],
    fov: 32,
  },
  passengers: {
    position: [-50, 46, -42],
    target: [0, 0.5, 0],
    fov: 34,
  },
  // The seat page takes over the camera entirely once a seat is picked.
  // ~82 m up with a 32° lens gives ~47 m of vertical coverage.
  seats: {
    position: [0, 82, 3.2],
    target: [0, 0, 0.4],
    fov: 32,
  },
  // Inside the cabin, looking aft down the aisle.
  review: {
    position: [0.35, 1.75, -8.5],
    target: [0, 1.0, 5],
    fov: 62,
  },
  confirmation: {
    position: [70, 48, 96],
    target: [0, 1, 0],
    fov: 30,
  },
};

/** Aircraft-aware step poses. The A350 is ~1.7× larger than the 737. */
export function poseForStep(
  step: Step,
  aircraft: AircraftType = "Boeing 737-800",
): Pose {
  const pose = STEP_POSE[step];
  if (aircraft === "Boeing 737-800") return pose;

  if (step === "review") {
    return {
      position: [0.35, 1.75, -17],
      target: [0, 1, 12],
      fov: 62,
    };
  }

  const scale = 1.7;
  return {
    position: [
      pose.position[0] * scale,
      pose.position[1] * scale,
      pose.position[2] * scale,
    ],
    target: [
      pose.target[0] * scale,
      pose.target[1] * scale,
      pose.target[2] * scale,
    ],
    fov: pose.fov,
  };
}

/**
 * In-seat camera pose. You stand in an aisle diagonally in front of the
 * chosen row, at eye height, looking back and down at the seat so the window
 * and the cabin ahead both read. Premium cabins get a little more standoff.
 */
export function seatViewPose(seat: Seat): Pose {
  const premium = seat.cabin !== "economy";
  const isA350 = seat.aircraft === "Airbus A350-900";

  // Stand in the nearest aisle. The A350 has two cabin aisles (three in the
  // 1-2-1 First layout); the 737 has one central aisle.
  let eyeX: number;
  if (!isA350) {
    eyeX = seat.x < 0 ? 0.16 : -0.16;
  } else {
    const aisleMagnitude =
      seat.cabin === "first" ? 1.35 : seat.cabin === "business" ? 0.865 : 0.82;
    const side = seat.x < 0 ? -1 : 1;
    eyeX = side * aisleMagnitude - side * 0.08;
  }

  const eyeY = premium ? 1.6 : 1.58;
  // Stand one row forward in the aisle and turn back toward the seat, so the
  // view is a clean three-quarter of the seat with the window behind it
  // instead of a wall of headrests.
  const eyeZ = seat.z - (premium ? 1.25 : 1.15);

  return {
    position: [eyeX, eyeY, eyeZ],
    target: [seat.x, premium ? 0.9 : 0.82, seat.z + 0.1],
    fov: premium ? 58 : isA350 ? 60 : 62,
  };
}

/** Waypoint above the row used to shape the fly-in curve. */
export function approachPose(seat: Seat): Pose {
  const isA350 = seat.aircraft === "Airbus A350-900";
  return {
    position: [seat.x * 0.55, isA350 ? 13.5 : 9.5, seat.z + 3.2],
    target: [seat.x * 0.6, 0, seat.z],
    fov: 36,
  };
}

/** Wide cabin shot used while the confirm card is open. */
export function confirmingPose(seat: Seat): Pose {
  const pose = seatViewPose(seat);
  return {
    position: [pose.position[0], pose.position[1] + 0.05, pose.position[2] - 0.3],
    target: [pose.target[0], pose.target[1] + 0.06, pose.target[2]],
    fov: pose.fov + 6,
  };
}

export function seatCabinLabel(seatId: string | null | undefined): CabinClass | null {
  return seatById(seatId)?.cabin ?? null;
}
