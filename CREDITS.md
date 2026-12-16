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
- **Kenney** — https://kenney.nl, "Car Kit"
  - Sedan, sedan-sports, hatchback-sports, SUV, SUV-luxury, taxi, van,
    delivery, truck, garbage-truck, ambulance, police + car wheels (`.glb`,
    shared `colormap.png`).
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

## Original work

- Tempo (auto-rickshaw) body: composed geometry over Kenney wheels (no CC0
  GLB of one exists yet — see BOSS.md).
- Streets, buildings, shopfronts, signs, trees, street furniture: procedural.
- Audio: 100% WebAudio synthesis (engine, siren, radio stations, SFX).
- All names, characters, story text and liveries are original.

## Libraries

- three.js (MIT), Vite (MIT), Playwright (Apache-2.0, dev-only),
  gltf-transform (MIT, dev-only asset pipeline).
