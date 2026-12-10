# KTM Mayhem 🛵

A 3D open-world crime-*comedy* action game set in a cartoon Kathmandu, built with
Three.js + Vite. Playable on desktop and phone. All characters, names, art and
audio are original and procedurally generated (see [CREDITS.md](CREDITS.md)).

## Play

```sh
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
```

## How to play

You are **Kiran "Kaju" Adhikari**, a scooter boy with debts and dreams. Walk the
streets, jack any ride (scooters, hatchbacks, tempos, microbuses), run jobs for
Baa, Ratna Dai, Lakpa and Bhimsen, win street races, catch air off the stunt
ramps, dodge the traffic police — and never, ever anger the cows.

- **Desktop:** W/⬆ gas · S/⬇ brake · A/D or ←/→ steer · SPACE drift ·
  E enter/exit vehicle · SHIFT run (on foot) · H horn · F fireworks chaos ·
  R radio · ESC pause
- **Phone:** on-screen buttons — 🚪 enters/exits rides, tap the radio label to
  flip stations

Wanted stars bring police cruisers that ram and chase; at 4+ stars they set up
**nakabandi spike-strip roadblocks** — hit one and your tyres go flat (capped
speed, wobbly grip) until Bhim Auto Works fixes them. Respray at Rang Birang
Paint to lose the heat. Get cornered on foot and you're busted — half your cash
is gone. New rides at Lakpa's Garage.

## Features

- On-foot mode + enter/exit any parked or moving vehicle, per-vehicle physics
- Wanted system with pursuit cruisers, sirens, busts and fines
- Vehicle damage: smoke, fire, wrecks, chain-reaction explosions
- 7-mission story campaign with an original comedy cast + side delivery jobs
- Street races vs AI rivals, stunt ramps with air-time scoring
- Money economy: rewards, fines, paint, repairs, a buy-a-ride garage
- Living city: pedestrians and dogs, cows, tempo parades, traffic lights,
  striped-canopy street markets with vendors and night bulbs, day/night with
  loadshedding, monsoon rain with puddle sheen, fog banks and wet-road sheen,
  night neon, street shrines
- Night streets that feel lit: lamp light pools, working headlight spotlight,
  tail lights + brake flare on every vehicle, dark wrecks
- Traffic that recycles around you, so no corner of town is ever dead
- Himalayan backdrop, sky dome with stars + moon, tiered pagoda temple and
  whitewashed eyes-stupa landmarks, real-time shadows, canvas-painted facades,
  shop signs, potholes, tangled wires
- Three synth radio stations, engine/siren/rain audio + street ambience
  (distant horns, temple bells) — all WebAudio, fully pausable
- Start menu, controls help, settings (shadows/volume/shake), pause, minimap
  with blips, adaptive resolution for phones

## Structure

```
index.html          HUD, menus, touch buttons
src/main.js         game loop, wiring, camera, menus
src/vehicles.js     unified vehicle system (ai/parked/player) + physics
src/player.js       on-foot hero
src/police.js       wanted stars + pursuit AI + nakabandi roadblocks
src/story.js        story campaign
src/missions.js     side delivery jobs
src/races.js        street races vs rivals
src/stunts.js       ramp jumps + air scoring
src/shops.js        paint / repair / garage drive-ins
src/peds.js         pedestrians + street dogs
src/market.js       street markets (stalls, vendors, bulbs)
src/cows.js         sacred cows
src/city.js         roads, buildings, signs, wires, lamps, shrines
src/sky.js          sky dome, sun disc, Himalayan ridges
src/explosions.js   fireballs, shockwaves, smoke
src/daynight.js     day/night cycle + loadshedding
src/monsoon.js      rain, grip loss
src/radio.js        synth radio stations
src/audio.js        WebAudio SFX
src/input.js        keyboard + touch
src/minimap.js      2D canvas minimap
src/settings.js     persisted settings
```

See [PLAN.md](PLAN.md) for the build checklist and history.

Debug params: `?time=0.95` (night), `?rain=1` (monsoon).
