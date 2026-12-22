# Implementation Correction Report — V6 (Sabarmati Riverfront Real-Map Edition)

## 1. Root Causes Fixed (from `docs/V6_FAILURE_AUDIT.md`)
1. **Real OpenStreetMap Layout**: Replaced the 2×2 square grid with a static Overpass snapshot (`data/map/sabarmati-ahmedabad.osm.json`, 20,054 elements) centered on the Sabarmati Riverfront (Ellis Bridge to Nehru Bridge, Ahmedabad). Added `© OpenStreetMap contributors` attribution to `index.html` and `README.md`.
2. **368-Day Hilbert Parcel Mapping (`src/map/parcelMapper.ts`)**: All 368 GitHub contribution days map deterministically to 368 unique real OSM building footprints across 4 chronological districts ordered by a 2D Hilbert curve. The data layer is frozen and verified via `computeDataLayerHash()`.
3. **Closed Bridge-Crossing Pursuit Loop (`src/map/roadGraph.ts`)**: Built a road graph from 571 OSM roads and 49 bridge segments, generating a 1,170 m closed pursuit circuit crossing the Sabarmati River on 2 real bridges.
4. **Modular Facade Kit (`src/city/modularFacades.ts`)**: Implemented 10 modular architectural templates with `InstancedMesh` windows (varied warm/cool/off lighting), rooftop mechanical/tank/antenna units, and subtle monotonic contribution intensity beacons.
5. **Night HDRI & Draw-Call Counter (`src/main.ts`, `src/assets/assetRegistry.ts`)**: Loaded Poly Haven CC0 `moonless_golf_1k.hdr` via `RGBELoader` + `PMREMGenerator`, removed hard ground plane edges via continuous 2,800 m horizon terrain + matched fog, and fixed `renderer.info.autoReset = false` so accumulated draw calls report accurately (`~2,484` draws vs. the broken `1 draws`). Telemetry is hidden unless `?debug=1`.
6. **GLB Pursuit Actors & Volumetric Searchlight (`src/pursuit/pursuitActors.ts`)**: Integrated user-supplied GLBs (`suspect_car.glb`, `tank.glb`, `helicopter.glb`, `anbulence_helicopter.glb`, `pet.glb`, `building.glb`) plus `ferrari.glb` and `Soldier.glb`, replaced the flat pink searchlight with a Fresnel-attenuated volumetric cone, fixed `Soldier.glb` scaling, and defaulted vehicle tags to Off.
7. **Responsive HUD (`index.html`, `src/styles.css`)**: Moved `.caption-banner` toast to bottom-center (`bottom: 108px`) above `.hud-stats` to eliminate overlap with both the top bar and telemetry cards, and added a mobile `Controls` drawer at `<= 640px`.

## 2. Asset Registry & Honest `BLOCKED` Status
Validated via `assets-registry.json` and `src/assets/assetValidator.ts` (`>= 2,000` triangles required for hero GLBs):
- **Verified GLBs**: `suspect_car.glb` (19,858 tris), `ferrari.glb` (358,788 tris), `tank.glb` (19,532 tris), `helicopter.glb` (18,818 tris), `anbulence_helicopter.glb` (19,324 tris), `pet.glb` (19,448 tris), `building.glb` (18,558 tris), `Soldier.glb` (11,376 tris).
- **Rejected Low-Poly**: `Fox.glb` (576 tris < 2,000).
- **BLOCKED (no verified CC0/licensed high-detail GLB in workspace)**: `police_suv_glb`, `ambulance_van_glb`, `female_pedestrian_glb`, `backpack_pedestrian_glb`, `broadleaf_tree_glb`, `pine_tree_glb`.

## 3. Verification Evidence
- **Unit & Integration Tests**: `npm test` (`11/11` passed, including real OSM Sabarmati parsing, 368-parcel Hilbert mapping, bridge-crossing loop, data-layer hash invariance, asset registry validation, SVG/GIF checks, and README integrity).
- **TypeScript & Production Build**: `npx tsc --noEmit` and `npm run build` passed with 0 errors.
- **Browser WebGL Verification (`http://localhost:4173/?debug=1`)**: Verified 0 console errors, 23/23 HTTP 200 asset loads, `21–25 fps` under SwiftShader/headless WebGL, and accurate accumulated draw calls (`2,219–2,501 draws`).
- **Known Limitations**: Software WebGL / high draw count (~2.4k draws due to unmerged individual OSM road/scenery meshes) limits headless FPS to ~22 fps; `police_suv_glb` and `broadleaf_tree_glb` remain `BLOCKED` until external CC0 GLBs are supplied.
