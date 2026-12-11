# Credits

KTM Mayhem builds on generous CC0 asset packs. All characters, animals, cars,
vans and trucks are real third-party models; the scooter, auto-rickshaw (tempo),
streets and buildings are original work.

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

Redistribution: the GLBs in `public/assets/models/` were optimized
(animation pruning, keyframe decimation, vertex quantization via
gltf-transform) from the originals linked above. Quaternius packs were
sourced from the maintained mirror at
https://github.com/bstrauss23/quaternius-models (CC0-1.0) and Kenney's kit
from the https://github.com/shorepine/kenney mirror.

## Original work

- Scooter and tempo (auto-rickshaw) bodies: composed geometry over Kenney
  wheels (no CC0 GLB of either exists yet — see BOSS.md).
- Streets, buildings, shopfronts, signs, trees, street furniture: procedural.
- Audio: 100% WebAudio synthesis (engine, siren, radio stations, SFX).
- All names, characters, story text and liveries are original.

## Libraries

- three.js (MIT), Vite (MIT), Playwright (Apache-2.0, dev-only),
  gltf-transform (MIT, dev-only asset pipeline).
