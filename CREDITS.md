# Credits

KTM Mayhem builds on generous CC0 asset packs. All characters, animals, cars,
vans, trucks and the scooter are real third-party models; the auto-rickshaw
(tempo), streets and buildings are original work.

## 3D models (all CC0 / public domain)

- **Quaternius** — https://quaternius.com
  - *Animated Men / Animated Women* — rigged pedestrian and player characters
    (Idle/Walk/Run/Sitting clips), `.glb`.
  - *Ultimate Animated Animals* — the cow and the street dog (Walk/Gallop/
    Eating/Idle/Death clips).
  - *Background Posed Humans* — static posed figures used for seated drivers
    and market vendors.
- **Quaternius** — *Cars* pack (https://quaternius.com, CC0)
  - NormalCar1/2, SUV, SportsCar, SportsCar2, Taxi, Cop — the passenger-car
    fleet and the police cruiser (`.glb`, converted from the pack's OBJ+MTL
    on the public Google Drive folder; wheels re-pivoted, materials remapped;
    see BOSS.md s61).
- **Quaternius** — *Public Transport* pack (https://quaternius.com, CC0)
  - Ambulance — the rescue van in traffic (`.glb`, converted from the pack's
    FBX via FBX2glTF; wheels re-pivoted, materials remapped; see BOSS.md
    s66). Sourced from the GitHub mirror
    https://github.com/beep2bleep/FreeAssetsByKenneyNLandQuaternius (CC0) —
    the quaternius.com Drive folder stayed quota-blocked on file downloads.
- **Kenney** — https://kenney.nl, "Car Kit"
  - Car wheels (`.glb`, shared `colormap.png`) under the composed micro fleet
    and the tempo. The kit's van/delivery/truck/garbage-truck/ambulance BODIES
    were retired in s62 (composed profile shells replaced them, same license
    as the kit — see BOSS.md); its sedan/taxi/police were replaced by the
    Quaternius *Cars* pack above in the s61 fleet swap.
- **Quaternius** — *Nature Kit* (Stylized Nature pack)
  - CommonTree_1/2/3 street trees (`.glb`, textures re-encoded to WebP
    via gltf-transform; instanced in the renderer).
- **Thomas Saint Pierre (s1pierro)** — *"low poly scooter"*, Google Poly
  archive — **CC-BY 3.0** (https://creativecommons.org/licenses/by/3.0/)
  - Vespa-style step-through scooter the player rides (`.glb`, static mesh,
    ~1.1k tris; rider, delivery box and lights added on top). Sourced from
    the CC-BY-only Google Poly mirror dataset `codepawl/google-poly-glb`
    (https://huggingface.co/datasets/codepawl/google-poly-glb). Modified
    (rescaled/re-oriented); license requires credit — this file is it.

Redistribution: the GLBs in `public/assets/models/` were optimized
(animation pruning, keyframe decimation, vertex quantization via
gltf-transform) from the originals linked above. Quaternius packs were
sourced from the maintained mirror at
https://github.com/bstrauss23/quaternius-models (CC0-1.0) and Kenney's kit
from the https://github.com/shorepine/kenney mirror.

## Mountain backdrop textures (s73, CC0, Poly Haven)

- Snow: Poly Haven "snow_02" (diffuse + normal, 1k, tiled on the snow
  fields) — https://polyhaven.com/a/snow_02 (CC0).
- Rock: Poly Haven "rock_06" normal map (1k) —
  https://polyhaven.com/a/rock_06 (CC0). s75: the rock_06 DIFFUSE tint
  was removed from the shader (it mipped into dark scrawl stains at every
  gameplay-reachable distance); only the normal map is still used, so
  ridge_cliff_diff.jpg is no longer loaded.
- Files: public/textures/ridge_cliff_*.jpg, ridge_snow_*.jpg (renamed
  copies; ridge_cliff_* now carries rock_06 after the s73v1 cliff_side
  strata-aliasing verdict).

## Original work

- Tempo (auto-rickshaw) body: composed geometry over Kenney wheels (no CC0
  GLB of one exists yet — see BOSS.md).
- Micro fleet (van/microbus, delivery, pickup, garbage truck) bodies:
  composed extruded profile shells over Kenney wheels (s62; no CC0 van/truck
  pack was reachable — Drive quota-blocked, poly.pizza gated).
- Streets, buildings, shopfronts, signs, trees, street furniture: procedural.
- Audio: 100% WebAudio synthesis (engine, siren, radio stations, SFX).
- All names, characters, story text and liveries are original.

## Libraries

- three.js (MIT), Vite (MIT), Playwright (Apache-2.0, dev-only),
  gltf-transform (MIT, dev-only asset pipeline).
