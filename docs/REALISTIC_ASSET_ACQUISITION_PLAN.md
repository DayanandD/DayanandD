# Realistic Asset Acquisition Plan & Registry (V6)

All hero assets are tracked in `assets-registry.json` and validated by `src/assets/assetValidator.ts` (minimum `2,000` triangles for hero GLBs; low-poly or stylised substitutes are rejected).

## Verified Assets in Workspace
| Category | File | Triangles | Size | License / Source |
|---|---|---:|---:|---|
| Thief Sedan | `public/assets/models/suspect_car.glb` | 19,858 | 1.93 MB | User-supplied GLB |
| Hero Sports Car | `public/assets/models/ferrari.glb` | 358,788 | 1.68 MB | MIT (Three.js examples) |
| Armored Tank | `public/assets/models/tank.glb` | 19,532 | 2.36 MB | User-supplied GLB |
| Police Helicopter | `public/assets/models/helicopter.glb` | 18,818 | 1.84 MB | User-supplied GLB |
| Aerial Emergency Unit | `public/assets/models/anbulence_helicopter.glb` | 19,324 | 2.24 MB | User-supplied GLB |
| Dog / Pet | `public/assets/models/pet.glb` | 19,448 | 2.07 MB | User-supplied GLB |
| Hero Building Prop | `public/assets/models/building.glb` | 18,558 | 2.36 MB | User-supplied GLB |
| Male Pedestrian | `public/assets/models/Soldier.glb` | 11,376 | 2.16 MB | MIT (Three.js examples) |
| Night HDRI | `public/assets/hdri/moonless_golf_1k.hdr` | — | 1.67 MB | CC0 (Poly Haven) |
| PBR Asphalt / Concrete / Brick | `public/assets/textures/*.jpg` | — | 2.50 MB | CC0 (Poly Haven) |

## Rejected / Blocked Categories (Honest Reporting)
- **REJECTED_LOW_POLY**: `Fox.glb` (`576` triangles) fails the `2,000`-triangle validator and is not used as a hero dog (`pet.glb` with `19,448` triangles is used instead).
- **BLOCKED** (no verified high-detail CC0/licensed GLB in workspace; not substituted with cubes/discs):
  - `police_suv_glb`
  - `ambulance_van_glb`
  - `female_pedestrian_glb`
  - `backpack_pedestrian_glb`
  - `broadleaf_tree_glb` (instanced multi-tier procedural foliage used for OSM tree nodes & avenues)
  - `pine_tree_glb`
