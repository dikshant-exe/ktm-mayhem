# KTM Mayhem — Final Boss Rebuild Plan

The old build looks like toys: capsule people, box vehicles, flat grass, empty wide roads.
Features are frozen until the look is real. Work phases, in order — always continue the
first unfinished one.

## Phase 1 — Assets (DONE)
Replace all primitive shapes with real CC0 GLTF models + textures
(Quaternius, Kenney, Poly Haven, ambientCG):
- [x] Animated rigged people (pedestrians) — Quaternius Animated Men/Women,
      SkeletonUtils clones, Idle/Walk/Run clips per ped.
- [x] Scooter with rider (player vehicle) — composed Vespa-style body over
      Kenney wheels + rigged rider in Sitting clip. No CC0 scooter GLB exists
      (Quaternius/Kenney/Poly checked); composed body until one turns up.
- [x] Cars, vans (traffic + drivable) — Kenney Car Kit GLBs with named wheel
      nodes (spin + steer), seated drivers, emissive lights.
- [x] Animals (cows on the road) — Quaternius Ultimate Animated Animals cow
      (Walk/Gallop/Eating/Idle) + animated street dog.
- [x] Credit everything in CREDITS.md
- Sources: quaternius.com Drive folders (downloaded via folder scrape),
  bstrauss23/quaternius-models + shorepine/kenney GitHub mirrors, Kenney
  car kit GLBs. Pipeline: prune clips -> decimate keyframes -> quantize
  (tools documented in CREDITS.md); total payload 9MB -> ~5.5MB.

## Phase 2 — One gorgeous district first (DONE)
Dense Thamel-like area: narrow streets, buildings wall-to-wall, shopfronts, signs,
wires, crowds, a temple square. No empty grass.
- [x] Buildings rebuilt wall-to-wall on the street line (was 8m grass setback),
      corner-to-corner lot rows, per-lot story counts and paint tints, kit
      colormap facades with ACES tone mapping.
- [x] Shopfront signboards (street + hanging) with legible text, day and night.
- [x] Street life: market stalls on Thamel footpaths, crowds weighted to central
      roads, prayer-flag banners across streets, real Quaternius trees
      (instanced), paved plaza + stupa with prayer-flag garland.
- [x] Marker beams (missions/story/races) redone as fading additive cylinders —
      fixed pickup marker stuck at world origin.
- Known leftovers carried into Phase 3: night scene too dark, mountains flat.

## Phase 3 — Look
Warm lighting, soft shadows, ambient occlusion, bloom, color grading, haze,
believable mountains.

## Phase 4 — Feel
Smooth driving, camera, collisions, animation, sound.

## Phase 5 — Action
Car stealing, police chases, explosions, story missions.

## Phase 6 — UI, phone performance, bug fixing. Then expand the city at the same quality.

## Rules
- Playwright screenshots after each change (`node tools/screenshot.mjs`); judge harshly,
  redo weak work. Never mark done just because code exists.
- `npm run build` must pass; commit after each improvement.
- Never edit `.github`, never commit secrets.
