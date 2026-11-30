"use client";

import type { JSX } from "react";

import { A350Engines } from "./A350Engines";
import { A350Fuselage } from "./A350Fuselage";
import { A350Gear } from "./A350Gear";
import { A350Tail } from "./A350Tail";
import { A350Wings } from "./A350Wings";

/** Procedural Airbus A350-900 exterior in world metres. */
export function A350(): JSX.Element {
  return (
    <group name="airbus-a350-900">
      <A350Fuselage />
      <A350Wings />
      <A350Engines />
      <A350Tail />
      <A350Gear />
    </group>
  );
}
