# KTM Mayhem — Build Plan

A 3D cartoon Kathmandu scooter delivery game. Three.js + Vite, works on desktop and phone.

## Checklist

- [x] Scaffold: Vite + Three.js project, `base: './'`, renders a cartoon scooter scene, desktop + touch input plumbing
- [x] Driving & drifting: arcade scooter physics, steering, throttle/brake, handbrake drifts, skid smoke, speed HUD
- [x] City: road grid, colorful cartoon buildings, temples/stupa landmark, props, sidewalks
- [x] Traffic: AI cars/buses/tempo vans driving lanes, basic collision
- [x] Cows: wandering cows, bell sound, cow-avoidance score penalty
- [x] Delivery missions: pickup/dropoff markers, guide arrow, timer, cash rewards
- [x] Fireworks chaos mode: rocket launches, particle explosions, screen shake, chaos bonus
- [x] Day/night cycle: sky/sun color shift, headlights + window glow at night
- [x] Monsoon: rain bursts, wet-look grip reduction, fog, rain sound
- [x] Minimap: 2D canvas overlay with roads, player, mission target
- [x] Sound: WebAudio engine hum, horn, bell, explosion, pickup ding
- [x] Game over / restart flow + high score persistence
- [x] Mobile polish: big touch buttons, device-safe HUD scaling, portrait support
- [x] Juice: drift score combo popups, crash screenshake, cow "MOO" popup

## Own ideas (post-checklist backlog)

- [x] Traffic lights & intersections: shared signal cycle, AI stops on red
- [x] Passenger-on-back "pillion" visible during rides
- [x] Auto-rickshaw (tempo) swarm event
- [x] Loadshedding mode: rolling blackouts at night
- [x] Baa's chai shop pit-stop: stop for +combo refresh

## Next round ideas

- [ ] Rickshaw/'micro' bus lane-blocking events at intersections during rush hour
- [ ] Delivery variety: fragile parcel (no crashes allowed), oversized sack (slower accel), night-only "trunk baas"
- [ ] Combo multiplier display ring around player during drift chains
- [ ] Pedestrians on sidewalks that scatter when you honk
- [ ] Banda (strike) event: roads blocked with protesters, must detour
- [ ] Photo mode / free-ride mode after shift ends
- [ ] Performance pass: merge static city geometry, cap pixel ratio on phones, measure frame time
- [ ] Cops: crash too much and a traffic police (with white gloves) chases you

