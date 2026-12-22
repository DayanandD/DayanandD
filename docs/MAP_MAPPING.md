# OpenStreetMap Parcel Mapping & Data Integrity

## Map Area & License
- **Selected Area**: Sabarmati Riverfront — Ellis Bridge to Nehru Bridge, Ahmedabad, India (`23.0258, 72.5765`).
- **Static Snapshot**: `data/map/sabarmati-ahmedabad.osm.json` (fetched once via Overpass API; zero runtime map requests).
- **Attribution**: `© OpenStreetMap contributors` (ODbL — [OpenStreetMap Copyright](https://www.openstreetmap.org/copyright)).

## Deterministic 368-Day Mapping Algorithm (`src/map/parcelMapper.ts`)
1. **Local Metric Projection (`src/map/osmLoader.ts`)**: All OSM node coordinates `(lat, lon)` are projected to local meters `(x, z)` centered at `[23.0258, 72.5765]` using spherical equirectangular projection around the origin.
2. **Parcel Filtering**: Core OSM building footprints (`<= 900 m` from center, `35 m² <= area <= 12000 m²`, within `110 m` of a drivable road) are selected. If fewer than 368 parcels match, the radius/area filter relaxes deterministically without ever fabricating fake footprints or reusing parcels.
3. **4 Chronological Regions**: The 368 contribution days are partitioned chronologically into 4 districts (`0..3`), matched to the 4 spatial quadrants (`NW`, `NE`, `SE`, `SW`) around the Sabarmati Riverfront.
4. **2D Hilbert Space-Filling Curve**: Within each quadrant, selected parcels are ordered along a 6-bit 2D Hilbert curve (`hilbertIndex`) so consecutive contribution dates map to neighboring parcels.
5. **Immutable Data Layer**:
   - Every `MappedOsmParcel` preserves `day.date`, `day.count`, `day.level`, `day.weekIndex`, `day.weekday`, `district`, `isEmpty`, and `buildingHeight`.
   - `computeDataLayerHash()` computes a deterministic FNV-1a digest over all 368 parcels; automated tests verify this hash never changes during the pursuit timeline.
