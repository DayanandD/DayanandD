# V7 Technical State Review (`docs/V7_REVIEW.md`)

## 1. Working Days vs. Non-Working Days Mapping
- **Source**: `src/map/parcelMapper.ts` (`mapContributionsToOsmParcels`), `src/city/modularFacades.ts` (`buildModularOsmCityMeshes`).
- **How days become scene objects**:
  - All 368 days in `public/contributions.json` map 1:1 onto 368 unique OSM building footprints across 4 chronological quadrants (`NW`, `NE`, `SE`, `SW`), ordered by a 6-bit 2D Hilbert curve.
  - **Working days (`!parcel.isEmpty`)**: Extruded via `buildPolygonGeometry(parcel.footprint, parcel.buildingHeight, 0.05)` (`10 m` to `78 m`), shaded with `FACADE_TEMPLATES`, populated with `InstancedMesh` window planes, rooftop `ac`/`tank`/`antenna` boxes, and a small rooftop beacon (`level >= 2`).
  - **Non-working days (`parcel.isEmpty`)**: Rendered as a `0.25 m` extruded pad (`emptyLotMat`) plus a `CylinderGeometry(0.9, 1.1, 1.4, 8)` cyan marker.

## 2. Why Working Days Can Read as Unfinished / Construction Shells
- `src/city/modularFacades.ts` (`L165–205`, `L290–355`):
  - Window planes are only placed on edges `>= 3.5 m` and use `PlaneGeometry` offset `0.08 m` with unlit windows `#141923` and `emissiveIntensity: 0.12` in day mode (`0.72` at night).
  - Rooftops lack finished parapet rims, cornices, and podiums, while bare `BoxGeometry` AC/tank/beacon boxes sit on flat extrusions—causing active buildings (especially in daylight or on small footprints) to read like bare concrete shells/construction blocks rather than finished occupied architecture.
  - `public/assets/models/building.glb` (`18,558` tris) is loaded in `assetRegistry.ts` but not yet instanced or placed as finished architectural detail.

## 3. Road Graph Extent vs. Full Map Area
- **Source**: `src/map/roadGraph.ts` (`buildRoadGraph`, `L137–156`).
- **Finding**: While `osmLoader.ts` parses `571` OSM roads and `49` bridge segments across the `850 m` core (`~2.27 km²`), `buildRoadGraph` selects only **2** bridge edges (`sorted[0.2]` and `sorted[0.8]`) and computes a single `shortestPath(nEast, sEast)` + `shortestPath(sWest, nWest)`.
- **Result**: `pursuitLoop` is only `35` waypoints / `1,170 m` long, covering a narrow central rectangle around those two bridges and leaving most of the 4 districts and outer road network unused.

## 4. Every Source of Day-Theme Fog, Haze, and Smoke
- **Exponential Fog (`src/main.ts` `L145`, `L319`)**: `scene.fog = new THREE.FogExp2(p.fogColor, fogDensity)` with `fogDensity = 0.00052` and `CITY_THEMES.day.fogColor = '#DCE8F5'` (`src/city/themes.ts` `L33`).
- **Flat Pale Sky (`src/main.ts` `L318`)**: `setTheme('day')` replaces `scene.background` with flat `#DCE8F5` instead of a physical sky or day HDRI.
- **Over-Bright Ambient + Bloom Wash (`src/city/themes.ts` `L46–51`, `src/main.ts` `L196–205`)**: `ambientIntensity: 1.15` (`#FFFFFF`), `hemiLight: 1.05` (`#E0F2FE`), `sunIntensity: 1.55`, combined with `UnrealBloomPass` (`threshold: 0.88`, `strength: 0.18`, `radius: 0.35`) causes bright surfaces and `#DCE8F5` horizon fog to bloom into a milky smog.
- **Pursuit Smoke (`src/pursuit/effects.ts` `L94–148`)**: `spawnRoadImpact` creates `THREE.Sprite` smoke plumes (`maxAge: 2.1s`, `opacity: 0.55`). While bounded to `MAX_PARTICLES = 120`, any active smoke from a road impact lingers across theme switches unless cleared when leaving pursuit events.

## 5. Renderer Pipeline, Lighting & Asset Inventory
- **Renderer**: `THREE.WebGLRenderer` (WebGL2), `ACESFilmicToneMapping`, `exposure: 1.15`, `PCFSoftShadowMap`.
- **Post-Processing**: `EffectComposer` -> `RenderPass` -> `UnrealBloomPass` -> `OutputPass` (no GTAO/SSAO or SMAA pass yet).
- **Lights**: 1 `AmbientLight`, 1 `HemisphereLight`, 1 `DirectionalLight` (2048×2048 shadow map, `[-680, 680]`), 1 cyan rim `DirectionalLight`, 1 `PointLight` (`muzzleLight`).
- **Draw Calls**: `2,219–2,501` draws (`21–25 fps` under SwiftShader) because `realMapBuilder.ts` creates separate `THREE.Mesh` instances per OSM road (`571`) and scenery building (`2,000+`) instead of merging static geometry by material.
- **New Files in `public/assets/models/`**:
  - Runtime `.glb` models present: `anbulence_helicopter.glb`, `building.glb`, `ferrari.glb`, `Fox.glb` (rejected `<2000` tris), `helicopter.glb`, `pet.glb`, `Soldier.glb`, `suspect_car.glb`, `tank.glb`.
  - **Not runtime `.glb`s**: `ambulance.png`, `bus_shelter.png`, `police_suv.png`, `traffic_signal.png` are `.png` images; the 13 `*_1k.blend.zip` files are Blender source archives and `blender` CLI is not installed on this machine.
