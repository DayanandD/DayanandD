# Design Reference Analysis — `DAYANAND.D — CYBERPUNK LIVING CITY`

This document records the visual analysis of the two provided reference videos and defines the unified design specification for `@DayanandD`'s GitHub Profile (`DayanandD/DayanandD`).

---

## 1. Features Extracted from Video 1 (`neev_buildss_...mp4` — Dark Hacker Profile)

- **Color & Surface System**: Pitch-black `#08090D` canvas with `#11131A` terminal-framed cards and subtle `1px` borders.
- **Hero Identity**: Left-aligned crimson pixel-art developer portrait paired with a bold crimson pixel-block wordmark, crisp tagline, and location.
- **Terminal Section Headers**: Monospace command-style headers (`$ whoami`, `$ stack`, `$ stats`, `$ streak`, `$ projects`) creating a cohesive developer-terminal hierarchy.
- **Crimson Telemetry**: Vertical bar charts for GitHub metrics and a pixel-grid language/contribution breakdown in crimson tones.
- **Project Cards**: Compact 2-column grid of terminal-styled cards showing repo name, concise description, and minimal technology tags.
- **GitHub Light/Dark Support**: Dedicated dark/light SVG variants so the profile stays legible in both GitHub themes.

---

## 2. Features Extracted from Video 2 (`sudoengineer.ai_...mp4` — Living GitHub)

- **1 Day = 1 Building**: Isometric 3D contribution skyline where each active day extrudes into a building scaled by commit volume and lit by intensity.
- **Empty Days = Fish Food**: Zero-contribution plots act as food markers while active contribution buildings remain untouched.
- **Animated Fish Tank**: An animated fish patrols the calendar/city, targets empty-day markers, eats them with visual feedback, and preserves real contribution counts.
- **Automated Daily Sync**: A scheduled GitHub Action fetches fresh contribution data and regenerates the city and fish assets automatically.

---

## 3. Features to Combine

1. **Unified Identity + World**: Pair the **Dark Hacker Profile** (`#08090D` / `#11131A` + `#EF3340` crimson pixel-art header & terminal telemetry) with the **3D Living Contribution City** illuminated in **Crimson Red (`#EF3340`)**, **Neon Cyan (`#00E5FF`)**, and **Electric Violet (`#8B5CF6`)**.
2. **Robotic Cyberpunk Hungry Fish**: Re-imagine the Video 2 fish as a **crimson-and-black robotic koi/piranha** with neon cyan highlights and glowing eyes, swimming through the city's water canals to consume zero-contribution markers.
3. **Shared Scene Model**: Drive the Three.js local preview, static SVG exporters, and animated GIF exporter from a single `CitySceneModel` so heights, styles, and fish targets are 100% consistent.
4. **Verified Telemetry & Projects**: Present real `DayanandD` GitHub statistics and verified public repositories (`JobPilot`, `.NetCleanArchDapper`, `MatrubhashaAI`, `21skillup`, `AI_Learning_Platform`, `gemini-clone`) in restrained terminal-styled cards.

---

## 4. Features to Avoid

- Unrelated third-party branding, watermarks, usernames, or another developer's portrait/bio.
- Generic shields.io badge walls, excessive emojis, or oversized decorative banners.
- Fabricated statistics, invented social URLs, or unverified project descriptions.
- JavaScript, `<iframe>`, `<foreignObject>`, or CSS/SMIL animations that break behind GitHub's image proxy.

---

## 5. Final Design Decisions

- **Title & Branding**: `DAYANAND.D — CYBERPUNK LIVING CITY` (`DAYANAND DONGARE` · `BUILD. BREAK. ENGINEER.`).
- **Palette**:
  - Primary Background: `#08090D` | Secondary Surface: `#11131A`
  - Primary Brand: Crimson Red `#EF3340`
  - Secondary Brand: Neon Cyan `#00E5FF`
  - Accent: Electric Violet `#8B5CF6`
  - Text: `#F5F5F5` | Muted: `#A1A1AA`
- **Generated Assets (`output/`)**:
  - `output/profile-header.svg` & `output/profile-header-dark.svg`
  - `output/living-city.svg`, `output/living-city-dark.svg`, & `output/living-city-light.svg`
  - `output/hungry-fish.gif`
  - `output/contribution-summary.svg`
  - `output/tech-arsenal.svg`

---

## 6. README Layout Specification

1. **01. Cinematic Developer Header** (`profile-header-dark.svg` / `profile-header.svg` via `<picture>`)
2. **02. Short Professional Introduction** (concise, verified bio & core stack)
3. **03. 3D Living Contribution City** (`living-city-dark.svg` / `living-city-light.svg` via `<picture>`)
4. **04. Hungry Fish Animation** (`hungry-fish.gif`)
5. **05. GitHub Contribution Statistics** (`contribution-summary.svg`)
6. **06. Technology Arsenal** (`tech-arsenal.svg`)
7. **07. Featured Repositories** (compact verified table/list linking to `DayanandD` repos)
8. **08. Professional Links & Contact** (verified GitHub profile link & automated update note)

---

## 7. Animation Behavior Specification

- **3D Preview**: Progressive wave-build of skyscrapers/towers/stepped blocks; robotic fish patrols canals along `fishRoute` (strictly `count === 0` days), performs jaw chomp + cyan/crimson particle bursts, and tracks `fishConsumedMarkers` separately from immutable `actualContributionCount`.
- **GIF Export (`output/hungry-fish.gif`)**: Deterministic `GIF89a` loop (`< 2 MB`) showing the robotic crimson/cyan fish swimming past active crimson/cyan/violet buildings, consuming empty-day markers with bubbles and water ripples, and updating the live consumed counter without altering real contribution totals.
