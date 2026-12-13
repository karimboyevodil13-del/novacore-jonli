# Issue #8 — screenshot quality gate and Claude handoff

Director rejected the schematic fallback screenshot. The map is not visually accepted. Existing Claude PR #9 describes network-blocked OSM tile tests; the screenshot is consistent with road-graph fallback, not verified street/satellite imagery.

## Integration (Claude owns map files)

1. Include `visual/command-center.css` **after** `map/map.css` in map.html. It replaces horizontal-scrolling stats with a responsive grid and provides a compact dark HUD, office pins, map controls and card styling.
2. Import `mountMapQuality` and `drawVehicleMarker` from `visual/map-quality.mjs`. Instantiate the status inside mapwrap, connect **actual** tile load/error events, call useFallback() when switching to road graph. Do not dismiss this persistent signal with the old timed banner. The retry callback must recreate/reload approved tile layer, reset relevant counters and remove road fallback when appropriate. The module never requests tiles itself.
3. Use drawVehicleMarker for close zoom in the canvas rendering path: actual screen x/y, headingDeg, status-color, selected and stale. At city zoom keep clustering or small markers for legibility. This original top-down silhouette is not a brand-specific 3D model.
4. Real basemap is mandatory for visual acceptance. Test full deployed page, tile network/devtools, actual streets/labels/buildings, zoom/pan, not only fallback. Choose authorized provider with proper attribution; satellite/hybrid only after license/provider approval. No scraping, no real imagery fabricated in fallback. If network blocks tiles in a preview, use authorized hosting and report limitation.
5. Coordinate shared #1/#4 contract; no simulated GPS/kassa in live mode; no real records, credentials or telemetry in public repository.

## Test scope
Node unit tests cover tile-state transitions and marker context. CSS is a progressive design overlay, not a replacement real map. Existing PR #9 files are unchanged. No provider connection or external tiles are included here. Claude must review and wire the files; director's review and visual screenshots required before main merge.

Local Node tests: 4 passed. Attempted responsive-browser smoke test, but this environment's Chromium executable was unavailable; UI screenshots and overflow verification remain pending in Claude's environment.
