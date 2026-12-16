# Architecture — Living GitHub Profile ("Midnight Pursuit" Edition)

## 1. Single Source of Truth

All three rendering targets consume one shared pipeline:

1. **Data Loader & Validator (`src/github/`)**: Validates real GitHub GraphQL contribution data (`1,250` contributions, `367` days, `53` weeks) and aggregates public repository languages via GitHub REST API.
2. **City Scene Model (`src/city/sceneModel.ts`)**: Splits the 53 calendar weeks chronologically into **4 districts (~14 weeks each)** arranged in a **2×2 grid** separated by a central **canal cross** with **bridges** and a **closed road pursuit circuit**.
3. **Isometric Projection (`src/city/projection.ts`)**: Shared `(1,1,1)` orthographic projection and canvas bounding-box fitter used by both Three.js and SVG/GIF exporters.
4. **Pursuit Timeline (`src/pursuit/timeline.ts`)**: Pure, deterministic, periodic (`LOOP_SECONDS = 12`) animation timeline exporting `thiefPoseAt(t)`, `policePoseAt(i, t)`, `helicopterPoseAt(t)`, `searchlightAt(t)`, `theftScheduleFor(plots)`, and `markerStateAt(date, t)`.

## 2. Contribution Mapping & Data Integrity

- **1 date = 1 plot**: Dates and counts are deep-frozen and never mutated.
- **Zero-contribution days (`count === 0`)**: Paved empty plots with dim cyan markers; thief car temporarily steals and regrows markers within each periodic loop.
- **Active contribution days (`count > 0`)**: Buildings (`tower`, `spire`, `terraced`, `courtyard`) scaled via `computeBuildingHeight` log scale; **never** touched, hidden, or recolored by the pursuit.
- **Zero fabricated counters**: HUD shows real empty-day counts and decorative pursuit mood indicators (`PURSUIT`, heat bar, `TARGET LOCKED`) with `"Visual effect only. Contribution data unchanged."`.
