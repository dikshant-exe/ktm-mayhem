# KTM Mayhem — Build Plan

A 3D open-world crime-comedy action game set in a cartoon Kathmandu. Three.js + Vite,
desktop + phone. 100% original characters, names and art — everything is generated
procedurally or drawn on canvas, no copyrighted or real-brand assets.

## Vision

You are **Kiran "Kaju" Adhikari**, a small-time hustler with a scooter, big debts and
bigger ideas. Cruise an open city, hop in and out of any vehicle, run jobs for the
neighbourhood's most colourful characters, dodge the traffic police, race for cash,
and try not to anger the sacred cows.

## Checklist — open-world core

- [x] Prototype base: scooter driving, city grid, traffic, cows, delivery missions,
      fireworks, day/night, monsoon, minimap, synth audio, touch controls
- [x] On foot: animated player character, walk/run, enter & exit any vehicle (jack it)
- [x] Unified vehicle system: scooter / hatchback / microbus / tempo / police with
      per-type physics, AI lane driving when unmanned, parked vehicles to steal
- [x] Wanted system: wanted stars, police chases that ram you, evade or get busted
- [x] Nakabandi spike-strip roadblocks at 4+ stars (puncture: capped speed,
      mushy grip, wobble; repair at Bhim Auto Works)
- [x] Vehicle damage + explosions: health, smoke, fire, wrecked husks
- [x] Story missions: original cast, dialogue beats, escalating jobs, cash payouts

## Checklist — world & visuals

- [x] Real shadows + lighting pass (sun shadows, nicer night, neon)
- [x] Sky dome + Himalayan backdrop range beyond the city
- [x] Textured roads: asphalt with cracks, potholes, lane paint; raised footpaths
- [x] Brick houses with shutters, balconies; shop signs with original names
- [x] Tangled overhead wires between poles, street lamps
- [x] More temples / stupas / shrines spread across town (street shrines, tiered
      pagoda temple + whitewashed eyes-stupa with prayer wheels)
- [x] Night neon: glowing signs, light halos, loadshedding interplay
- [x] Weather: monsoon rain, puddle sheen, wet-road darkening, fog banks,
      splash rings
- [x] Night pass 2: street-lamp light pools, real headlight spotlight,
      traffic-signal housings, vehicle tail/brake lights, market bulbs
- [x] Animated pedestrians + street dogs on the footpaths
- [x] Street markets: striped-canopy stalls, produce, vendors, night bulb strings

## Checklist — gameplay systems

- [x] Money economy: cash for missions, fines, repairs, purchases
- [x] Shops: chai/momo stops (heal), paint shop (respray → lose wanted), garage
- [x] Street races: checkpoint circuits vs AI rivals, prize money
- [x] Stunts: ramps, air-time/flip scoring, combo popups
- [x] Radio stations: a few synth music loops you can flip through

## Checklist — feel & UI

- [x] Camera overhaul: smooth chase cam, on-foot cam, per-vehicle distances
- [x] Particles: exhaust, dust, sparks, explosions, rain splash
- [x] Engine/street/audio polish: pausable audio (context suspend), street
      ambience bed (distant horns, temple bells, dogs), richer engine voice
- [x] Start menu (new game / controls / settings), pause menu, settings
      (quality, volume, camera shake), controls help
- [x] Clean HUD: wanted stars, cash, minimap with blips, mission info
- [x] Touch controls reworked for on-foot + drive + enter/exit (🚪/⏸/radio tap)
- [x] Performance: capped DPR, adaptive-resolution frame-time guard on phones

## Ground rules

- `npm run build` must pass after every commit.
- Commit after each meaningful improvement; mix visual and gameplay work; always
  improve the weakest part next.
- Verify visuals with Playwright screenshots (`tools/screenshot.mjs`).
- Original names/art only; CC0/free assets (if any) listed in CREDITS.md.
- Never edit `.github/`; never commit secrets.

## History — prototype checklist (done)

- [x] Scaffold: Vite + Three.js, cartoon scooter scene, desktop + touch input
- [x] Driving & drifting, skid smoke, speed HUD
- [x] City: road grid, colorful buildings, stupa plaza, temple, props, sidewalks
- [x] Traffic AI with lane driving + shared traffic-light cycle
- [x] Wandering cows with bell/moo
- [x] Delivery missions with markers, arrow, timer, rewards
- [x] Fireworks chaos mode
- [x] Day/night cycle + loadshedding blackouts
- [x] Monsoon rain bursts + grip loss
- [x] Minimap, WebAudio synth SFX, high-score persistence
- [x] Mobile polish: touch buttons, HUD scaling, portrait support
- [x] Traffic lights, pillion passenger, tempo parades, chai pit-stop
