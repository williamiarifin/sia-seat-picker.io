"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { JSX } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";

import { useBooking } from "@/lib/store";
import { seatsInCabin } from "@/lib/seatmap";
import { cabinColor, statusColor } from "@/lib/theme";
import type { AircraftType, CabinClass, Seat, SeatFilter } from "@/lib/types";
import { buildSeatParts, type SeatParts } from "./seatGeometry";
import { getSeatSurfaceMaps, type SeatSurfaceKind } from "./seatTextures";

/**
 * Moving between the three overlapping instanced meshes of the same seat fires
 * pointerout/pointermove in quick succession, which would make the hover lift
 * flicker. Debounce the clear instead of clearing instantly.
 */
let clearHoverTimer: ReturnType<typeof setTimeout> | null = null;

function cancelHoverClear() {
  if (clearHoverTimer !== null) {
    clearTimeout(clearHoverTimer);
    clearHoverTimer = null;
  }
}

function scheduleHoverClear() {
  cancelHoverClear();
  clearHoverTimer = setTimeout(() => {
    useBooking.getState().hoverSeat(null);
    document.body.style.cursor = "";
    clearHoverTimer = null;
  }, 70);
}

function seatPassesFilter(seat: Seat, filter: SeatFilter): boolean {
  if (filter.cabin !== "all" && seat.cabin !== filter.cabin) return false;
  if (filter.window && !seat.isWindow) return false;
  if (filter.aisle && !seat.isAisle) return false;
  if (filter.exitRow && !seat.isExitRow) return false;
  if (filter.extraLegroom && !seat.isExtraLegroom) return false;
  if (filter.maxPrice !== null && seat.price > filter.maxPrice) return false;
  return true;
}

interface SeatSurfaceStyle {
  kind: SeatSurfaceKind;
  normalScale: number;
  envMapIntensity: number;
}

const UPHOLSTERY_STYLE: Record<CabinClass, SeatSurfaceStyle> = {
  first: { kind: "nappa", normalScale: 0.5, envMapIntensity: 0.9 },
  business: { kind: "leather", normalScale: 0.6, envMapIntensity: 0.82 },
  economy: { kind: "fabric", normalScale: 0.7, envMapIntensity: 0.66 },
};

interface SeatSetProps {
  cabin: CabinClass;
  parts: SeatParts;
  seats: Seat[];
}

function SeatSet({ cabin, parts, seats }: SeatSetProps) {
  const count = seats.length;

  const upholsteryRef = useRef<THREE.InstancedMesh>(null);
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const accentRef = useRef<THREE.InstancedMesh>(null);

  const hoveredSeatId = useBooking((state) => state.hoveredSeatId);
  const selectedSeatId = useBooking((state) => state.selectedSeatId);
  const assignedSeatIds = useBooking((state) => state.seats);
  const filter = useBooking((state) => state.filter);
  const hoverSeat = useBooking((state) => state.hoverSeat);
  const selectSeat = useBooking((state) => state.selectSeat);

  const surfaces = useMemo(() => {
    const style = UPHOLSTERY_STYLE[cabin];
    return {
      upholstery: getSeatSurfaceMaps(style.kind),
      metal: getSeatSurfaceMaps("brushed"),
      upholsteryNormalScale: new THREE.Vector2(
        style.normalScale,
        style.normalScale,
      ),
      frameNormalScale: new THREE.Vector2(0.45, 0.45),
      accentNormalScale: new THREE.Vector2(0.35, 0.35),
      envMapIntensity: style.envMapIntensity,
    };
  }, [cabin]);

  const palette = useMemo(() => {
    const base = new THREE.Color(cabinColor[cabin].base);
    const glow = new THREE.Color(cabinColor[cabin].glow);
    const dim = new THREE.Color(cabinColor[cabin].dim);
    const occupied = new THREE.Color(statusColor.occupied);
    const selected = new THREE.Color(statusColor.selected);
    const paper = new THREE.Color("#e9edf2");
    const graphite = new THREE.Color("#262c34");
    const gold = new THREE.Color("#d9b15c");
    const cream = new THREE.Color("#f1e4c6");

    const accentBase = gold
      .clone()
      .lerp(cream, 0.42)
      .lerp(base, cabin === "first" ? 0.35 : 0.16);

    return {
      dim,
      upholstery: {
        base,
        glow,
        selected,
        // Occupied fabric/leather stays a subdued slate but keeps a hint of the
        // cabin hue and a little lift so it never collapses into a black blob.
        occupied: occupied.clone().lerp(base, 0.2).lerp(paper, 0.06),
      },
      frame: {
        // Brushed dark graphite with a trace of the cabin colour.
        base: graphite.clone().lerp(base, 0.14),
        glow: glow.clone().lerp(graphite, 0.22),
        selected: selected.clone().lerp(graphite, 0.2),
        occupied: graphite.clone().lerp(occupied, 0.6),
      },
      accent: {
        // Gold/cream piping that picks up a touch of the cabin palette.
        base: accentBase,
        glow: glow.clone().lerp(cream, 0.28),
        selected: selected.clone().lerp(cream, 0.24),
        occupied: occupied.clone().lerp(accentBase, 0.45).lerp(graphite, 0.12),
      },
    };
  }, [cabin]);

  useLayoutEffect(() => {
    const upholstery = upholsteryRef.current;
    const frameMesh = frameRef.current;
    const accentMesh = accentRef.current;
    if (!upholstery || !frameMesh || !accentMesh) return;

    upholstery.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    frameMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    accentMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const matrix = new THREE.Matrix4();
    const upholsteryColor = new THREE.Color();
    const frameColor = new THREE.Color();
    const accentColor = new THREE.Color();

    for (let index = 0; index < seats.length; index += 1) {
      const seat = seats[index];
      const isHovered = seat.id === hoveredSeatId;
      const isSelected =
        seat.id === selectedSeatId || assignedSeatIds.includes(seat.id);
      const isOccupied = seat.status === "occupied";
      const lift = isSelected ? 0.06 : isHovered ? 0.04 : 0;

      matrix.makeTranslation(seat.x, lift, seat.z);
      upholstery.setMatrixAt(index, matrix);
      frameMesh.setMatrixAt(index, matrix);
      accentMesh.setMatrixAt(index, matrix);

      if (isOccupied) {
        upholsteryColor.copy(palette.upholstery.occupied);
        frameColor.copy(palette.frame.occupied);
        accentColor.copy(palette.accent.occupied);
      } else if (isSelected) {
        upholsteryColor.copy(palette.upholstery.selected);
        frameColor.copy(palette.frame.selected);
        accentColor.copy(palette.accent.selected);
      } else if (isHovered) {
        upholsteryColor.copy(palette.upholstery.glow);
        frameColor.copy(palette.frame.glow);
        accentColor.copy(palette.accent.glow);
      } else {
        upholsteryColor.copy(palette.upholstery.base);
        frameColor.copy(palette.frame.base);
        accentColor.copy(palette.accent.base);
      }

      if (!seatPassesFilter(seat, filter)) {
        upholsteryColor.lerp(palette.dim, 0.72).multiplyScalar(0.55);
        frameColor.lerp(palette.dim, 0.72).multiplyScalar(0.5);
        accentColor.lerp(palette.dim, 0.72).multiplyScalar(0.5);
      }

      upholstery.setColorAt(index, upholsteryColor);
      frameMesh.setColorAt(index, frameColor);
      accentMesh.setColorAt(index, accentColor);
    }

    upholstery.instanceMatrix.needsUpdate = true;
    frameMesh.instanceMatrix.needsUpdate = true;
    accentMesh.instanceMatrix.needsUpdate = true;
    if (upholstery.instanceColor) upholstery.instanceColor.needsUpdate = true;
    if (frameMesh.instanceColor) frameMesh.instanceColor.needsUpdate = true;
    if (accentMesh.instanceColor) accentMesh.instanceColor.needsUpdate = true;
  }, [seats, hoveredSeatId, selectedSeatId, assignedSeatIds, filter, palette]);

  const handleMove = (event: ThreeEvent<PointerEvent>) => {
    const instanceId = event.instanceId;
    if (instanceId === undefined) return;
    const seat = seats[instanceId];
    if (!seat) return;
    event.stopPropagation();
    cancelHoverClear();
    if (useBooking.getState().hoveredSeatId !== seat.id) hoverSeat(seat.id);
    document.body.style.cursor = seat.status === "available" ? "pointer" : "";
  };

  const handleOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    scheduleHoverClear();
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    const instanceId = event.instanceId;
    if (instanceId === undefined) return;
    const seat = seats[instanceId];
    if (!seat) return;
    event.stopPropagation();
    if (seat.status === "occupied") return;
    cancelHoverClear();
    document.body.style.cursor = "";
    selectSeat(seat.id);
  };

  const upholsteryMaps = surfaces.upholstery;
  const metalMaps = surfaces.metal;

  return (
    <group>
      <instancedMesh
        ref={upholsteryRef}
        args={[parts.upholstery, undefined, count]}
        frustumCulled={false}
        dispose={null}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        onClick={handleClick}
      >
        <meshStandardMaterial
          color="#ffffff"
          roughness={upholsteryMaps.roughnessMap ? 1 : 0.74}
          metalness={0.02}
          normalMap={upholsteryMaps.normalMap ?? undefined}
          normalScale={surfaces.upholsteryNormalScale}
          roughnessMap={upholsteryMaps.roughnessMap ?? undefined}
          envMapIntensity={surfaces.envMapIntensity}
        />
      </instancedMesh>
      <instancedMesh
        ref={frameRef}
        args={[parts.frame, undefined, count]}
        frustumCulled={false}
        dispose={null}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        onClick={handleClick}
      >
        <meshStandardMaterial
          color="#ffffff"
          roughness={metalMaps.roughnessMap ? 1 : 0.44}
          metalness={0.38}
          normalMap={metalMaps.normalMap ?? undefined}
          normalScale={surfaces.frameNormalScale}
          roughnessMap={metalMaps.roughnessMap ?? undefined}
          envMapIntensity={0.95}
        />
      </instancedMesh>
      <instancedMesh
        ref={accentRef}
        args={[parts.accent, undefined, count]}
        frustumCulled={false}
        dispose={null}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        onClick={handleClick}
      >
        <meshStandardMaterial
          color="#ffffff"
          roughness={metalMaps.roughnessMap ? 1 : 0.3}
          metalness={0.6}
          normalMap={metalMaps.normalMap ?? undefined}
          normalScale={surfaces.accentNormalScale}
          roughnessMap={metalMaps.roughnessMap ?? undefined}
          envMapIntensity={1.15}
        />
      </instancedMesh>
    </group>
  );
}

export function Seats({
  aircraft = "Boeing 737-800",
}: {
  aircraft?: AircraftType;
}): JSX.Element {
  const cabinSeats = useMemo(
    () => ({
      first: seatsInCabin("first", aircraft),
      business: seatsInCabin("business", aircraft),
      economy: seatsInCabin("economy", aircraft),
    }),
    [aircraft],
  );

  const parts = useMemo(
    () => ({
      first: buildSeatParts("first"),
      business: buildSeatParts("business"),
      economy: buildSeatParts("economy"),
    }),
    [],
  );

  useEffect(
    () => () => {
      for (const set of Object.values(parts)) {
        set.upholstery.dispose();
        set.frame.dispose();
        set.accent.dispose();
      }
    },
    [parts],
  );

  useEffect(
    () => () => {
      document.body.style.cursor = "";
      cancelHoverClear();
      useBooking.getState().hoverSeat(null);
    },
    [],
  );

  return (
    <group>
      <SeatSet cabin="first" parts={parts.first} seats={cabinSeats.first} />
      <SeatSet cabin="business" parts={parts.business} seats={cabinSeats.business} />
      <SeatSet cabin="economy" parts={parts.economy} seats={cabinSeats.economy} />
    </group>
  );
}
