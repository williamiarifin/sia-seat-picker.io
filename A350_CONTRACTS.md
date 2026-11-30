# A350 implementation contracts

Shared data is already in `lib/types.ts` and `lib/seatmap.ts`. Do not modify `lib/`.

```ts
type AircraftType = "Boeing 737-800" | "Airbus A350-900";

A350_AIRCRAFT = {
  length: 66.8, noseZ: -33.4, tailZ: 33.4,
  fuselageRadius: 2.98, cabinRadius: 2.72,
  fuselageAxisY: 1.35, floorY: 0, wingSpan: 64.75,
  cabinFrontZ: -23.5, cabinRearZ: 16.5,
};

A350_CABINS: CabinConfig[] // first rows 1-3 (1-2-1), business 4-7 (2-2-2),
                           // economy 8-39 (3-3-3)
A350_SEATS: Seat[]         // 324 seats, unique ids like "a350-8A", label "8A"
A350_EXIT_ROWS: Set([17, 18, 29, 30])

cabinExtent(cabin, "Airbus A350-900") -> { front, rear }
```

World coordinates: metres. +X starboard, +Y up, +Z aft, nose at -Z. Cabin floor y=0.
`sceneState.reveal`: 0 = roof cut away for the top-down map, 1 = enclosed.
`sceneState.inside`: 0 outside, 1 inside the cabin.

## Agent A — exterior

Own ONLY new files under `components/aircraft/` whose names start with `A350` or `a350`.
Required export:

```tsx
// components/aircraft/A350.tsx
export function A350(): JSX.Element
```

Build a semi-realistic procedural Airbus A350-900 at the dimensions above:
swept fuselage with nose/tail, swept wings + winglets, two engines on pylons,
horizontal/vertical stabilisers, landing gear, navy/gold abstract livery.
Split the fuselage roof from walls/belly and fade the roof from `sceneState.reveal`.
`side: THREE.FrontSide` on the exterior shell. No lights, no post-processing, no
network textures. Target under 120k triangles. Cache generated canvas textures.
You may create local geometry helpers; do not edit existing 737 files.

## Agent B — cabin

Own ONLY new files under `components/cabin/` whose names start with `A350Cabin` or `a350Cabin`.
Required export:

```tsx
// components/cabin/A350Cabin.tsx
export function A350Cabin(): JSX.Element
```

Build the A350 interior only (no seats — `Seats.tsx` handles those): floor/carpet,
wide curved sidewalls with real window cut-outs aligned to `A350_SEATS` row Zs,
overhead bins, PSU strips, ceiling, warm light strips, forward/rear galleys,
lavatories, bulkheads/curtains between the three cabins. Interior surfaces must
be visible from inside (`DoubleSide` or inward-facing). Roof/bins fade in with
`sceneState.reveal`, exactly like the existing `Cabin.tsx`; hide the roof group
in the overview so seats remain readable. Use `A350_AIRCRAFT` and `cabinExtent`
for dimensions, not hardcoded 737 positions. No lights. Target under 100k tris.

## Hard rules for both

- `"use client"`, strict TypeScript, no `any`, no `@ts-ignore`, no TODO/console.log.
- No npm install, no dev server, no build. `npx tsc --noEmit` is allowed; only
  fix errors in your own files.
- Do not edit package.json, lib/, existing 737 aircraft/cabin files, or each other's files.
- Visual target: same semi-realistic navy/gold studio language as the 737, but
  visibly wider/longer for the A350. The A350 cabin must read as 3-3-3 economy.
