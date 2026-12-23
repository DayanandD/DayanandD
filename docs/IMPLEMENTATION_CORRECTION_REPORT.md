# Implementation Correction Report — V7 (Full-Map Pursuit, Clear Daylight & AAA HUD)

## 1. V7 Upgrades & Root Causes Resolved
1. **Realistic Daylight & Time-of-Day Presets (`src/city/themes.ts`, `src/main.ts`, `src/pursuit/effects.ts`)**:
   - Replaced flat `#DCE8F5` day sky and heavy horizon fog with `THREE.Sky` (Preetham physical sky shader) and 4 presets: **Daylight** (`fogDensity: 0.00012`, `bloomThreshold: 1.25`), **Golden Hour** (`fogDensity: 0.00018`), **Dusk**, and **Night** (Poly Haven `moonless_golf_1k.hdr`).
   - Turned off night window emissives in Daylight (`emissiveIntensity: 0.0` with reflective sky-tinted glass) and added `PursuitEffectsSystem.clearWhenIdle()` so smoke exists only during active pursuit events.
2. **Finished Working-Day Architecture (`src/city/modularFacades.ts`)**:
   - Every active contribution parcel (`count > 0`) renders a ground-floor podium, main facade, roof parapet cornice, and framed glazing across edges `>= 2.0 m` (`isFinishedBuilding: true`).
   - Empty days (`count === 0`) default to `emptyDayStyle: "vacant-lot"` (with `"construction-site"` supported as a configurable alternative).
3. **Full-Map Sabarmati Road Graph & 4-District Tour (`src/map/roadGraph.ts`, `src/map/realMapScene.ts`)**:
   - Expanded road graph to `2,143` nodes and `2,317` edges (`64.27 km` drivable OSM network).
   - Generated a closed `225`-waypoint, `6,288 m` (`6.29 km`) 4-district tour (`NW → NE → SE → SW → NW`) crossing 2 real Sabarmati bridges (`70.8%` grid coverage), with A\* shortest-path routing and a bridge chokepoint for the tank.
4. **Pursuit AI, Hazards & Loop Outcomes (`src/pursuit/timeline.ts`, `src/pursuit/pursuitActors.ts`)**:
   - 120 s seamless loop (`LOOP_SECONDS = 120`) with corner braking (`64 km/h`), straightaway boosts (`152 km/h`), static junction roadblocks, stylised spike-strip hazards, vehicle-only PIT contact, and `COOLDOWN → ESCAPED` outcomes.
5. **AAA Minimal HUD, Smooth Camera & Geometry Merging (`index.html`, `src/styles.css`, `src/pursuit/director.ts`, `src/city/realMapBuilder.ts`)**:
   - Added `#pursuit-hud-panel` (Speed, Units, Status, Evade bar, real-map Sabarmati minimap) with `#btn-hud-toggle`, smooth `lerp` camera blending, `SMAAPass`, and `mergeGeometries` for OSM roads, bridges, parks, and scenery buildings—cutting draw calls from `~2,484` down to `1,195–1,327` draws.

## 2. Asset Registry & Honest `BLOCKED` Status
- **Verified GLBs**: `suspect_car.glb` (19,858 tris), `ferrari.glb` (358,788 tris), `tank.glb` (19,532 tris), `helicopter.glb` (18,818 tris), `anbulence_helicopter.glb` (19,324 tris), `pet.glb` (19,448 tris), `building.glb` (18,558 tris), `Soldier.glb` (11,376 tris).
- **Not Runtime GLBs / `BLOCKED`**: `police_suv.png`, `ambulance.png`, `bus_shelter.png`, `traffic_signal.png` are 2D `.png` images; the 13 `*_1k.blend.zip` files are Blender source archives (`blender` CLI is not installed on this machine). `Fox.glb` (576 tris) remains rejected by the 2,000-triangle validator.

## 3. Verification Evidence
- **Tests**: `npm test` (`13/13` passed, covering real OSM parsing, 368-parcel Hilbert mapping, `>= 3 km` 4-district tour, roadblocks/hazards/outcomes, Daylight fog/smoke bounds, finished working-day mapping, immutable data-layer hash, asset registry, SVG/GIF, and README integrity).
- **TypeScript & Build**: `npx tsc --noEmit` and `npm run build` passed with 0 errors.
- **README Media (`npm run capture`)**: Generated `output/pursuit-hero.webp`, `output/pursuit.gif` (`2,440 KiB`), and `output/pursuit-poster.png`.
- **Browser Verification (`http://localhost:4174/?debug=1`)**: `0` console errors; `23–24 fps` and `1,195–1,327` draw calls under headless WebGL at `1440×900` and `1024×768`.
