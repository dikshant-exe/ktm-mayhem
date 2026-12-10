# KTM Mayhem 🛵

A 3D cartoon Kathmandu scooter delivery game built with Three.js + Vite. Playable on desktop and phone.

## Play

```sh
npm install
npm run dev      # local dev server
npm run build    # production build to dist/ (deploys to GitHub Pages via .github/workflows)
```

## How to play

You're a scooter courier in Kathmandu with a 4-minute shift. Grab the parcel, race the arrow to the dropoff, earn ₨. Dodge buses, tempos, and the occasional sacred cow.

- **Desktop:** W/↑ gas · S/↓ brake · A/D or ←/→ steer · SPACE drift · H horn · F fireworks chaos
- **Phone:** on-screen buttons (gas, brake, steer, drift, horn, fireworks)

Scoring: deliveries, drift combos, chai breaks, and fireworks chaos add up. Crashing into traffic, cows, or buildings costs you. Best score is saved locally.

Debug params: `?time=0.95` (night), `?rain=1` (monsoon), `?shift=30` (short shift).

## Features

- Arcade scooter physics with handbrake drifting, skid smoke, and crash screenshake
- Cartoon Kathmandu: road grid, colorful buildings with glowing windows, stupa plaza, pagoda temple
- Traffic AI (cars, buses, tempos) with lane driving, intersection turns, and a shared traffic-light cycle
- Wandering cows (hit one and you'll regret it), tempo parades
- Delivery missions with guide arrow, timers, and cash rewards
- Fireworks chaos mode with particle bursts
- Day/night cycle with sunset blending, headlights, window glow — and rolling loadshedding blackouts at night
- Monsoon bursts that dim the sky, thicken the fog, and make the roads slippery
- 2D minimap, WebAudio synth SFX (engine, horn, cow bell, explosions, jingles), high-score persistence

## Structure

```
index.html          HUD, touch buttons, menu/game-over overlay
src/main.js         game loop, wiring, scoring, camera
src/scooter.js      scooter model + arcade physics + smoke
src/city.js         roads, buildings, landmarks, collision
src/traffic.js      lane-driving AI vehicles
src/lights.js       traffic light cycle + poles
src/cows.js         wandering cows
src/swarm.js        tempo parade events
src/missions.js     delivery pickups/dropoffs
src/fireworks.js    chaos mode + bursts
src/daynight.js     day/night cycle + loadshedding
src/monsoon.js      rain, grip loss
src/chai.js         chai stall pit-stop
src/minimap.js      2D canvas minimap
src/audio.js        WebAudio synth SFX
src/input.js        keyboard + touch input
```

See PLAN.md for the build checklist and history.
