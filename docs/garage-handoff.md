# #3 — Three NOVACORE dream garages (concept prototype)

Director requested an ambitious premium digital twin with huge dream garages, visible staff and drivers. This prototype is an **original fictional architectural concept**, not a survey or true 3D reproduction of the current buildings. Three distinct dimensions and bay counts are design choices only, not actual operating counts. The public demo contains no real FIO, plate numbers, GPS, finances or tokens.

## Preview
Serve repo root locally: `python3 -m http.server 8000`, then open `http://localhost:8000/web/garage.html` after checkout of this branch. Uses Three.js r128 and OrbitControls from the same public CDN pattern as V1. Internet and WebGL required for 3D; a text loading/failure state preserves branch and staff cards. Production should vendor reviewed dependencies or serve from an approved CDN.

- Branch tabs: Salar (premium EV center), Olmazor (large service park), Sergili (showroom/logistics).
- Open-roof architectural cutaway: concrete, steel frame, glass office, desks, showroom islands, charge stations, service lifts and parking lanes.
- Original procedural cars have beveled sedan shapes, glazing, wheels, trim, head/tail lights. They are not exact BYD/GAC/Hongqi assets. Human figures are conceptual/procedural, not photorealistic scans.
- Camera aerial/office/charging/service/showroom; pan/orbit/zoom; day/night; selectable demo people and cars; responsive UI; reduced motion.
- Branch capacities are fictional design capacities; vehicle/staff display is not live occupancy.

## Private names and actual data
Claude may know employee names from another private context. Do not include these in public GitHub, screenshots, demo HTML or static Pages. In approved protected app, role-based authorized server provides staffId and approved displayName, along with branch assignments. Driver and vehicle data must come from approved #4 interfaces. Until then, names are DEMO role labels. Even after staff assignment, actual positions require authorized data or must remain conceptual—not inferred physical presence.

## QA and handoff
Run `node --test web/garage/layout.test.mjs` (4 tests) and `node --check web/garage/garage.mjs`. Local syntax and coordinate bounds checked. Chromium executable was unavailable in ChatGPT environment during preceding visual task; browser rendering, WebGL performance, visual review and dimensions remain unverified. Claude: use your working headless browser and provide 3 desktop views, mobile screenshots, night shift and selection tests. Optimize shadows/draw calls if device performance is poor; use high-quality original or licensed GLB/GLTF vehicles and human models for later photorealism. Map PR #9 should link each branch ID only after compatible contract #7 merge; do not overwrite active branches. Cross-review & director acceptance before main.

Realistic physical reconstruction requires approved photos, measurements and licensed assets. The current model is a launchpad rather than the final "WOW" visual finish.


## PR #12 follow-up to Claude review
Branch deep links (#salar, #olmazor, #sergili), aspect-aware overview, close zone views, eased entity focus, near-camera demo labels, contrasting pavement and day/night light pools added. All numbers are concept values. The overview fits the entire site; use camera presets or select a person for close shots. No backend, roster or LIVE CONTROL changes.
Run node --test web/garage/*.test.mjs (8 tests) and node --check web/garage/garage.mjs. Verify in WebGL: three direct links, overview after phone rotation, night lights, office selection from sidebar, vehicle selection, and reduced motion. Browser rendering on the updated version remains pending.
