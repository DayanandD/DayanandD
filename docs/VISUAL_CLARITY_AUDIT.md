# Visual Clarity Audit — V3 Diagnostic Report

This audit documents the exact technical root causes behind the lack of visual clarity and realism in the V2 Three.js live preview, backed by source code evidence.

---

## 1. Camera Framing & Projection

- **Observed Symptom**: The city appears small in the frame with a flat/low perceived angle and excessive dark margin around the island.
- **Root Cause**: [src/main.ts](file:///e:/project/prep/study/GitHub-Living-Profile/src/main.ts) (`L95–L110`) uses a fixed `OrthographicCamera` with `frustumHalfH = 19` regardless of viewport aspect ratio or city bounds, and `OrbitControls` with `maxPolarAngle = Math.PI / 2.15` (`L115`) without auto-fitting `sceneModel.bounds` to fill ≥ 70% of the viewport (`1440×900`, `1024×768`, `390×844` portrait).
- **Fix**: Switch default framing to an elevated 35°–45° three-quarter `PerspectiveCamera` (`fov = 35`) auto-fitted via bounding-sphere/frustum projection so the city fills ≥ 70% of the viewport across all aspect ratios, plus camera presets (`Overview`, `Follow Thief`, `Helicopter Cam`, `Tank Cam`, `Cinematic`).
- **Verification**: Real WebGL screenshots at `1440×900`, `1024×768`, and `390×844` measuring city screen coverage and visual clarity.

---

## 2. Dark Ground, Invisible Roads & Low Material Contrast

- **Observed Symptom**: Near-black ground with almost invisible roads and dark buildings blending into `#08090D`.
- **Root Cause**:
  - [src/city/themes.ts](file:///e:/project/prep/study/GitHub-Living-Profile/src/city/themes.ts) (`L69–L95`): `background` (`#08090D`), `islandBase` (`#11131A`), `roadColor` (`#161922`), and `levelColors[1..2]` (`#181B26`, `#23192D`) all have near-zero luminance.
  - `ambientColor` (`#18181B`, `intensity: 0.7`, `L83–L84`) and `hemiSky` (`#1E1B4B`, `L87`) provide almost no fill light, so unlit faces collapse to black.
  - [src/city/cityBuilder.ts](file:///e:/project/prep/study/GitHub-Living-Profile/src/city/cityBuilder.ts) (`L57–L73`): Roads are untextured flat `BoxGeometry` strips with no lane markings, crosswalks, kerbs, sidewalks, or procedural asphalt normal/roughness maps.
- **Fix**: Lift `AmbientLight` / `HemisphereLight` fill, add procedural canvas-generated asphalt/sidewalk/paving textures (albedo + roughness/normal maps), lane markings, crosswalks, kerbs, street-lamp pools, and shopfront/podium scenery blocks.
- **Verification**: Visual inspection of road markings, kerbs, and building silhouettes in WebGL screenshots.

---

## 3. Vehicles Read as Small Dark Blobs

- **Observed Symptom**: Cars and tanks lack readable silhouettes against the dark road.
- **Root Cause**: [src/models/vehicles.ts](file:///e:/project/prep/study/GitHub-Living-Profile/src/models/vehicles.ts) and [src/models/threeBuilder.ts](file:///e:/project/prep/study/GitHub-Living-Profile/src/models/threeBuilder.ts) use `MeshStandardMaterial` (`roughness: 0.32`, `metalness: 0.55`) with dark colors (`#11131A`, `#0F172A`, `#1F2421`) and no clearcoat, no wheel rims, no rim lighting, and no `SUSPECT` / `UNIT 1` / `ARMOR` / `AIR 1` name tags.
- **Fix**: Upgrade to `MeshPhysicalMaterial` with `clearcoat: 1.0`, `clearcoatRoughness: 0.12`, distinct metallic wheel rims, bright emissive headlights/taillights, vehicle rim/fill lights, and toggleable sprite name tags.
- **Verification**: Close-up & overview screenshots at Levels 1–5 showing unmistakable vehicle shapes.

---

## 4. Flat Searchlight Cone, Missing Tone Mapping & Post-Processing

- **Observed Symptom**: The helicopter searchlight renders as a flat pink/blue cone, and neon lights lack bloom or atmospheric depth.
- **Root Cause**:
  - [src/main.ts](file:///e:/project/prep/study/GitHub-Living-Profile/src/main.ts) (`L84–L88`): `WebGLRenderer` does not configure `ACESFilmicToneMapping` or `EffectComposer` (`UnrealBloomPass`).
  - [src/pursuit/pursuitActors.ts](file:///e:/project/prep/study/GitHub-Living-Profile/src/pursuit/pursuitActors.ts) (`L32–L40`): Searchlight uses a uniform `MeshBasicMaterial` cone rather than a soft radial/axial gradient shader with volumetric falloff.
- **Fix**: Enable `ACESFilmicToneMapping`, `EffectComposer` + `UnrealBloomPass` + subtle cinematic post-processing (anamorphic letterbox, subtle grain/vignette in Cinematic mode), and a custom soft-falloff volumetric searchlight shader.
- **Verification**: Screenshot comparison before/after across quality tiers (`Low / Medium / High / Cinematic`) and measured FPS/draw calls.
