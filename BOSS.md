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

## Phase 3 — Look (DONE)
Warm lighting, soft shadows, ambient occlusion, bloom, color grading, haze,
believable mountains.
- [x] Warm elevation-tinted sun + shadowless fill + stronger hemi; ACES 1.28
- [x] Ground: dusty-valley detail texture + macro overlay (was flat toon slab)
- [x] Roads: UV-stretch bug fixed (H roads shared V texture), wheel-track
      asphalt, paving-slab footpaths and plaza
- [x] Mountains: 4 ridged-noise layers, baked haze, snow line, per-face
      sun shading (was flat sawtooth rings); cumulus cloud sprites
- [x] Stupa rebuilt (plinth terraces, dome, harmika eyes, 13-step spire)
- [x] Scooter body: extruded side-profile shells (was sphere blobs)
- [x] Marker beams slimmed + proximity-faded (were milk-glass towers)
- [x] Kerbside parking rows + traffic actually visible (VehicleSystem.add
      never attached meshes to the scene — traffic was invisible)
- [x] Distant generic blocks: per-block skyline character (low rows / mid
      mix / tall slabs), story-aligned facade textures (1 tile = 2 storeys
      × 4 bays with slab bands, sills, shutters, arches, concrete-frame
      variant), rooftop clutter (tanks, sheds, parapets, rebar, antennas),
      setback top storeys; geometry merged per block
- [x] Market/chai stalls: sagging canopies + valances, plank tables, fruit
      pyramids on platters, crates + gunny sacks, price boards; chai stop
      rebuilt as an open-front chiya pasal (tin roof, counter, glass case,
      kettle + LPG, shelf jars, painted sign, steam)
- Phase 3 verdict Dec 2026: warm light, haze, mountains, ground/roads all
  pass at street level. Weak spots left for polish passes: night scenes
  still too dark, the yellow race arrow is oversized, player scooter still
  reads blobby from behind.
- [x] Perf: distance culling (vehicles 150m, peds/dogs 100m, stalls 110m;
      AI keeps simulating), shadow frustum 190m -> 124m, phone populations
      (18 AI vehicles / 16 parked / 24 peds / 6 dogs on pointer:coarse).
      Draw calls ~9.4k/frame (renderer.info sums 3 frames: 28.3k captured),
      ~15.4M tris/frame. Next levers if needed: merge Thamel sign planes,
      fewer multi-material vehicle draws, shadow autoUpdate throttling.

## Phase 4 — Feel (DONE)
Smooth driving, camera, collisions, animation, sound.
- [x] Driving physics: accel/drag/drift/grip/lean/puncture already tuned;
      verified ram tests (no wall clipping, clean errors).
- [x] Camera: speed-stretched boom, FOV kick, speed look-ahead, lower booms
      per vehicle, boom occlusion clip. Judged in drive screenshots.
- [x] Animation: ped walk/run clips, rider Sitting pose, wheel spin + steer,
      scooter lean. Night scenes no longer too dark (verified Dec 2026).

## Phase 5 — Action (DONE)
Car stealing, police chases, explosions, story missions.
- [x] Car stealing: E enters nearest vehicle, jack notify feeds story.
- [x] Police chases: wanted stars, spawns, nakabandi roadblocks, busted
      state; cruisers now route the street grid (Manhattan waypoints) and
      charge direct inside 25m — was straight-line grinding into blocks.
- [x] Explosions: fireball + shockwave + smoke pool, splash-damage chain
      reactions (verified: 3-car blast chain wrecks the player's car too).
- [x] Story: 7-chapter campaign, giver/dialog/objective/reward cycle pays
      cash and advances (chai-run verified end to end; all types covered
      by the def table: goto/deliver/jack/speed/survive/race/wreck).

## Phase 6 — UI, phone performance, bug fixing. Then expand the city at the same quality. (DONE)
- [x] Phone perf: culling + coarse populations (see PERF notes below).
- [x] Bug hunt: 40s random-input free-drive — no page errors, no NaNs.
      Re-run clean after every visual change in the Dec 2026 pass.
- [x] Guide arrow: slimmed dart that shrinks near the chase camera (at close
      range it used to fill the frame as a giant yellow chevron).
- [x] City expanded 7x7 -> 9x9 (~370m across) at the same builder quality;
      all centre-relative features remapped.
- [x] Story campaign verified END TO END (tools/storytest.mjs, Dec 2026):
      all 7 chapters complete, full payout Rs 3350, no errors. The harness
      itself needed fixes (exit-before-jack, timer fast-forward for slow-mo
      headless) — see tool comments.
- [x] Perf census corrected (tools/perf2.mjs, per-frame, iPhone-13 profile):
      phone 1515 draw calls / 2.25M tris per frame; desktop 3049 calls /
      4.75M tris incl. GTAO. The old "22M tris/frame" note was a 3-frame
      renderer.info sum misread, not per-frame. Re-checked after the Dec
      2026 look pass: phone 1526 calls / 2.39M tris, desktop 2395 calls /
      4.64M tris — no regression.
- Known follow-ups: real-device GPU profiling still pending (headless census
  is a CPU-side proxy); sign textures are 256px so shop names blur past ~25m.

## Phase 6 session log (Dec 2026)
- [x] Visual polish pass, judged from Playwright shots:
      roads/plaza textures rebuilt (warm dusty asphalt, quiet cracks,
      per-slab paving — the old blue asphalt + crack scribbles read toy),
      scooter rear rebuilt (flared fender + taillight, saddle, mirrors,
      rack box — was a body slab hiding the wheel with a cooler-box),
      stupa rebuilt (plaster dome, stone courses, prayer-wheel ring,
      bigger eyes), mountains rebuilt (bold snow giants + warm foothills,
      was uniform sawtooth gray), guide arrow now a slim dart.
- [x] Perf census corrected (tools/perf2.mjs, per-frame, iPhone-13 profile):
      phone 1515 draw calls / 2.25M tris per frame; desktop 3049 calls /
      4.75M tris incl. GTAO. Phone populations + culling confirmed working.
- [x] Bug hunt re-run after all changes: 40s random input, no errors,
      no NaNs.

## Phase 3 reopened (Dec 2026 session 2) — harsh-judgment pass
The earlier "DONE" verdicts didn't survive a fresh look. Fixed, each verified
in Playwright shots (`shots/`), bugs hunted via live-scene probes:
- [x] Mountains rebuilt: 3 vertex rows, smoothed sun-side shading, ragged
      rock-ribbed snowlines, per-ridge aerial haze fused to the LIVE horizon
      colour (old 2-stop pastel cutouts ghosted against the sky).
- [x] Sky dome: sun-scatter glow + horizon dust band in-shader; deeper blue.
- [x] Clouds: lumpy cumulus clusters with flat lit bases (full-quad blobs
      read as pasted rectangles); night opacity now dies back (was gray
      smudges over a dark sky).
- [x] THE "GIANT WHITE SMEARS" ON ROADS — solved with live raycast probes:
      lane dashes + potholes were MeshBasicMaterial, glowing unlit chalk
      through shadow. Now Lambert, receive shadows.
- [x] Prayer flags: weave/wear cloth map (flat quads read as confetti).
- [x] Marker/race/checkpoint beams slimmed + faded harder (was glowing pillars).
- [x] Fog tint pulled toward sky tone — distant blocks were reading as dark
      pasted slabs; matched the dome horizon tint to the same haze.
- [x] Market tarps: desaturated to sun-bleached cloth, finer stripes, patchy
      grime (pure primaries + wide bands read as circus plastic).
- [x] Vehicle headlamps sit dark in daylight (glowing yellow cubes at noon).
- "Flipped car at the plaza" that kept showing in runs turned out to be the
  NAPPING COW lying on its side (tan face + udder at glancing angle) — not a
  bug. Live probes: tools/probe_bisect.mjs, probe_dashmat.mjs, probe_which.mjs.
- Verdict after this pass: day plaza, street canyons, dusk and night all hold
  up at 1280x720. Weak spots carried forward: scooter is two-tone now with a
  handlebar cape + slim mirrors (reads fine at gameplay distance; still a
  stylized composed body up close — a real CC0 scooter GLB would beat it),
  shop sign textures blur past ~25m (256px), real-device GPU profiling
  still pending.

## Phase 3 reopened (Dec 2026 session 3) — mountains, clouds, street bug
- [x] MOUNTAINS rebuilt a third time, structurally this time: the old 3-row
      triangle strips with baked per-column vertex colours could never stop
      reading as paper cutouts (dusk silhouettes were flat faceted folds).
      Now each ridge is a plain open cylinder and the fragment shader
      computes a domain-warped ridged-multifractal profile ANALYTICALLY per
      pixel: anti-aliased silhouette edge, sun-flank lighting from the LIVE
      sun azimuth, slope-based rock exposure, vertical azimuthal gullies,
      dithered ragged snowline, couloir ribs, haze fused to the horizon.
      Verified: evening massif reads as a real layered range; day ring is a
      soft hazy range (Kathmandu haze), no facets anywhere.
- [x] CLOUDS moved from alpha sprites into the dome fragment shader (fbm on
      a plane projection) — sprite quad bounds kept ghosting at dusk. Also
      dithered the dome gradient to kill 8-bit banding; monsoon now raises
      cloud coverage. No rectangles in any sky shot.
- [x] Street bug found while re-shooting: the generic-block ground-floor
      shutter band offset used the along-row length (w/2) instead of the
      depth (d/2), so wide houses launched their shutters up to 4.5m off the
      facade — free-standing louvered walls down the footpath and road.
      Fixed (city.js); shutters now hug facades.
- [x] Gates re-run after all changes: 40s bug hunt clean (no errors, no
      NaNs), build passes, perf census fine (phone 1365 calls / 2.32M tris —
      better than the pre-session 1526/2.39M; desktop 2663 / 4.77M).
- Harness notes for future sessions: headless Playwright runs the game in
  SLOW MOTION (dt clamped at 0.05s while real frames take ~0.3s), so a
  6s drive reaches only ~1.5 game-seconds — 4-5 km/h on the speedo after a
  standing start is normal, not a driving bug. Use window.__giveCar() to
  jack deterministically (E only reaches 3.2m and races a moving AI car);
  tools/skyshot.mjs + tools/speedprobe.mjs + tools/ringshot.mjs added.
- Carried forward: roads in building shadow read dark navy (pre-existing;
  candidate for an ambient/fill tune); day ring could carry a touch more
  contrast; ground floors are still uniformly shuttered (variety pass:
  open shopfronts / painted shutters / awnings) — next look-pass item.

## Phase 3 reopened (Dec 2026 session 4) — ground-floor variety pass
Carried-forward item from session 3: ground floors were uniformly shuttered.
- [x] Open shopfront bays in Thamel ground floors: 62% of lots get a 1-2 module
      recessed bay with painted interior scene (kirana shelves / textile bolts /
      pots-and-brass bhandar, canvas-painted, warm constant emissive — shops
      light themselves on inverters through loadshedding), dark jambs/soffit/
      back-slab shell, counter + crate + sack props, sagging scalloped awning
      (UV-tiled stripes ~40cm, catenary droop; first pass had giant candy
      stripes). Facade AABBs split so you can walk INTO the bay; body box
      shifts back and a header wall keeps the facade line solid.
- [x] Painted rolling shutters: 6-mutation palette (teal/rust/mustard/green/
      blue/weathered) replacing bare metal-wall modules; generic blocks now
      take the same palette on ~half their ground-floor bands (was one gray).
- [x] Ground-floor kit window modules darkened to closed-glass tone — their
      desaturated kit glass blew out to paper-white slabs in sun (the last
      toy tell at street level).
- Debug harness added: frozen-frame custom-camera aerials (kill rAF, render
  with camera.constructor clone — the chase cam can't be parked), row ray-map,
  omni ray census. LESSON: teleporting the on-foot player onto road edges can
  drop the camera inside randomly-parked kerbside vehicles — headless shots
  that "engulf" the camera are usually that, not scene bugs.
- Verified: head-on rows day (bays read as real lit shops, glass fronts dark),
  night (interiors glow, neon signs, lamp pools), aerial shows no stray bay
  geometry. Gates: bughunt 40s clean; perf phone 1465 calls/2.28M tris,
  desktop 2809/4.38M — no regression.
- Carried forward: upper-story kit windows still white-trimmed (small, framed
  — acceptable); shop sign textures 256px blur past ~25m (now 512 for boards,
  generic signs still 256); real-device GPU profiling pending.

## Session 4 addendum — shadow-fill tint
- [x] "Roads in building shadow read dark navy" — resolved: day hemisphere
      fill desaturated 0xbfd8ef -> 0xc9d6de; shadowed asphalt now reads dusty
      gray-brown against warm paving (A/B crops hemi2 vs gf2). Dusk + night
      re-shot and hold; bughunt clean.
- Harness note: dayNight.time is a 0-1 day fraction — sunrise 0.25, noon 0.5,
  sunset 0.75, night 0.97. (nightdrive.mjs's "0.45 evening" comment is wrong;
  0.45 is high day.)

## Session 5 (Dec 2026) — temple square authenticity pass
Carried-forward judgment: the temple square — the district's centerpiece — still
read toy in fresh shots despite all phases being marked done. Fixed, verified in
Playwright shots:
- [x] Plaza paving: dedicated worn fired-brick texture (staggered courses,
      tight muted-terracotta variance, heavy dust washes, pale pol-path arcs).
      First brick attempt scattered red/ochre/maroon per brick — candy
      confetti; second pass tightened to one hue family + dust. Footpath
      slab grout softened (hard black grout = printed bathroom tile).
- [x] Eyes stupas unified: buildEyesStupa(cx, cz, S) builds BOTH the central
      plaza stupa (1.0x) and the east landmark (1.3x). The east one had been
      left as a plain untextured marshmallow with loose gold bollards — the
      single worst toy-tell left in the city. Now full plaster/stone/spire
      treatment.
- [x] Prayer-wheel rings: continuous stone sill wall + wooden coping rail on
      posts, drums set into it (free-standing drums read as pill bottles).
- [x] Dome weathering: irregular faint runoff streaks + splash-zone grime
      (evenly-spaced similar stripes made the dome read as a pumpkin).
- [x] Harmika face redrawn: joined gold brows, almond eyes with iris rings,
      red nose curl. Round black ellipses with catchlights read as PANDA.
- Gates: bughunt clean, build passes, perf phone 1538/2.40M, desktop 2877/4.86M.
- Harness: east landmark stupa sits at (69,69) — shotat.mjs x z heading
  55 55 0.78 centers it from the southwest. Heading semantics are
  unintuitive; probe with ±π/2 steps rather than deriving.
- Carried forward: race start ring still a glowing gold coin at glancing
  angles (affordance, low priority); scooter up close; sign blur past 25m;
  real-device GPU profiling.

## Session 6 (Dec 2026) — night flood + black diamond + dusk ridges
Fresh harsh-judgment batch over the carried-forward list. Three real bugs found
and fixed, each verified in Playwright shots:
- [x] NIGHT FLOODLIGHT (worst offender): every night/dusk shot had a giant
      blown-out white pool filling the bottom half of the frame. THREE stacked
      causes, fixed in order: (1) the vehicle 60-intensity/42m headlight beam
      also ran while ON FOOT — on foot is now a dim phone torch (1.8 int,
      15m, 0.38 rad; in-vehicle beam restored on entry); (2) the torch at
      intensity 8 still decayed past white directly underfoot — 1.8 keeps the
      centre under ~1.0; (3) street-lamp pools were 15m additive quads at
      0.75 opacity whose radial gradient touched the quad rim — standing in
      one read as a stadium flood with hard straight plane edges. Pools now
      10.5m, 0.45 opacity, gradient dies at 0.78 of the quad. Mid-road night
      (f5/f11) is now properly dark with warm windows; corner lamp pools read
      as lamps.
- [x] BLACK DIAMOND over the east stupa square: the east (and west pagoda)
      landmark blocks had NO paving — bare dirt, and the macro ground
      multiply overlay (dark ellipses v60-90 at alpha up to 0.26, 2x2 over
      420m) stacked to a ~0.35 multiplier that sent patches of it near-black
      from street level. Both landmark blocks now get the same worn-brick
      square as the hero plaza; macro texture rebased near-white (#eae6dc)
      with gentle blob band. Day square reads warm brick again.
      NOTE: several probes during the hunt had their chase camera end up
      INSIDE the stupa dome / shopfront bays / parked cars — the session-4
      "engulfed camera" gotcha. Renders from those poses (giant cream dome
      interior, red-slab margins) are harness artifacts, not scene bugs.
- [x] DUSK MOUNTAINS read as one uniform purple sawtooth: the ridge shader
      had flank lighting but no hue split at low sun. Added alpenglow: when
      the sun rides the horizon (uGlowK from |sunDir.y|), sun-facing flanks
      take a warm burn (1.35,1.00,0.82) while shaded flanks sink violet
      (0.60,0.55,0.85), scaled up flank elevation. Dusk ring now has
      shade/sun separation and a visible snowline.
- Gates: build passes, bughunt + perf re-run below.
- Carried forward: race ring still a gold coin at glancing angles; scooter
  stylized up close; sign textures blur past 25m; real-device GPU profiling.

## Session 7 (Dec 2026) — harsh-judgment pass over the carried-forward list
Fresh evidence batch first (shots/s7*.png), then fixes, each verified in
Playwright shots:
- [x] RACE GATE re-judged: the posts+banner+halo rebuild from an earlier
      session actually holds up at glancing angles (fresh_ring.png) — that
      carried-forward item was stale. The REAL coin-on-the-road was the
      SHOP drive-in ring, see below.
- [x] SHOP DRIVE-IN RINGS (worst offender, visible in 4 shots): the fat
      3m-radius emissive torus beside each shop read as a glowing pool
      float lying on the footpath — glancing angles made it a giant teal
      donut, and it glowed all night. Replaced with a worn painted tarmac
      apron (corner brackets + shop-colour stop bar, canvas-painted, dust
      washes) plus a slim additive halo that only brightens while the
      player is stopped in the bay. Day and night verified.
- [x] SCOOTER/TEMPO HEADLAMP BUG: v.headlight must be the lamp MATERIAL
      (the day/night loop writes v.headlight.emissiveIntensity) — scooter
      and tempo builders passed the MESH, so the write landed on the
      Object3D and every scooter/tempo ran a static 0.4 amber emissive
      headlamp at noon. Found via a live-scene material probe
      (tools/s7lamp.mjs); fixed, all lamps now sit dark in daylight.
- [x] TRAFFIC LIGHTS rebuilt: old head was a dark slab with two fat glowing
      spheres (one per axis) — a pole with two bare coloured balls. Now a
      proper three-lens signal head per axis: dark housing, recessed lens
      discs, visor hoods, unlit lenses dark in their own tint, active lens
      lit (emissive 1.7). All instanced (poles/shells/6 lens meshes) so 81
      intersections cost ~10 draw calls. Day + night verified close-up.
- [x] CROWDS (biggest feel gap): central Thamel street at noon showed ONE
      pedestrian. Desktop peds 44 -> 72, phone 24 -> 28; core peds now
      haunt the central ~170m instead of the whole 368m grid (spread
      citywide = 1 ped per ~60m of sidewalk); ~a fifth of the crowd strolls
      the temple square (plaza previously had nobody on it); road peds
      occasionally pause to window-shop. Plaza now reads as a living
      square (~12 peds around the stupa in shots).
- [x] MARKET CANOPY ROWS: all-pale-blue chance streaks read as one white
      picket fence. Palette widened to 6 sun-bleached hues, adjacent
      stalls take different hue indices. Row now reads as mixed bazaar.
- Stale carried-forward items confirmed resolved: sign textures (all
  makers now share the 512px generator; "KAJU ELECTRONICS" crisp at 30m).
- Gates: build passes; bughunt 40s clean x2; story campaign end-to-end
  still 7/7 chapters, Rs 3350, no errors; perf census phone 1584 calls /
  2.53M tris, desktop 3926 / 5.26M (phone +46 calls vs pre-session — the
  extra peds; acceptable).
- Carried forward: scooter still a stylized composed body up close (no CC0
  scooter GLB source found; would need one to beat it); real-device GPU
  profiling pending; story/mission marker toruses (1.5m) are game-y but
  read acceptably at gameplay distance.
- Harness notes: plaza teleports engulf the chase camera in market stalls
  and shopfront bays CONSTANTLY — evidence shots must use road-centre
  coordinates (x/z on multiples of 46 +/- <=5). tools/s7evidence*.mjs are
  the batch-shot pattern (one server run, several snaps).

## Session 8 (Dec 2026) — monsoon, night pools, real scooter, canopy variety
Fresh evidence batch (s8*.png) over never-recently-judged scenes: rain,
dusk, skyline, animals, crossroads. Four real defects found and fixed,
each verified in Playwright shots:
- [x] MONSOON WAS BROKEN IN DAYLIGHT (worst offender): pale-blue additive
  streaks vanish against a bright sky — rain at noon was literally
  invisible; the road stayed dry-looking and the sky kept full sun + crisp
  shadows. Fixes: streaks now DARKER than the scene by day, additive pale
  at night (blend switches on nightFactor), longer (1.4m) and slanted,
  650 drops; DayNight gained rainDim — sun cut 72%, ambient cooled toward
  overcast gray; both road materials wet-darken (main.js passed only
  roadMat, so horizontal roads NEVER darkened — now city.roadMats); UI
  swaps ☀️ for 🌥️ under the monsoon label. Noon downpour now reads
  instantly (s8b_rain_day).
- [x] NIGHT FLOOD POOL (2nd pass): the giant white pool at (1.5,-92) was
  NOT the torch — isolation test (all dynamic lights killed) showed it was
  the street-lamp additive quad: even radial gradient + bloom = milky disc
  half a road wide (the s6 probe missed it because loadshedding had dimmed
  the material below its opacity filter). Pool gradient rebuilt: hot core,
  fast falloff, warm tint, opacity 0.45 -> 0.34. Also the on-foot torch
  really was too loud: 1.8 int / 15m / 0.38 rad stamped a ~6m white disc —
  dialed to 0.5 / 9m / penumbra 1.0 aimed 6m ahead. Night streets read as
  lamp-lit, not flood-lit (s8b_torch, s8c_pool_nolights).
- [x] REAL SCOOTER GLB (top carried-forward item): asset hunt found NO CC0
  scooter exists in Quaternius/Kenney packs (verified against both
  mirrors); sourced "low poly scooter" by Thomas Saint Pierre (s1pierro),
  Google Poly archive, CC-BY 3.0 (~1.1k tris, static mesh, HF dataset
  codepawl/google-poly-glb). Player + AI scooters now wear it with rider,
  delivery box, rack, tail/plate/headlamp remounted. Chase-cam rear view
  no longer blobby — mirrors, leg shield, real proportions (s8scoot_*,
  s8drive_*). Credited in CREDITS.md. Wheels are baked into the mesh, so
  no spin/steer animation (returned steer: null — an empty-array truthiness
  crash in updatePlayer was caught by bughunt and fixed). Costs ~230 extra
  draw calls/frame from the GLB's 12 unmergeable primitives — acceptable;
  consolidation noted as a future lever.
- [x] MARKET CANOPY ROW: still read as one repeated pale-teal picnic
  blanket — hue pairs too low-contrast plus a random pick producing
  identical runs. Palette carries hue in the ground colour, cloth patterns
  vary per stall (diagonal / panel stripes / solid+seam / patchwork), and
  slots rotate deterministically (i*3+row) so neighbours always differ.
  Row now reads as a mixed bazaar (s8e_canopy).
- [x] Minor: speedo hidden on foot (stuck at 0 km/h); ground dry-grass
  desaturated (tiled into lawn-green patches between downtown buildings —
  confirmed gone in s8d_grass).
- Gates: build passes; bughunt 40s clean; story campaign 7/7, Rs 3350,
  no errors.
- Perf note: phone 3-frame census ~9.0k calls / 11.9M tris, desktop ~17.8k
  / 24.5M — SAME as the previous commit measured identically (17.1k /
  24.2M), so the s7 ledger numbers were a different counting method, not a
  regression. Do future comparisons re-measuring the baseline commit.
- Carried forward: blank cream END walls on lot rows facing cross streets
  (mild — plausible plaster gable, but a small window or drainpipe would
  help); parked car clipping a building corner (seen once, s8scoot_front —
  needs a repro before touching placement); night plaza darkness (plaza
  itself has no lamps); scooter GLB material consolidation (~12 draws per
  scooter); real-device GPU profiling still pending.
- Harness notes: on-foot camera teleports are the engulfed-camera trap;
  driving shots work via window.__giveCar() after teleporting a parked
  scooter to a road centre, then carrying it (set pos + speed on an
  interval) — real ArrowUp throttle wedges against footpath stalls.
  tools/s8drive2.mjs is the pattern.

## Session 9 (Dec 2026) — the "parked car clip" solved, night plaza lit, scooter 12->2 draws
Fresh evidence batch (s9*.png) over the session-8 carried-forward list. The parked-car
mystery turned out to be a BUILDING bug, and three real fixes landed, each verified in
Playwright shots:
- [x] PARKED CARS CLIPPING BUILDINGS — root cause found, and it wasn't parking.
      A deterministic census probe (tools/s9parkprobe.mjs: parked-vehicle footprints vs
      building obstacle AABBs) showed 30 overlaps. The generic-block perimeter rows placed
      each house CENTRED on the face line, so a deep house (d up to 8m) bulged up to 1.2m
      PAST the block edge into the footpath and road — wall-to-wall rows were quietly
      leaning over the kerb and kerbside cars hit their corners. Fix (city.js): house
      centres now sit back d/2 so the FRONT sits exactly on the facade line. Census after:
      30 -> 4 (all marginal circle-test false positives against stall/counter props,
      real overlap <= 0.7m). The inboard-row courtyard gap also now holds at every depth.
- [x] END WALLS facing cross streets: generic gables already carry the facade texture
      (the s9 carried-forward note was stale for generic blocks), but they now also get
      per-house dressing — small dark window + pale sill on ~70% of taller gables, a
      drainpipe running to the roof on ~55% (merged into the static buckets, free).
- [x] NIGHT PLAZA DARKNESS (the district's centerpiece went pitch-black): the four
      corner lamps' 10.5m pools only reach ~5m from their posts, leaving the whole
      middle of the 36m square a void (verified with loadshedding pinned OFF — the
      random blackout state had been confounding earlier night shots). Fixes: four
      mid-edge lamp posts close the ring; a ring of 16 butter lamps around the plinth
      base (emissive, dials with the neon system — flames outlast loadshedding, like a
      real shrine); one warm PointLight (0xffbf80) just off the dome that lifts the
      stupa and nearby paving out of the dark, dialed by nightFactor in main.js.
      First pass read molten-red on the dome (intensity 13, 0xffa95e) — toned to 9 /
      gold. Night square now reads as a lit evening temple (s9p_night_onplaza).
- [x] SCOOTER GLB CONSOLIDATION: the Poly scooter ships 12 flat-colour primitives,
      each its own material = 12 body draws per scooter. All 12 materials are texture-
      free, so assets.js _consolidateScooter() bakes every colour into vertex colours
      and merges the GLB into TWO meshes: paint panels (material stays per-instance so
      the paint-shop respray keeps working) + one SHARED vertex-coloured body
      (Assets.scooterRest, swapped back over deepClone's copy in buildScooterModel).
      Scooter group 26 -> 16 meshes (rider + props are the remainder). Verified by
      mesh census + close shots; paint channel ('BLUE') still found, respray intact.
- Gates: build passes; bughunt 40s clean (no errors, no NaNs, bad:[]); story campaign
  end-to-end 7/7 chapters, Rs 3350, no errors; perf phone 1236 calls / 2.38M tris
  (BETTER than the s8 baseline 1365-1584 calls — the consolidation more than paid for
  the plaza lamps). Desktop census half of perf2 died on a Playwright context-dispose
  flake; phone number is the gate.
- Carried forward: real-device GPU profiling still pending (no device in this env);
  scooter props are still 7 small per-instance draws (tail/headlight must stay
  per-instance for brake/wreck states; box/plate/lid/tubes could share materials for
  ~4 more draws each); sign textures verified fine; story/mission markers unchanged.

## Session 10 (Dec 2026, completed across two envs) — explosion wash solved, tempo finally a tempo, race banner cloth, driver heads clamped
Picked up the interrupted session-10 probes (s10evidence + a stack of
half-run bisect tools). Fresh evidence batch first, each fix verified in
Playwright shots:
- [x] GIANT PALE BLOB (s10_boom) — TWO stacked causes, both fixed:
      (1) the fireball was 40 additive PointsMaterial sprites at 2.2m WORLD
      size; stacked additive at a legitimate 6-10m viewing distance (the
      player who wrecks a car always stands that close) saturated to a pale
      wash that filled the frame. Now 30 sprites at 1.6m with a dimmer ramp
      — reads orange, street detail survives behind it.
      (2) THE BIGGER ONE: the ShockRing torus (tube 0.28) scales to ~10x
      over its life — a 5.6m-THICK glowing donut that read as a giant flat
      yellow pancake hovering over the whole intersection (this is what the
      earlier bisect probes were really chasing; their results were invalid
      anyway because randomRoadPoint re-randomizes the pickup every page
      load — pinned probes required). Tube now 0.05: a slim expanding ring.
- [x] TEMPO REBUILT (worst vehicle toy-tell: a rounded tub with a wheel
      glued to its back and a driver's head poking through the roof).
      Tall canopy cabin rising to head height (first attempt was a lip
      buried in the shell roof — judged and redone), rear window + frame,
      spare wheel hung flat on the tail, plate, rear fenders arching over
      the rear wheels, two small taillights, side rub strips so tub and
      canopy don't read as one monolithic loaf, driver seated forward
      behind the windshield. Verified at parked 3/4 — reads as a tempo.
- [x] RACE GATE: the flat saturated-gold plank on posts read as a toy
      crash barrier from way down the street. Now a sagging painted cloth
      banner (maroon field, gold rope trim, stencilled "KTM MAYHEM • GAIRI
      ID JATRA", sun-fade toward the poles, mild emissive so it reads at
      dusk) hung between the posts. Head-on and glancing verified.
- [x] DRIVER HEADS THROUGH ROOFS (found while judging the tempo fix): on
      low bodies (sedan-sports, taxi) addDriver's 17% seat factor put the
      skull in plain air above the roofline. Head-below-roof clamp added;
      new window.__driverProbe census (Box3 head vs body top): 77/77
      drivers at or below the roofline.
- Gates: build passes; bughunt 40s clean x2 (after tempo + after driver
  clamp); story campaign end-to-end 7/7 chapters, Rs 3350, no errors;
  phone perf census 7753 calls / 12.78M tris (3-frame sum — fewest calls
  yet recorded on this method; tris +7% vs the s8 ~11.9M from the tempo
  cabin, acceptable).
- Harness notes: vehicle TELEPORT probes don't stick — the sim keeps
  moving the vehicle (mode='parked' doesn't hold it); judge vehicles at
  their NATURAL parked spot by deriving the player pose from v.pos/v.heading
  (tools/s10tempo2.mjs is the pattern). Heading convention: forward =
  (sin h, 0, cos h), so heading -PI/2 faces -X. page.evaluate string bodies
  must be IIFEs. THREE is not on window — add Box3-based debug hooks to
  main.js (window.__driverProbe) instead of probing geometry from the tool.
- Carried forward: micro/van rear pentagon plate is a Kenney GLB quirk
  (mild); real-device GPU profiling still pending; the yellow race-gate
  posts + gold caps are now the plainest thing on the street (fine).

## Session 11 (Dec 2026) — stunt ramp rebuilt solid, banner back face, dawn fixed, fireworks made visible, traffic no longer drives through ramps
Fresh evidence batch (s11*) over scenes never or rarely judged: sunrise, stunt
ramps, fireworks, police cruisers, tempo parade, HUD. Five real defects found
and fixed, each verified in Playwright shots:
- [x] STUNT RAMP WAS A FLOATING PLANK (worst offender in the batch): the "ramp"
      was a thin box tilted at the incline angle — it floated over the road with
      open triangles underneath and its sunlit UNDERSIDE read as a giant flat
      saturated-orange plank in the middle of a Thamel street. Rebuilt as a
      solid triangular-prism wedge (custom BufferGeometry with per-face
      material groups — an array material on ungrouped geometry draws nothing)
      dressed as a hand-built timber ramp: worn plank deck with tire streaks and
      a faded chevron band at the lip, red-oxide X-braced plank sides, plank
      back wall with a worn STUNT stencil, slope rails + hazard lip board, and
      Lambert approach chevrons (the old MeshBasicMaterial yellow planes glowed
      unlit through shadow — the classic chalk-smear bug class).
- [x] TRAFFIC DROVE THROUGH THE RAMP: lane-following AI never receives
      obstacles. A swung-kerb pass is the only lateral band that fits on a 10m
      road, so RAMP_W went 4 -> 3.2; ramps must now be built BEFORE the vehicle
      system (parked slots skip the swing band — a swung car landing on the
      kerbside parked row was the s11v pile-up); relocateNear rejects ramp
      footprints (the original "van inside the wedge"); lane traffic drifts
      toward the kerb on its OWN side while a ramp is ahead (<18m) and falls
      back after; police obstacles get the ramp list too. The player is never
      blocked by ramp obstacles — climb physics owns the deck. Verified: clean
      approach shot, parade files past the ramp line single-file.
- [x] RACE-GATE BANNER MIRRORED from the north approach (DoubleSide showed the
      same canvas backwards — "KTM MAYHEM" reversed reads as a bug). Second
      cloth behind the front one with u-flipped UVs, 2cm forward; text now
      reads correctly from both sides (verified from the north).
- [x] DAWN READ AS EVENING: the label keyed on sunHeight>0, which covers both
      morning and evening — 8am was labelled "Evening". Now keyed on the day
      fraction (time<0.5 = Dawn). Also: the sunset-tint band died by
      |sunHeight|*4 so 0.28 (sun 0.19 up) got NO warm tint, and windows ran a
      linear _night glow that had them fully lit against a bright blue sky.
      Tint band widened (*2.6); window glow now smoothsteps 0.5..0.95 so
      windows stay dark until daylight genuinely fades. Dawn shot verified.
- [x] FIREWORKS WERE INVISIBLE IN PLAY: rockets launch AT the player and burst
      at 10-13m altitude — outside the chase camera's frustum; score ticked,
      nothing on screen (probes: tools/s11fwprobe.mjs prints rocket/burst/camera
      state per frame). Chaos launches now go ~17m AHEAD of the focus's travel
      direction (+-6m lateral). Verified: multi-colour shell bursts fill the
      upper frame over a night street. Carried forward: particles are soft
      PointsMaterial orbs (no trails) — reads as fireworks at a glance, but
      streak trails would read better up close.
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story campaign
  end-to-end 7/7 chapters, Rs 3350, no errors; perf phone 1540 calls / 2.56M
  tris (within the recent 1365-1584 / 2.28-2.53M band — no regression).
- Harness notes: fireworks are now on window.__game (startChaos(seconds) is the
  deterministic trigger; KeyF races a 16s cooldown). Headless slow-mo needs
  ~13-17s real from startChaos to a visible burst. The (4,-18) pose is inside
  the plaza stall engulf trap — road-centre coordinates only. Line-to-target
  player poses STILL land inside shopfronts (swarm evidence) — pose along the
  target's own lane instead (tools/s11verify2.mjs pattern).
- Carried forward: firework streak trails; real-device GPU profiling still
  pending; micro/van rear pentagon plate (Kenney quirk); scooter props ~7
  per-instance draws; dawn shot could carry slightly more ambient warmth
  (acceptable now).

## Session 12 (Dec 2026) — daylight-glow bug class finished off, noon mountains measured
Ran the never-executed s12 evidence batch (on-foot, stalls, cows, explosion,
wreck, story, race, jack, night rain, dawn rain) with fresh harsh judgment:
- [x] NEON TRIM STRIPS GLOWED AT NOON (worst offender, 3 shots): magenta/cyan
      trim bars over buildings were in neonMats whose 0.35x day floor is
      LINEAR — MeshBasic 0.35 linear renders as ~63% display brightness, i.e.
      still neon. Split into city.neonTrimMats, dialled 0.10 + glow*1.6 (same
      1.7 night ceiling; verified #e040fb -> #4d1058 at noon, #ff53ff at night).
- [x] TRAFFIC LIGHT LENSES glowed at noon (emissive 1.7 around the clock — the
      same class as the s7 headlamp bug). Active lens now 0.22 + night*1.48;
      night unchanged.
- [x] SHOP DRIVE-IN HALO glowed teal on rain-dark asphalt at dawn: idle opacity
      now 0.04 + night*0.13 (was constant 0.15). Dawn A/B reads as wet paint.
- [x] NOON MOUNTAINS (carried forward twice): ridge shader thins haze 30% under
      a high sun and widens the flank-shading range (0.60-1.25 -> 0.44-1.34 at
      dayClear). Measured A/B on a fixed out-of-town pose (tools/s12mount.mjs):
      band mean -8 pts, stddev 40.4 -> 43.3. Dawn/dusk paths untouched
      (dayClear is 0 there). Improvement is real but moderate — still the
      weakest background element.
- Harness artifacts SOLVED, not scene bugs: (1) the "giant fat gold ring"
  around explosions in s12d/e is the RACE START HALO — the chase camera lags
  ~45m behind a teleported player in headless slow-mo, so the gate at (0,-30)
  fills the frame with the fireball 33m beyond lining up inside it; the crop's
  28-segment edge matches RingGeometry(1.9,2.2,28) exactly. (2) The "intact
  ambulance next to the fire" is an unrelated AI car — takeDamage(999) on a
  teleported AI vehicle snaps back to its route while explode() plays at the
  teleport spot; husk charring itself verified 11/11 meshes -> #18181c.
  (3) The "tipped scooter" is a parked scooter with seated rider seen side-on
  (probe: parked rotation.z all 0.00).
- Gates: build passes; bughunt 40s clean x2; story campaign end-to-end 7/7,
  Rs 3350, no errors.
- [x] Pre-applied interrupted-session work verified: fireworks streak trails
      render (thin radiating lines beside the orb cluster, s12fw3/4 — snap on
      a POLLED burst, not a timer: headless slow-mo drains a rocket fuse
      0.05 per ~2s real, so a burst needs ~35s real, not the 15s a timer
      guess gives); noon blast reads orange with the slim shock ring;
      canyon-fill fix in daynight.js confirmed by bright day shots.
- [x] Perf census re-run: phone 1571 calls / 2.43M tris, desktop 3465 /
      5.07M — within the recent band, no regression.

## Session 13 (Dec 2026) — gameplay markers joined the daylight-glow fix class
Fresh evidence batch (tools/s13evidence.mjs) over scenes never or rarely judged
on their own: tempo parade, police chase + roadblock, busted state, ped/dog
close-ups, prayer flags, full-city aerial, stunt jump. One real defect found;
fixed and verified:
- [x] MISSION/STORY/RACE MARKERS GLOWED AT NOON (visible in 3 of 9 shots): the
      pickup beam (additive 0.32), story beams, and the race start halo
      (additive 0.32 constant) all rendered as glowing slabs/coins in daylight —
      the same bug class as the s12 neon-trim / traffic-lens fixes, never
      applied to gameplay markers. All three systems now take nightFactor
      (set in main.js) and dial: beam colours 0.16 + night*0.84, marker icon
      emissive 0.22 + night*1.28, race halo opacity 0.05 + night*0.27, cp ring
      emissive + cp beam colour same treatment. Noon A/B: beam invisible, ring +
      spinning diamond carry the wayfinding; night unchanged (full glow).
      races.js also gained named cpRingMat/cpBeamMat (was a per-frame
      children.find hack).
- Verified: noon/night marker A/B, race ring at noon (tools/s13verify.mjs,
  s13v_*). Gates: build passes; bughunt 40s clean; story campaign end-to-end
  7/7 chapters, Rs 3350, no errors; perf phone 1556 calls / 2.47M tris,
  desktop 3721 / 5.25M — within the recent band.
- Harness verdicts (NOT scene bugs): parade shot still unjudgeable — three
  pose strategies (ahead of lead, behind tail, behind innermost car) all
  engulfed the camera (convoy spawns at the grid edge heading outbound, and
  road-edge teleports land inside kerbside parked cars — the s4 trap);
  the tempos themselves were rebuilt and judged in s10, so dropped. Aerial
  needs the frozen-frame custom camera (tools/s13aerial.mjs) — the chase cam
  overrides manual camera moves; at 260m the fog washes roofs to near-white
  and the ridge cylinders read as dark bands from above (aerial-only, mild).
  Roadblock/busted/jump shots didn't trigger their states in headless slow-mo
  (cruisers spawn far, busted needs the proximity timer, vehicle teleports
  don't stick) — the underlying systems were verified in s10/s11 probes.
- Never-judged scenes that PASS: rigged peds at 4.5m (s13e), street dog
  close (s13f), prayer flags + market canopies (s13g/s13i), plaza with
  crowds (s13d), night chase street (s13b).
- [x] Market stall BACK PANELS billowed (was a dead-flat plane sharing the
      canopy material — straight vertical edges + uniform brightness read as
      paper sheets propped on the poles). Now tacked at the top corners with
      a backward wind bulge + cross ripples and recomputed normals; verified
      in the s12b pose. Bughunt clean after.
- Carried forward: noon mountains could still take another touch; distant
  signboards mip to flat coloured slabs past ~40m (inherent to canvas
  textures, mild); real-device GPU profiling still pending (no device here).

## Rules
- Playwright screenshots after each change (`node tools/screenshot.mjs`); judge harshly,
  redo weak work. Never mark done just because code exists.
- `npm run build` must pass; commit after each improvement.
- Never edit `.github`, never commit secrets.

## Session 14 (Dec 2026) — the "burnt facade" bug class found and fixed
Fresh final-boss evidence batch (tools/fb1_evidence.mjs — stupa close/side,
Thamel day/night, facade close, plaza) with harsh judgment. Verdicts:
- [x] UPPER FACADES READ AS BURNT (worst offender, 4 shots): dark recessed
      window modules + unlit facades. Two-part fix, measured:
      (1) Module mix: tools/fb3c_each.mjs isolates every upper-storey kit
      module — Brick_Window_CurvedDouble (dark arched grid) and
      Brick_RedWhite_DoubleWindow (tall slate panes) read as charred voids
      at street distance; they were 40% of the window mix. planLot now
      weights the light modules (Square_Single/Inset_Window/Inset_Curved)
      and keeps the dark doubles as ~22% accents only.
      (2) Fill: west/east facades get no sun at noon (sun azimuth is due
      south at noon, sunOffset.z=24) — they live on hemi alone, and the kit's
      baked window-recess AO crushed to near-black. Noon hemi 2.82 -> 3.8
      (0.5 + daylight*3.3). Measured west-wall band (tools fb2 pose,
      PIL region mean): 91/57/56 -> 154/103/70 R. Night floor 0.42 -> 0.5;
      night shots re-judged, still moody, not washed.
- HARNESS BUG: `vite preview` (spawned by every tools/*.mjs) serves the
  STALE dist/ build — screenshot A/B runs after source edits were no-ops
  until `npm run build`. All evidence runs must rebuild first. Detected by
  probing live light intensities (tools/fb5_probe.mjs: hemi showed 2.66
  after an edit that set 3.8).
- Carried forward from fresh judgment: stupa dome still reads as a smooth
  egg from plaza distance; hero plaza has a large empty brick apron with
  visible tiling repeat and no pilgrim flow; road lane markings sit at
  wrong angles in places + one flat mustard macro-overlay rectangle reads
  as a pasted patch (fb1_facade bottom-left); mountains still pale paper
  curtains (fb1_stupa_side); banner text can crop mid-word.
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story 7/7,
  Rs 3350, no errors.

## Session 14b — the hero plaza got its kora
fb1 verdict: the temple square was an empty brick apron with people drifting
aimlessly, and the brick repeat read as wallpaper across 42m.
- [x] KORA PILGRIMS (peds.js): a pilgrim class that holds a clockwise
      circuit at radius 10.4-13.4 around the stupa (each at their own pace),
      radius-relax back onto the ring after scares, resync their circuit
      angle after a flee so they never snap-teleport. 60% of plaza peds are
      now pilgrims; the rest still meander. Tangent heading h = -a (checked
      the parametrisation, not guessed).
- [x] WORN KORA PATH (city.js): polished grey-cream stone ring inlay,
      fan-set slab courses, brick edging at both rims, soot near the inner
      edge. First pass was TOO pale and wide — read as a giant white pool
      deck merging with the plinth (judged, redone: narrower 10.4-13.4,
      base #a89a7e, brick rims).
- [x] WEAR MOTTling overlay: mostly-transparent low-frequency pale worn
      zones + dark corner grime over the whole square (polygonOffset,
      no depth write) — kills the 3.6m brick wallpaper repeat without any
      quadrant seams. Night re-judged: butter lamps + lamp-lit ring read
      right, dome glow warm not radioactive.
- Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350, no errors.
- Carried forward: stupa dome egg-read from plaza distance; road marking
  angles + mustard macro-overlay patch; mountains as pale paper curtains.

## Session 14c — the mountain curtain fixed at the root
fb7/s14 verdict: noon ridges still read as pale paper curtains. Root cause
found in RIDGE_FRAG — TWO 1D-along-azimuth terms painted vertical bands:
- [x] SNOWLINE DITHER was azimuth-only, so the threshold waved around the
      ring and painted vertical white stripes. Now: amplitude halved (0.22
      -> 0.10) + a second octave slides with elevation (patches, not bars)
      + the line sits lower on shaded flanks (snow pools on north faces);
      transition widened 0.10 -> 0.16.
- [x] FLANK SHADING was azimuth-only — every height on a flank shared one
      brightness, perfect vertical bands foot-to-crest. Crossed with
      elevation via spur/gully noise (ridged(t*3+elev*1.1) * ridged(t*2.2-
      elev*0.7)), face *= 0.84 + spur*0.5; dayClear range widened to
      0.38..1.42. Silhouettes: warp 0.06 -> 0.09, first octave 5 -> 6 (six
      massifs, not five curtain panels). Verified fb7 before/after (sharp
      triangle sawtooth + white bars -> irregular crests + 2D spur shading);
      dawn/dusk/night re-judged, no regression.
- PERF RECONCILIATION: perfphone now reports ~7.8k calls / 12.7M tris on
  Pixel-5 emulation vs the old 1.5k/2.4M band — but the ORIGINAL baseline
  commit 6f135fa measures 8.7k/12.6M with the same tool/build. No session
  regression (HEAD is ~900 calls better than baseline); the old band was
  measured under different emulation/browser conditions. Treat 8.7k/12.6M
  as the honest baseline going forward.
- Note: the fs:5->6 + warp change re-seeds all four rings' silhouettes
  (different mountains than pre-fb7 — intentional).
- Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350, no errors.

## Session 14d — street-level junction fixes + the mustard rectangle solved
- [x] CENTERLINES NOW BREAK AT INTERSECTIONS: the dash runs painted a V dash
      and an H dash on top of each other inside every crossing square —
      read as randomly rotated markings scattered across junctions. Dashes
      now skip |along - road| < ROAD_HALF + 2.2.
- [x] ROAD Z-FIGHT SEAMS: V and H road planes shared y across the whole
      intersection square — faint swimming polygon outlines. H planes now
      sit 4mm above V.
- [x] MUSTARD RECTANGLE (3 wrong theories before the win): not the macro
      overlay, not the detail texture (their clipped-canvas blobs were real
      bugs and are now drawn at 9 wrapped offsets each — macro switched
      from MultiplyBlending to normal RGBA alpha), but the SUN SHADOW
      FRUSTUM EDGE: ground outside the ±62m shadow box gets no shadow
      evaluation and pops to raw sun brightness along a perfectly straight
      line. Proven by widening the shadow camera in-page (fb10d: edge
      vanishes). Fix: frustum ±62 -> ±90 (texels ~9cm at 2048, still crisp;
      perf unchanged: 7868 calls vs 7790 baseline).
- Diagnostics kept: tools/fb10c_ray.mjs (settled-camera raycast — note the
  chase cam needs ~8s to catch up after a teleport in headless), fb10b
  material scan.
- Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350, no errors.
- Carried forward: stupa dome egg-read from plaza distance; banner text
  crops mid-word ("GAIRI ID JATRA" cut at the right pole).

## Session 15 (Dec 2026) — the two carried-forward defects closed
Fresh evidence first (tools/s15evidence.mjs): chase-cam poses missed the
race gate entirely (the ~8s settle trap again), so verification switched to
the frozen-frame custom camera (tools/s15verify.mjs) for exact framing.
- [x] RACE BANNER TEXT CROPPED (measured, not guessed): 'KTM MAYHEM • GAIRI
      ID JATRA' at bold 30px is ~560px wide on a fixed 512px canvas — the
      fillText ran off both ends. The canvas is now sized to the MEASURED
      text + 72px of pole margin, so a crop is impossible for any string.
      (Setting canvas.width resets the 2d state — set the font, measure,
      resize, then re-set the font.) Verified head-on and from behind: full
      string readable, back cloth still unmirrored, sag intact.
- [x] STUPA DOME EGG-READ: the perfect hemisphere (r 4.3) read as a smooth
      igloo/mushroom from plaza distance. Rebuilt as a LatheGeometry with
      an authentic squat stupa profile: lotus-base flare (kicks out to 4.66,
      tucks back), a bulbous ogee belly (cos^0.8 stays fuller than a
      hemisphere low), a shoulder leaning in under the stone cornice, and a
      stone string-course ring at y 4.1 tracking the belly surface — the
      strongest anti-egg cue at distance. Verified from south (plaza
      distance) and west (close): reads as moulded masonry, not a shell.
- Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350, no errors;
  perf phone 8665 calls / 12.67M tris — at the honest 14c baseline.
- Carried forward: mountains read as pale-white sawtooth curtains against
  the sky in some day headings (s15_banner back shot, west poses); distant
  signboards mip to flat coloured slabs past ~40m; dome surface could take
  stronger weathering contrast up close.

## Session 15b — the noon ring's charcoal-cutout verdict + a harness trap
Eight-heading frozen-frame sweep (tools/s15m.mjs, pose (23,9,44), noon +
pre-dawn). Two findings:
- [x] NOON RIDGE READ AS A TORN CHARCOAL CUTOUT (every heading, worse than
      the old pale-curtain verdict): static slate albedo (uRock*0.58 foot
      band ≈ #2b302c) x flank shading to 0.44 x gully/patch/strata
      multipliers, with the dayClear haze thin at 55%, stacked to DARKER
      than the noon sky. Fix: screen-space lift in RIDGE_FRAG, gated to
      dayClear (dawn/dusk alpenglow and night untouched), concentrated in
      shaded faces — lift = dayClear*(0.16 + 0.34*(1-face)). Noon A/B via
      the sweep: charcoal -> hazy blue-grey massifs in all 8 headings;
      snow sparkle survives; dawn silhouettes unchanged.
- HARNESS TRAP: the first sweep ran from (23,9,23) — INSIDE the plaza
  stupa's gold spire — and a full-width mustard band across every frame
  raycasted to #d4a017 at 0.5m (the spire cones around the camera). The
  elevated-pose rule: raycast a band artifact BEFORE theorising; check the
  pose against landmark bounding cylinders (stupa obstacle hw 7*1.3).
- Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350, no errors;
  perf phone 8724 calls / 12.65M (first read of 9669 was scene-state noise
  — two more runs landed 8.7k/9.3k, baseline band).
- Carried forward: near-left massif surface reads slightly as crumpled
  grey felt under haze (minor); distant signboards mip to flat slabs past
  ~40m; dome weathering contrast up close.

## Session 16 (Dec 2026) — dusk rebuilt (it read as night) + dome weathering
Fresh evidence batch (tools/s16evidence.mjs, frozen-frame camera). Two real
defects found and fixed, each verified in Playwright shots:
- [x] DUSK READ AS NIGHT (s16dusk_0.72: stars out, near-black sky, no colour,
      43 game-minutes before sunset). THREE stacked curve bugs:
      (1) the sky blend used `daylight` (=sunHeight*1.6+0.25) linearly — at
      sunHeight 0.18 the sky was already 45% night navy. Now a separate
      skyDaylight = smoothstep(sunHeight, -0.10, 0.16) holds the sky bright
      until the sun is nearly on the horizon (daynight.js).
      (2) the sunset warm band was multiplied by `daylight`, which collapses
      in exactly the low-sun window the band exists for — max ~0.17 opacity,
      invisible. Now keyed to skyDaylight (never orange at night).
      (3) the uniform SKY_SUNSET dome wash read as one flat MAUVE. Cut to a
      modest 0.3 lerp and added a DIRECTIONAL sunset burn in DOME_FRAG
      (uSunsetK): hot amber hugging the horizon around the sun azimuth,
      pale rose opposite — real dusk is a gradient around the horizon.
      Verified: 0.72 away-from-sun = blue evening; sun-side headings
      (tools/s16sunside.mjs) show the sun disc low with a warm horizon burn
      and rose-lit clouds. Dawn (0.30) and 0.68 re-shot, no regression.
- [x] RIDGE ALPENGLOW never engaged through the whole early-evening arc:
      glowK = 1-|y|*4.5 shut off at sunHeight 0.22, so 0.2-0.35-up suns got
      the uniform dark-curtain treatment. Widened to *2.0. Stars: linear
      nightFactor*0.9 gave 0.41 opacity in late golden hour — squared.
- [x] DOME WEATHERING (the "plastic pool toy" up close — worst street-level
      finding): the 512px plaster texture tiled at ~54px/m with weathering
      alphas 0.04-0.16 — from 7m the dome was one smooth cream gradient.
      makeDomeMaps(): 1024px, V-repeat 1 (directional weathering must not
      tile mid-dome; the old 1.5 V-repeat smeared the splash band mid-belly),
      ~110px/m. The strong cue: PLASTER WORN THROUGH TO BRICK — ragged
      noise-modulated patches with hard edges, crevice shadow stroke,
      mortar courses, plaster chips clinging inside. First A/B lesson: soft
      radial-gradient blob edges read as AIRBRUSHED BROWN BLOTS with lines
      drawn over them — redone with hard ragged outlines + chips.
      Plus clustered runoff streams (even full-height streaks read as
      parachute seams), hairline cracks, repaint blotches, and a grayscale
      detail canvas driving roughnessMap + bumpMap. Verified close (west),
      3/4 south and north: reads as moulded, weathered masonry now.
- VERDICTS, not bugs: the red/green "sticker" squares on the dome face are
  prayer flags on a garland string viewed face-on (raycast: 64x48 canvas
  quads, #b93a3a) with power wires crossing in front — inherent to the
  angle, left alone. Camera-engulf traps hit twice more (parked van at
  x=3, block-interior pose at z=-23): road centres on x/z multiples of 46
  only, as logged.
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story
  end-to-end 7/7, Rs 3350, no errors; perf phone 8778 calls / 12.32M tris
  (baseline band — two higher reads 9.5-9.7k were scene-state noise, the
  s15b pattern again).
- Carried forward: dusk ridge silhouette still smooth repeating folds
  (drapery) in some headings — shader shape, not lighting; brick patch
  interiors could take per-brick tone variation (mild); distant signboards
  mip to flat slabs past ~40m; near-left massif grey-felt note; real-device
  GPU profiling still pending.

## Session 16b — the ridge "drapery" closed (massif envelope + true 2D grain)
Two Shader changes, both judged over the full 8-heading noon+dawn sweep
(tools/s15m.mjs) plus the dusk probe:
- [x] MASSIF ENVELOPE: the silhouette profile had no large-scale height
      variation, so every fold in a visible window came out the same size —
      evenly-sized tents, drapery. A 3-lattice ridged noise now modulates
      whole ring sections 0.58..1.18: one dominant massif with lower
      foothill stretches (the strongest single "real range" cue).
- [x] GREY FELT -> CORRUGATED METAL -> TRUE 2D GRAIN: the near-massif flank
      carried wide satiny bands (1D azimuth face shading). The first patch
      attempt used ANOTHER 1D ridged term — vertical ribbing, corduroy metal
      (harsh A/B: worse than the felt). Root cause: every 1D-along-azimuth
      term paints vertical bands. Fixed with vnRing() — true 2D value noise,
      periodic in azimuth (integer lattice wraps mod fu, cylinder closes
      seamlessly), free in elevation; used for both the terrain patches and
      a 240-cell rock grain, the grain faded out on hazy (distant) rings
      where a cell drops under a pixel. Flank now reads as textured rock in
      all 16 sweep frames; dusk silhouette re-checked, improved (uneven
      crests, varying heights).
- NOTE: a `face` backtick inside the RIDGE_FRAG template literal silently
  ended the shader string and the build died with a stray-semicolon parse
  at that line — GLSL comments must stay backtick-free.
- Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350; perf phone
  8775 calls / 12.88M tris (baseline band).
- Carried forward: one tall dawn peak can curve like a shark fin (smooth
  warp at extreme height — mild); brick patch interiors uniform tone (mild);
  distant signboards mip past ~40m; real-device GPU profiling pending.

## Session 17 (Dec 2026) — the noon "stage curtain" + shark fin closed at the term level
Carried-forward items from 16b taken in order. Fresh 8-heading sweep (tools/s15m.mjs) gave a
HARSHER verdict than the notes: heading 1 rendered the high ring as a THEATRE CURTAIN (tall
dark vertical drapery, scalloped hem) and heading 2 as a giant dark shark-fin sail — worse
than "mild". Three blind shader tweaks produced PIXEL-IDENTICAL renders (tools/s17diff.mjs,
pngjs region diff: mean RGB dist 0.30 = noise). Lesson locked in: eyeballing near-identical
evidence shots is unreliable — diff them, and when several shader versions render identically
while uniform writes (uGlowK) and full fragment swaps DO respond, stop tweaking and VISUALIZE
THE TERMS. tools/s17terms.mjs renders any RIDGE_FRAG term as grayscale by patching the
fragment shader live (needsUpdate = true).

Root cause chain, each proven by a term render:
- [x] FACE PLEATS: the linear slope-response `face` term SATURATED at both clamps in wide
      alternating vertical bars (lit flank / shadow flank, constant foot-to-crest) — draped
      satin, the curtain. Fixed: soft-clamp response (s/(1+|s|)), same 0.44..1.34 range as
      gradients, plus SYNTHETIC 2D RELIEF — finite-difference a spur/gully height noise in
      the ELEVATION direction and shade by that gradient, so relief catches light as 2D
      terrain. reliefFade distance-kills the fine grain (the first version read as woven
      fish-scale fabric at 380m — texture granularity must scale with ring distance).
- [x] NO SNOW ANYWHERE: the snowK viz showed caps only on the highest crests — the massif's
      typical crest sits at hNorm ~0.5, under the 0.45 snowline, so the "ice giant" ring was
      bare dark slate. Snowlines dropped (massif 0.45->0.20, high 0.62->0.42, mid 0.88->0.72)
      and the shaded-snow crush 0.72->0.45 with a face floor — snowfields read pale in shade.
- [x] CHARCOAL VALUE: noon haze cut now DIRECTIONAL (sun-side keeps crisp contrast,
      shade-side melts into the sky); lift broken up with 2D noise (the 1D (1-face) lift
      painted pale columns) and strengthened; fine 1D structure (gullies/strata/striation)
      fades on hazy rings (structFade).
- [x] FIN: massif envelope gained a 7-lattice octave; tall crests take extra silhouette jag
      (threshold 0.42). The fin is now a pale snowy giant with a jagged crest; its outline is
      still smoother than ideal (mild, carried).
- [x] Dome brick patches: per-brick fills under the mortar courses (was 5 broad washes) —
      interiors read as real exposed brickwork (s17dome_close_w).
- [x] Sign textures: dark outline stroke + anisotropy 8; A/B (s17signab_*) honest verdict —
      modest delta, some past-40m flattening is physical (~65px for a 3m board at 60m).
Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350; phone perf 9331 calls / 12.96M
tris (baseline band). Dusk probe (s16sun_5/7): silhouettes hold, no drapery, alpenglow intact.
- HARNESS NOTES: (1) tools/s17diff.mjs = pngjs region pixel-diff (installed --no-save).
      (2) The s15m sweep's "noon" tag is WRONG — the default page time is 0.32 (early
      morning, sunAz ~1.15 rad): heading 1 NE is SUN-SIDE there, which is why uniform-cut
      haze "did nothing" at that heading. (3) uniform writes DO reach the GPU (u2 wash test,
      tools/s17u.mjs); a render that ignores a uniform means the program is stale, not the
      value.
- Carried forward: ring-0 face still carries soft vertical fold banding under the snow
      (much reduced — inherent to the 1D profile, next lever would be a real 2D heightfield
      mesh); the fin outline remains smooth-ish; real-device GPU profiling still pending.

## Session 18 (Dec 2026) — shadows existed but lost; the respray pipeline was a no-op; roads got surface maps; ridge warp
Fresh-eyes street sweep (tools/s18street.mjs: plaza/canyon/shopfront x day/dusk/night, 18 shots) found the
carried-forward list was NOT the real defect list. Three root causes, each proven by probe:

- [x] SHADOWS RENDERED BUT READ AS HAZE: sun intensity 1.87 vs hemi 3.57 at t=0.32 — ambient was 2x the
      sun, so a shadow darkened only ~33%, then ACES compressed it further. The s12 "canyon floor navy"
      fix had over-boosted hemi. Rebalance (s18lum.mjs pre/post survey): sun gain 1.85->2.55, hemi gain
      3.3->2.5, normalBias 0.6->0.2 (0.6 pushed shadow samples 60cm off surfaces — detached, blurred;
      found via a rigged first probe that tweaked AFTER the render, all diffs 0.00; lesson: uniform-only
      tweaks, render after the change). Shadow A/B contribution mean 5.28->8.81; road floors held
      (midday 144 vs 138, morning 117 vs 120); evening floors -18% (checked dusk shots, acceptable).
      Pole/stupa/building shadows now visibly lie across the plaza and streets.
- [x] THE KENNEY RESPRAY PIPELINE WAS A VISUAL NO-OP SINCE DAY ONE (the biggest find): cellColor and
      _paintedCarTex sampled atlas bands with an inverted (15-cy) convention under flipY=false, and
      paint was picked by tri-COUNT — but flat glass panes map to degenerate UV LINES (sedan pane:
      u locked at 0.469, s18pantri.mjs), so the pane cells won "paint" and the real body swatch was
      never resprayed. Every car has been driving around in its original Kenney catalogue color — the
      saturated toy greens/yellows of the original complaint. Fix: cy = canvas band (flipY=false means
      v=0 is canvas top), paint = UV-area dominant column, glass = pale neutral-cool cells
      (sat<=0.4, lum>0.45, hue neutral/cool). Windshields + rear windows now render smoked glass;
      bodies take the dusty palette. Verified in carview lineup (s18carC) and street shots.
      - HARNESS LESSONS: (1) carview spawned its page under /tools/, where relative 'assets/...' GLTF
        paths 404 — page must live at repo root; also Assets.init not Assets.load; unique port (a
        zombie preview server from a crashed run held 4173 and served stale layout — pkill vite).
      - Carried: thin white trim bands hug the glass (pale swatch rows between); one bumper has
        RGB-noise quads (degenerate UVs sampling across swatches); driver heads still poke through
        roofs in the carview top view (addDriver clamp).
- [x] ROAD SURFACE — bump+roughness canvas (aggregate relief, polished/recessed wheel-track lanes,
      one rotated clone for H roads so tracks stay aligned), utility-cut repair patches with tar seal
      beads (first draw: TWO patches, one dead-centre on the dash — read as a rail trench every 12m;
      now one per tile, off-centre, alpha 0.13-0.20), roughness 1.0 so the map drives it. Road now
      reads as worn asphalt under the sun instead of flat dirt.
- [x] RIDGE FIN CURTAIN, cheap lever first: the profile's single 0.06 warp left every freq-5 fin the
      same width. Two-octave warp (freq-2 at 0.17, integer lattice) stretches arcs into massifs and
      clusters spikes. 8-heading sweep + dusk probe: dominant spire + varied neighbours, no uniform
      sawtooth hem. Dusk street also shows the long building shadows from the rebalance.
- Gates: build passes; bughunt 40s clean x3; story 7/7, Rs 3350 x3; perf phone 8811-9442 calls /
  12.7-12.8M tris (baseline band; the bigger counts are scene-state noise per the s15b pattern).
- Carried forward (next session, in order): (1) REAL 2D HEIGHTFIELD MESH for ring 0/1 — the flank
      drapery is intrinsic to 1D-profile shading; real normals from displaced geometry is the only
      remaining cure (plan: annulus strip, heightfield h(az, r) periodic in az, CPU-baked normals,
      reuse the snow/haze/flank terms driven by the real normal; keep far rings on the analytic
      cylinder). (2) white trim bands beside vehicle glass; noise-quad bumper plates; driver heads
      through roofs. (3) real-device GPU profiling still pending.

## Session 19 (Dec 2026) — the unjudged heightfield judged + recalibrated; carried vehicle defects closed
The repo landed with the s19 heightfield (src/ridgefield.js) committed but never A/B'd —
code existing is not done. Ran the staged probe (tools/s19field.mjs ab) as the first act.

- [x] HEIGHTFIELD JUDGED: the first bake FAILED the street A/B badly — the range began
      rising 100 m from the city edge at 30-60 deg elevation and read as a grey cloud-wall
      over every heading (old analytic curtains looked better from the street). Root cause
      was GEOMETRY scale, not shading: measured percentiles per radius band, then rebuilt
      the radial profile into the real valley read — flat paddy plain (h≈1 m, clears the
      dirt plane, no z-fight) to r=415, low crisp rim ramping through 430-640, giants full
      amplitude past 660, ring 250->1150 m at 120 radial rows. Snowline 148->208 m (the
      first bake's line put snow on HALF the giant bodies — white glacier bank), slate
      rock darkened, valley haze hugs the base (1.32->0.72 over 260 m) so the range RISES
      out of the plain, crest crag moved into the mid octaves (flat weights from fu=6 —
      the old 0.58-falloff gave one smooth cumulus lobe per 900 m of circumference).
      VERDICT: new field beats the analytic in all three A/B headings; full 8-heading
      day+dusk sweep holds (jagged snowy crests, grey rock, depth haze, correct 10-20 deg
      band height; hidden looking south). Analytic rings stay built-but-hidden for A/B.
- [x] GLASS TRIM BANDS (carried from s18): windshield panes are degenerate UV lines whose
      pixels graze white swatch cells (suv cell 1,12 rgb 249,253,255 had ONE tri — the old
      n>=2 gate skipped exactly the cell the band lived in). Glass is now classified over
      the WHOLE 16x16 atlas by colour; paint gathers by hue match down the entire paint
      column (Kenney splits one colour across 8 rows — the +-2-row window left catalogue-
      colour patchwork hoods). White bands gone, patchwork gone (carview s19carB+).
- [x] DRIVER HEADS THROUGH ROOFS (carried from s18): two compounding bugs — the driver
      bbox was measured before the scale multiply AND multiplied again (headY ~0.18 low),
      and the clamp floor Math.max(0.02, ...) refused to sink the driver below the seat
      factor. Now: precise setFromObject (posed bbox), raycast DOWN at the head's own XZ
      for the true roof line (the old global-bbox clamp was defeated by the sedan-sports
      rear wing), negative y allowed as a deeper seat. Lineup top view: clean roofs.
- [x] BUMPER RGB CONFETTI (carried from s18) — the longest chase of the session. Four UV
      sanitizer attempts had zero pixel effect before the evidence won: pixel raycast +
      magnified crop showed the "noise quads" are (a) u-locked degenerate lines 6 texels
      wide crossing a swatch column boundary, and (b) in the 6-car lineup, the car BEHIND
      seen through the nose notch, carrying a full-atlas 0..1 UV face from an added
      primitive merged into a textured bucket. Fixes: template sanitizer pins any tri
      crossing a column boundary (measured confetti faces were du 0.02-0.03, below every
      span gate — the predicate is boundary-crossing, not span size; row-crossing stays
      legal, that's Kenney's gradient bands), merge-time guard pins any >0.3-atlas face
      to its centroid texel, and the light slabs now sit fully outside the body (they
      straddled the bbox plane AT the protruding lamp faces). Lineup + street crops clean.
- HARNESS LESSONS: crashed probes leak their vite server and poison the port (pkill vite
  first, fresh port per tool); stubbing Math.random around buildCarModel desyncs (addDriver
  draws too) — monkeypatch Assets.cloneCar to record names instead; a raycast probe must
  run inside the SAME camera pose as the screenshot it explains.
- Gates: build passes; bughunt 40s clean (no errors, no NaNs, 81 vehicles); story 7/7,
  Rs 3350; perf desktop 3629 calls / 5.62M tris (s18 band +0.36M = the taller field
  mesh), phone census 1513 / 2.76M — far below the s18 band; iPhone-profile screenshot
  confirms FULL content (plaza, peds, stupa, mountains), so the drop is coarse-population
  scene state, not missing render. Carried forward: real-device GPU profiling (still no
  device here); lamp cubes pinned to a single texel read slightly flat up close (mild);
  ring-0 face crest banding now geometry-baked, worth one harsh look at glancing angles.

## Session 22 (Dec 2026) — the range was a wall; the plaza "ice-rink" was the inside of a stupa
Fresh-eyes sweep (tools/s20street.mjs, 27 shots: 8 poses x day/dusk/night + drive). The sweep's
first defect list had ONE phantom that cost the session's middle third, and four real fixes.

- [x] MOUNTAINS WERE A DARK SLATE WALL (the carried "ring-0 banding" item, root-caused at last):
      massif*acc peaks ~2.2 let rim-band hits reach 500 m at r 400-500 — 45 deg over the street,
      filling half the frame in every shot. Fix: HARD RADIAL HEIGHT CAP, soft via tanh — rim
      hills <=90 m (13 deg at 400 m), giants <=280 m (19 deg at 850 m). The range now reads as
      the real valley band: green foothill rim, hazy white giant tops. Snowline re-sited 288 ->
      214 m to the capped tops; dither amplitude 46 -> 16 m (old dither ran 35 m az columns x
      6 m vertical rows = the "paint splash" waterfall streaks).
- [x] HEIGHTFIELD ALIASING (two independent bugs, found with a shaded-relief map tool, tools/s22fieldmap):
      (1) det octave 2 fu=500 gives ~8.5 m azimuthal cells at the ~4.2 m az vertex spacing —
      per-column spike rows, dydz up to 26 (89 deg slopes), the "woven tarp" micro-texture.
      fu 500 -> 250, det cells now 10-25 m az x 25-33 m radial. (2) The ridged transform's
      V-crease doubles effective frequency, so fvv=8's 30 m radial cells aliased too — fvv
      capped at 4, plus a 3-tap normal smoothing lap after the bake.
- [x] HAZE DIRECTION FLIPPED: the s17 term THINNED haze looking toward the sun, so sun-side
      headings rendered as crisp dark walls (glance_ne) — backwards physics. Forward-scatter
      brightens: sun-side headings now melt toward the warm horizon tone, anti-sun keeps blue.
- [x] PLAZA "ICE-RINK" = THE STUPA DOME'S INTERIOR. The sweep pose spawned the camera at plaza
      centre (23,23) — INSIDE the eyes-stupa; the "featureless cream floor" was the dome's
      inner surface (whitewash), proven by raycast (first hit y=1.3 m at 4 m). Four texture
      pushes chased a phantom; poses moved to the plaza corner. The real plaza now reads
      proper brick (the value-gap pushes — dark brick/pale mortar, wrap-safe tile blotches,
      anisotropy 8 — kept; the s17-era tile had inverted values and unwrapped gradients that
      stamped rectangular seams on every tile boundary).
- [x] FLAG STRINGS READ AS ONE TAN PLANK end-on: emissive 0.22 -> 0.4 (hue survives backlight),
      7 -> 10 flags with random drop + tilt (band breaks into a garland silhouette).
- [x] SHOP SIGNBOARDS DIMMED TO BLACK VOIDS: painted Thamel boards rode the neon day floor
      (0.35x) — the LAKPA board crushed to near-black. They are paint, not neon: own dial
      (0.85 day + glow*0.55 night) via city.signMatsList; generic-block signs were already
      undimmed.
- [x] STARS SPECKLED THE MOUNTAIN SILHOUETTES at dusk/night: transparent points draw after
      opaque, and at dome r=420 they sat in FRONT of the ridge (700+). Stars moved to r=1350
      (behind the 1150 outer edge), camera far 900 -> 1500 for the headroom.
- [x] VEHICLES READ AS UNWRAPPED TOYS up close: the respray filled each panel with one flat
      colour — added two-octave grime mottle (dust film/rain streaks) to painted cells,
      seeded per colour.
- HARNESS LESSON: a probe pose that spawns INSIDE geometry (a monument) invalidates every
  screenshot it takes — judge WHAT a pixel belongs to (raycast the pixel) before tuning any
  material. Four texture iterations were spent on the dome's inner wall.
- Gates: build passes; bughunt 40s clean x2 (no errors, no NaNs, 79 vehicles); story 7/7,
  Rs 3350; perf phone 1684 calls / 2.84M tris (s19: 1513/2.76M — the ridge mesh grew
  244k -> 368k tris for the finer grid, in band). Dusk/night sweep re-judged: silhouette
  clean, no star speckle, plaza brick reads.
- Carried forward: real-device GPU profiling (still no device); tempo/scooter lamp cubes
  read slightly flat up close (mild); LAKPA navy-on-blue board contrast is inherently low
  (palette choice, legible); road repair patch is better since s18 but the hard rectangle
  edge still reads slightly taped.

## Session 23 (Dec 2026) — road speckle class, the buried tempo glass, marker dial correction, HUD off the title screen
Fresh-eyes batch (tools/s23evidence.mjs) over never/recently-judged scenes: on-foot
player, cow close, tempo close, marker at 30m, wires-up canyon, start UI, monsoon
day+night. Six real defects found and fixed, each verified in Playwright shots
(tools/s23verify.mjs):
- [x] ROAD ALBEDO SPECKLE + MILKY GLINTS (worst offender, 3 shots): the asphalt
      colour map's bright wide-alpha aggregate speckle (g up to 154 @ alpha 0.40)
      clustered into salt-white blotches under the sun, and the roughnessMap's
      0.60 base let MeshStandard sun specular paint milky patches; the polished
      wheel tracks sat at 0.20-0.27 roughness = wet mirror streaks. Speckle capped
      a few points over base; surface map rides ~0.25 brighter (roughness floor
      ~0.5 overall); track polish floored at ~0.42. Roads now read as dusty worn
      asphalt in all three lightings.
- [x] ZEBRA BARS READ AS PAPER CARDS: they reused makeDashTexture, whose mid-bar
      scuff-hole clusters became grime dots on every stripe, and instance colour
      swung to 0.66 (blown white + speckle). Dedicated makeZebraTexture: tyre
      scrub bites at BOTH bar ends, sparse mid wear, edge nibbles; wear variance
      narrowed to 0.66-0.76. Reads as worn paint head-on (s23v_road_close).
- [x] TEMPO DROVE WINDOWLESS AND BACKWARDS (found while re-judging the s10
      rebuild): both extruded shells were rotated +PI/2, mapping the profile's
      sloped nose to -Z — the OPPOSITE end from the single front wheel at +Z.
      The van drove tall-flat-end-first with the spare hung on the SLOPED nose,
      and the windshield (z 0.98) + side windows (x ±0.48 vs a 0.635 half-width
      hull) sat fully buried inside the hull — no glass visible from outside,
      ever. Flip to -PI/2 (centring offsets sign-flip too), glass moved proud
      (sides ±0.645, windshield rising off the nose slope), spare hung clear of
      the flat rear face. Drives nose-first; spare/plate/taillights on the tail.
- [x] NOON MARKER INVISIBLE -> RING NEON (the s13 dial corrected both ways):
      probe showed beam #806322 @ 0.32 additive ≈ nothing at 30m (wayfinding
      dead), and my floor-raise exposed the OPPOSITE: the 1.5m toon ring tonemap-
      CLIPPED to neon-gold under the 2.55 sun even at the 0.34 dial (a saturated
      albedo lit at 2.5x saturates). Final: beams 0.45+night*0.55, icons
      0.5+night*1.0, rings 0.16+night*0.84 (missions, story, races cp). Noon:
      clearly visible, not glowy; night unchanged (s23v_marker_noon/night).
- [x] GUIDE ARROW'S CONSTANT 0.4 EMISSIVE — a leftover from the s13 daylight-glow
      sweep (it dialled markers but not the arrow): at noon it read as an amber
      blob hovering over the player/scooter. Now 0.08+night*1.1.
- [x] START SCREEN SHOWED THE LIVE HUD: mission countdown ticking, minimap,
      wanted stars, race toast and cash all visible behind the PLAY menu.
      #hud.prestart visibility:hidden until the start click.
- VERDICTS, not bugs: the cow-crosswalk close shot engulfed the camera (the s4
  trap again); police "did not spawn" in the evidence run was a bad probe API —
  police.stars is a getter over wanted (crimes call raise()), assignment no-ops.
- PERF: phone census 9.1-9.7k calls / 14.6-15.1M tris — above the logged 8.7k /
  12.6M band, but a stash A/B measured HEAD at 9574 / 15.06M with the same
  tool+build: NO regression, the whole band shifted with emulation/browser
  conditions (second time this trap fires — always re-measure HEAD same-session).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 74 vehicles); story
  campaign end-to-end 7/7 chapters, Rs 3350, no errors.
- Carried forward: tempo plate slightly proud of the rear bumper bottom (mild);
  road repair patch edge still reads slightly taped (mild); lamp cubes flat up
  close (mild); real-device GPU profiling pending.

## Session 24 (Dec 2026) — dawn de-nighted, the meringue horizon, the chai crate
The repo landed with tools/s24evidence.mjs written but never run (no shots, no log
entry) — ran it as the first act. Six scenes: story-giver spot, wreck aftermath, race
gate, sunrise, police cruiser night, roadblock (that probe returned null — see
harness notes). Three real defects found, fixed, each verified in Playwright shots:
- [x] DAWN READ AS NIGHT (the whole class): the s16 fix brightened the SKY via
      skyDaylight, but every NATURAL-light consumer still ran off raw _night —
      at time 0.27 (sun 7 deg up) the world sat at 55% night navy UNDER a
      95%-day sky: hemi tint 50% indigo (streets navy), fog night lerp, ridge
      nightK 0.51 (dark flat cutouts), stars 0.27 opacity, dome horizon muddy.
      Diagnosed with a one-hot uniform bisect (tools/s24bisect.mjs: patch
      dawn's REAL dome uniforms onto a noon page one at a time, readPixels) —
      no single villain, the palette as a whole is crushed. Fix: new
      dayNight.effNight = 1 - skyDaylight, consumed by hemi.color/groundColor,
      fog FOG_NIGHT lerp, sky.js horizon indigo lerp, star opacity, ridgeK,
      field uNightK/uDayK, dome nightFactor uniform. Artificial night systems
      (lamps, neon, windows, headlights) keep _night. Dawn now reads as a pale
      hazy early morning with a blue-grey ridged range (s24v_dawn_*); night
      street re-shot unchanged; dusk (0.72) reads pale-gold late afternoon, no
      navy regression.
- [x] THE WHITE MERINGUE HORIZON (giver_close/wreck_after in the evidence
      batch): the dome cloud layer paints bright white right down to the
      horizon, and at monsoon coverage (uCloudAmt up to 1.5, random per page
      load) the grazing-angle band sits exactly on the ridge silhouette and
      read as a snow massif / whipped-cream wall. Isolation test
      (tools/s24isol.mjs: clouds OFF vs snow uniforms pushed) + a same-uniform
      noon/dawn pixel A/B proved the ridge itself was innocent. Fix in
      DOME_FRAG: near-horizon clouds mix ~88% into the horizon tone
      (exp falloff from vDir.y 0.02) and coverage thins 0.55x right at the
      rim. Verified at uCloudAmt 1.5: distinct lumps higher up, haze band at
      the rim, no massif read (s24r_ridge).
- [x] THE CHAI PASAL WAS A GIANT BLANK CRATE at the story-giver spot (worst
      street-level finding): blank pale plank back + blank open side filled
      the frame from the giver pose. First dressing pass was a no-op — LESSON
      in face math: the back slab spans z -1.22..-1.14 so the EXTERIOR face is
      -1.22; patches/door/window placed at -1.11..-1.05 were buried on the
      INTERIOR side, and the stall has only ONE side wall (+X is OPEN) so
      +X dressings floated in mid-air (tools/s24c_side proved the mural hung
      on nothing). Second pass: door + dark window + proud patches on the true
      exterior faces, a patch on the interior back wall (seen through the open
      front), and a roll-down canvas half-wall on the open +X side carrying a
      faded painted GHAR GHAR MASALA ACHAR mural. Verified from back, side-SW,
      wide (s24c*, s24c4_*): reads as a real shack now.
- VERDICTS, not bugs: cruiser light bar looked flat in the night shot — the
  5Hz flap + emissive 1.6/0.1 code is fine (s20 verified); the frozen direct
  render bypasses bloom and freezes the flap phase, harness-limited. Big
  orange taillight pads at night (mild, carried). Roadblock: probe bug —
  g.player.vehicle was null (wrong API) and _spawnRoadblock returns undefined,
  so `roadblock && {...}` printed null; still not visually judged, carried.
- HARNESS NOTES: (1) CITY LAYOUT RANDOMIZES PER PAGE LOAD — the plaza,
  stalls, parked cars and ridge VIEW differ between loads; poses must be
  derived from live state (chaiStop.pos) not hardcoded coordinates, and
  A/B comparisons need the same load. (2) The chai/kora area is ringed by
  stalls + kerbside parking: on-foot side shots engulf the camera constantly;
  the engulfed-camera lesson now fires ~50% of attempts there.
  (3) readPixels (gl.readPixels with flipped y) works for sky pixel probes
  without pngjs.
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story campaign
  end-to-end 7/7 chapters, Rs 3350, no errors; phone perf census 9032 calls /
  14.96M tris (s23 re-measured HEAD baseline 9574/15.06M same tool — in band).
- Carried forward: roadblock visual judgment (probe API fixed next session);
  cruiser taillight pads oversized at night (mild); lamp cubes flat up close
  (mild); real-device GPU profiling still pending.

## Session 24 addendum — the nakabandi roadblock finally judged (and fixed)
The carried probe-API bug solved (state.vehicle after __giveCar; spawn on a quiet
outskirt road with nearby AI pushed out of the way; camera offset axis must match
the roadblock's vertical flag). First honest visual judgment: the chevron boards +
flags were fine, but (1) the spike strip was a 10cm x 1.1m black beam with 22cm
cones — a sawtooth girder lying on the zebra crossing, and (2) NOTHING said
police: no constable, no cruiser, no legend — it read as road works.
- [x] Strip slimmed to 5cm x 0.8m with 15cm spikes (16): reads as a spike strip.
- [x] TWO CONSTABLES: Assets.cloneCharNamed('Male_Casual') clones playing Idle
      (rigs updated from police.update), ALL non-skin cloth forced to one navy
      (0x24395e) — the first attempt lerped random cloneChar cloth 60% toward
      navy and rolled a woman in a purple dress: judged a bystander, redone.
      Forced navy also lands on dark hair, which reads as a cap. Bonus.
      HARNESS: the rig needs mixer ticks (police.update) BEFORE freezing rAF,
      or the constable T-poses.
- [x] Boards carry a stencilled TRAFFIC POLICE legend (chevron band + white-on-
      navy text; barrierTexture replaced by barrierBoardTexture). Verified
      approach + close (s24rb3_*): reads as a manned checkpoint now.
- Gates: build passes; bughunt 40s clean; story 7/7, Rs 3350; no perf census
  re-run (2 rare rigged chars behind a 4-star gate — negligible).

## Session 25 (Dec 2026) — roofscape variety, the unfindable daylight marker
Fresh evidence batch (s25*) over scenes never or rarely judged: the hero ON FOOT
(never judged up close), animals, AI traffic in motion, a daytime police chase,
a live mission in progress, the wire canopy from below, and full-city aerials.
- VERDICT, no bug: the rigged hero, cows, street canyons and the cruiser all
  hold up (the "floating light bar" in the chase shot was a SECOND cruiser's
  bar directly behind — live census showed every bar mounted right; carried
  taillight-pad item re-judged proportionate at honest distance).
- HARNESS: lane-follow AI vehicles do not populate .vel — probe .speed
  (vehicles.js AI path); vel stays 0 so any speed filter on vel selects
  nothing. Marker probes must set goal positions derived from live state;
  road-line coords are multiples of 46 (roads = -184..184 step 46).
- [x] ROOFSCAPE (worst city-wide toy-tell left): every roof in the city was
      the flat painted body top — aerials read as a uniform pale-cream
      waffle iron. Both builders now drop a roof slab per building: 58%
      corrugated tin (5-colour palette: rust, oxide red, blue-grey, faded
      green, zinc — canvas ridges + bolt-rust halos + lap seams + paint
      patches), 30% worn concrete, 12% mud-tan terrace. Thamel AC units
      re-seated on the slab. Aerials + hillside reads now show the real
      KTM tin sea (s25_aerial_* before/after is night and day).
      LESSON: the Thamel buckets (normalizeGeo adds a vertex-color attr)
      and the generic-block buckets (raw boxes, no color attr) must NEVER
      share a material — mergeGeometries dropped the whole mixed bucket
      (console.error + vanish). roofMatFor() now caches per scope.
- [x] DAYLIGHT MISSION MARKERS WERE UNFINDABLE (the s13 day-dim overdid
      it): ring x0.16 = swamp-green puddle, icon emissive 0.5 = dark,
      additive beam = pale goo; past 30m a goal simply did not exist
      (verified in the evidence batch). Fix in story.js + missions.js
      (races gates already judged fine): painted Lambert ground disc
      (shared white target pattern, tinted per colour, dust-scuffed) that
      picks up real sun/shade and reads from the air; ring day dial
      0.16 -> 0.78; icon emissive 0.12+night*1.4, size 0.32 -> 0.42;
      beam faint by day (0.13), proper pillar at night. ALSO: goals land
      on the footpath half the time and the disc was at y=0.06 — BURIED
      under the 0.22 footpath slab; now y=0.24, above both surfaces.
      Verified: eye level, 60m down the street, glancing, night (s25_marker_*).
- Carried forward: grey slab box w/ saturated red slab top seen once at a
  corner in s25_mission_marker_far — not a kit miss (census clean), not in
  any aerial or grey-material sweep; unreproduced, likely a market-stall
  canopy at glancing angle. Repro needs a pinned seed.
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story
  end-to-end 7/7, Rs 3350; perf phone 1597 calls / 2.96M tris vs baseline
  HEAD re-measured same session 1789 / 3.02M — no regression.

## Session 26 (Dec 2026) — the UI layer, judged for the first time
Fresh-eyes batch (s26*) over the one surface never harshly judged in 25
sessions: the DOM UI. Title, full HUD day/night, mission normal/urgent, story
dialog + objective panel, wanted/busted toasts, speedo, pause, minimap.
- VERDICT, no bug: title screen, story DIALOG bar (bottom), speedo, minimap
  content and the night HUD read fine; wanted stars light red correctly;
  urgent mission timer flips to blinking red as designed.
- [x] BUSTED + WANTED TOASTS WERE UNJUDGEABLE, THEN PROVEN FINE — and the
      story objective panel was the real bug. HARNESS LESSON first: toasts
      expire in <=2.2s but each screenshot takes ~39s to composite on this
      runner (software GL), so transient UI can NEVER be pixel-captured
      directly; the s26 batch's "missing" toasts were capture lag, not a
      game bug. Verified instead by (a) DOM geometry probes and (b) a toast
      pinned shown for photography.
- [x] STORY PANEL COLLIDED WITH THE STATS AND THE WEATHER PILL: #story had no
      position rule of its own, so as the first in-flow child of #hud it
      landed on top of #stats (cash/score fully hidden) and at 52vw wide it
      reached the centred weather pill (the "dark blob" in s26 shots was its
      sliver). FIX: #stats/#story/#mission now live in one #leftCol flex
      column (gap 8px, max-width 44vw) — they can never overlap again, on
      any combination of panels or any text length. Toast moved 26%->32%
      top to clear the taller column.
- [x] MOBILE HAD ITS OWN LATENT COLLISIONS (found by the same probes at
      390x844): the centred weather/stars/race column hit the wider left
      column. That stack now moves to a right-aligned column under the
      minimap on <=640px, pause button below it. ALSO: the mobile
      #btnPause override had been silently DEAD — the button's inline
      top:150px beat the media query; positioning moved into CSS so
      overrides work.
- [x] PAUSE-SETTINGS TOGGLES WERE RAW WHITE USER-AGENT BUTTONS (worst
      visual nit): they sit in .pauseBox, not .menuPanel/.menuBtns, so the
      .ghost styling never reached them. Now styled as navy glass pills
      with bold white text; volume slider gets accent-color orange.
- PAUSE ITSELF verified working end-to-end (overlay flex on open, none on
  resume). HARNESS LESSON: btnPause listens on pointerdown — .click() in
  tools silently does nothing (the old s26 pause shots were of an unpaused
  game); dispatch a real PointerEvent.
- Gates: build passes; DOM overlap probes clean on desktop AND mobile
  (tools/s26verify.mjs, exits nonzero on any overlap); bughunt 40s clean
  (bad:[], no errors); story end-to-end 7/7, Rs 3350; pause verified via
  overlay computed style. Perf census not re-run: the change is DOM-only
  (one wrapper div, CSS) — zero draw calls added.
- Carried forward: grey slab box at a corner (unreproduced, s25); cruiser
  taillight pads mild at honest distance; lamp cubes flat up close (mild);
  real-device GPU profiling still pending.

## Session 27 (Dec 2026) — onboarding + touch layer, judged for the first time
Fresh-eyes batch (s27*) over the surfaces no earlier session harshly judged on
their own: the title CONTROLS/SETTINGS panels, the enter-a-car moment on foot
(desktop AND mobile), radio UI states, and the live touch-button cluster with
gas physically held (pointerdown on btnGas, not a synthetic click).
- VERDICT, no bug: title panels read fine (settings toggles carry the s26 pill
  styling); radio cycles + labels correctly; busted toast + fine fine.
- [x] THE CORE VERB HAD NO AFFORDANCE. Standing beside a jackable scooter —
      desktop and mobile shots — there was ZERO on-screen cue; E existed only
      on the title CONTROLS panel. A first-time player cannot discover the
      point of the game. Fix: contextual pill (index.html #enterHint + main.js
      updateEnterHint, change-keyed so the DOM is touched only on transitions)
      — desktop shows "E · Enter <Scooter/Hatchback/Microbus/Tempo>" bottom
      centre; on touch the pill is suppressed (it would sit under the thumb
      cluster) and the 🚪 button gains a .avail orange glow instead. Probed:
      pill visible + names the kind near a car, hides when far, hidden while
      driving; .avail toggles on mobile and clears when driving.
- [x] TOUCH CLUSTER WAS SHAPELESS CLUTTER: eight identical ghost circles, and
      the gas button's ⛽ glyph rendered as a red FUEL PUMP — it read as
      "refuel", not "go". Fixes: gas/brake are plain ▲/▼ glyphs (colour kept,
      text-shadow added for bright roads); #btnDrift hidden on foot
      (#touch.onFoot) — handbrake is not a walking verb; the cluster drops
      from 8 to 7 buttons where it used to be pure noise.
- [x] MOBILE RADIO HINT SAID "(R)" — there is no R key on a phone. Now
      "(tap)" on touch devices (IS_TOUCH const shared with the bind check).
      Also trimmed the desktop CONTROLS line that orphaned "pause" onto its
      own wrapped line.
- [x] GUIDE DART RESLIMMED (the fat-gold-cutout tell, again): the s10/s23
      sizing was still 0.19-radius shaft / 0.24 head at scale 0.9, hover 4.6 —
      on phone viewports it loomed mid-screen over the stupa's face. Now
      0.035/0.12 shaft, 0.16 head, scale 0.72, hover 3.4. Judged at honest
      chase-camera distance with goals at 90° and 45° off-axis (tools/
      s27dart4.mjs): reads as a quiet direction cue, no longer a cutout.
      KNOWN GEOMETRY, accepted: with the goal dead-ahead the dart foreshortens
      to a dot — that is exactly the case the painted ground disc + beam
      already cover, so the dart only needs to speak when the goal is
      off-axis. HARNESS LESSON: probes that read chase-camera distance right
      after a teleport measure a MID-LERP camera (rAF runs ~2fps on this
      runner; screenshots composite ~39s later and show the settled frame) —
      wait, or judge the screenshot, never the probe number alone.
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story end-to-end
  7/7 chapters, Rs 3350, no errors; s27verify DOM probes all-pass on desktop
  and the iPhone-13 profile. No perf census re-run: changes are one small DOM
  pill (display toggled), CSS classes, and a slightly smaller arrow mesh.
- Carried forward: grey slab box at a corner (unreproduced, s25); cruiser
  taillight pads mild at honest distance; lamp cubes flat up close (mild);
  real-device GPU profiling still pending.
- Post-gate addendum: a dialog-interplay probe (tools/s27dialog.mjs) caught the
  pill stacking INSIDE the story dialog bar — same bottom-centre strip. Root
  cause was mine: updateEnterHint computed `label` (null while the dialog is
  up) but wrote visibility from `near`, so the dialog check never reached the
  DOM. Fixed to key off `label`; probe proves pill hides during dialog and
  returns after. LESSON: when a guard variable and the write variable can
  drift apart, the probe must exercise the interaction, not each state alone.

## Session 28 (Dec 2026) — the sound layer, judged for the first time
Phase 4 "Feel (sound)" was marked DONE in the original plan but no session ever
probed it — 27 sessions of visual polish, zero audio verification. First live
probe (tools/s28audio.mjs) of the WebAudio graph found FOUR real defects:

- [x] ENGINE DRONED ON FOOT (probe: gain 0.03 at 55Hz while walking): setEngine
      keyed "moving" only, so on foot the scooter's idle loop played anyway.
      New signature setEngine(speed01, on, moving) — silent unless driving.
- [x] SIREN WAS TIMER-DRIVEN AND FROZE: the hi-lo alternation ran on
      setInterval(380ms) — measured here at 15 SECONDS per tick under main-
      thread starvation, and browsers throttle background-tab timers the same
      way, so the wail would freeze on one tone in real play. Rebuilt
      timer-free: a square LFO (1.1Hz, +-120Hz depth) modulates the tone on
      the AUDIO CLOCK; zero JS scheduling. Verified audible: forcing
      sirenGain 0.25 lifts master-bus rms 0.0038 -> 0.0398 and back
      (tools/s28s12.mjs).
- [x] SIREN WAS FULL-VOLUME CITY-WIDE: now police passes closest-cruiser
      distance + side-of-street each update; updateSirenMix(dist, pan)
      attenuates (gone by 320m) and pans on a StereoPannerNode.
- [x] EVERY FENDER-BENDER PLAYED A CAR-BOMB: crash() literally called
      explosion(). Now a 0.32s bandpassed metallic clack + 95Hz thump;
      explosion() itself takes a distance param (was 0.5 gain city-wide from
      vehicles.onDestroy / fireworks.onExplode).
- [x] Engine mix was near-inaudible (idle 0.03 x master 0.25 = 1.3% amplitude):
      idle 0.05, throttle 0.09 + speed*0.12.

HARNESS TRAPS (audio edition): (1) AudioParam.value reads in this headless
shell DO NOT reflect automation/LFO state on police-path-created nodes — a
forced-value write with an analyser on the master bus (rms probe) is the only
trustworthy liveness check; the whole "inert nodes" bisect (s28s2-s28s11) was
the getter lying, same class as the engulfed-camera traps. (2) setInterval
fires 40x slow here — never judge timer-scheduled behaviour by wall-clock
waits. (3) analyser nodes must sit on a destination path to process.
- audio now exposed on window.__game for probes.

Gates: build passes; bughunt 40s clean (bad:[], no errors, 75 vehicles);
story campaign end-to-end 7/7 chapters, Rs 3350, no errors; perf phone 7226
calls / 14.14M tris (in band vs HEAD re-measures 9032-9574 / ~15M — no
regression); s28_sanity.png render healthy. No visual delta (audio-only
change) — screenshot gate is the sanity render.
- Carried forward: audible/real-device verification impossible in this env
  (no audio output, no device) — the rms probe is the proxy; real-device GPU
  profiling still pending; cruiser taillight pads / lamp cubes (mild).

## Session 29 (Dec 2026) — the race rivals, judged for the first time: the
## race has been rival-less since creation
Phase 5 marked the race done years of sessions ago, but no one ever judged a
race MID-FLIGHT. Fresh evidence batch (tools/s29evidence.mjs): countdown grid,
rivals in motion, checkpoint, stunt jump airborne, night police close-pass.
Two real bugs found and fixed, each verified:

- [x] STEERVEHICLE STEERED AWAY FROM ITS TARGET (the big one). updatePlayer
      applies heading -= steer*rate (input: Left arrow -> steer -1 -> heading
      increases -> turns left; verified against forward = (sin h, cos h) and
      the chase-cam screen convention). steerVehicle computed
      steer = clamp(+diff * 2.2) with diff = desired - heading — the sign is
      INVERTED: a target requiring a left turn steered right. Result: rivals
      built speed away from the checkpoint, sharpTurn-braked, orbited, and
      wandered off-road into building lines (traced: CP1 60m north of a
      south-pointing start, stalled against the west block face, vel 0.2).
      Fix: steer = clamp(-diff * 2.2). Trace after: rival holds the x=0
      centreline at 20 m/s, corners (92,-92) cleanly, runs the whole circuit
      (tools/s29race2.mjs). Police do NOT use steerVehicle (own waypoint
      logic) — unaffected.
- [x] RIVAL SPAWN: parked PAST the gate (north side, z -35/-37) facing +Z —
      the opposite end from CP1 straight down the same road — and across the
      (0,-46) junction-mouth zebra bars. The green light launched a
      brake-and-U-turn through the crossing. Now gridded BEHIND the gate in
      two lanes (x -1.5/+1.5, z -26.5/-23.5) already facing the first leg
      (races.js _spawnRivals).
- VERDICTS, not bugs: mid-flight pack now reads correctly (two rivals
  bumper-close at speed over a junction apron, s29_race_pack/rival2);
  countdown grid reads as a start line under the banner (s29_race_grid);
  stunt jump AIRBORNE pose judged — solid timber ramp + floating scooter with
  rider and a real contact shadow (s29_jump_*); night police rear close-up
  re-confirms the carried taillight-pad item is CLOSE-RANGE-only (flat salmon
  squares at ~4m, proportionate at tailing distance).
- HARNESS LESSONS: (1) __game.focus is a GETTER FUNCTION — call it
  (g.focus().pos) or races.update receives undefined .x (NaN poisoning, no
  throw). (2) rAF advances so little between evaluate calls that waiting
  never moves rivals — step races.update(0.05) manually for deterministic
  mid-race states. (3) The enter pill showed "visible while driving" in jump
  shots: NO loop tick runs between __giveCar and the frozen render at ~2fps —
  probe with real waits (tools/s29pill.mjs) proves it hides. The HUD freezes
  at its last pre-freeze state, same trap class as the s26 toast lag.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 75 vehicles);
  story campaign end-to-end 7/7 chapters, Rs 3350, no errors; perf phone
  7900 calls / 14.59M tris (in band vs HEAD 9032-9574 / ~15M — no regression).
- Carried forward: cpMarker is never positioned when a race is forced past
  countdown (probe saw it at origin) — only affects forced-state probes, real
  countdown entry sets it; grey slab box at a corner (unreproduced, s25);
  cruiser taillight pads (mild, close-range only); lamp cubes (mild);
  real-device GPU profiling still pending.

## Session 30 (Dec 2026) — the carried vehicle-lamp defect, judged close-up
## and fixed for real; street lamps grew arms
Fresh evidence batch (tools/s30evidence.mjs) over scenes never judged as
themselves: the tempo parade mid-flight, animals at NIGHT, lamp posts,
taillight pads, plus a grey-slab hunt. The carried "taillight pads (mild)"
turned out to be the worst close-range toy tell left:
- [x] VEHICLE LAMPS WERE GIANT FLAT RED BOXES half hanging off the tail (s30
      tail_pads: two saturated slabs floating PAST the tapered body corner on
      nothing). Two stacked causes, both fixed in addVehicleLights:
      (1) placement used the model BBOX, so on any body narrower at the rear
      face the lamp stood in air beside it — lamps now RAYCAST the body
      surface at lamp height and mount ON it (wheel hits skipped; steps
      inward up to 6x when the x lands past a tapered tail); (2) the pads
      were bare boxes — now smaller (0.085/0.075 of the bbox vs 0.12/0.10)
      with a shared 64px bezel+glass lens texture (dark ring, maroon glass,
      soft top highlight). GOTCHA: mergeVehicleBody's s19 atlas-face guard
      pinned their 0..1 face UVs to one centroid texel = texture invisible
      (the "flat salmon square" verdict came from THIS, not the canvas) —
      materials flagged userData.fullTex are now exempted. First texture
      draft was too subtle; second draft (wider ring, darker glass) verified
      reading as a real lens at 4m and 7m (s30_lens_rear_*, gsweep5 micro).
      Police cruisers inherit the fix (addVehicleLights).
- [x] STREET LAMP HEADS were a bare glowing cube floating beside a naked
      pole — no arm, no shade (carried twice as "lamp cubes"). Rebuilt
      instanced: pole+arm merged into one dark geometry, 4-sided tin shade
      + cap, glowing lens slab under the shade (all-round box, not a
      down-plane — a down-plane vanishes at eye level). Day: dark fixture;
      night: warm lens + existing pool. +2 draw calls, phone census in band.
- VERDICTS, not bugs: tempo parade mid-flight reads as a working convoy
  (s11's traffic behaviour + s10's tempo both hold at speed); tempo rear-3/4
  at 8m reads as a tempo — side windows ARE present (the parade's 11m side
  view read loaf-ish purely from sun-washed distance); cow at night reads as
  a silhouette against lit windows, no defect; traffic-light heads fine.
- GREY SLAB (s25, unreproduced): 8 clear-line corner sweeps (tools/
  s30sweep2.mjs) found nothing; with s25's material census also clean,
  RETIRED as "market stall at glancing angle unless it reappears".
- HARNESS: the engulfed-camera trap ate 4 shots before the fix — new
  clear-line camera picker (tools/s30verify2.mjs clearSnap): orbit candidate
  poses around the target, raycast from/to on a flat mesh list (plain
  intersectObject(scene,true) CRASHES on some scene child — null
  matrixWorld inside a child raycast — use intersectObjects(meshes,false)
  in try/catch), first unobstructed pose wins. Also: parked-vehicle close
  shots can still put the camera UNDER the car when the pose is derived
  from heading alone — clearSnap handles that too.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 74 vehicles);
  story end-to-end 7/7 chapters, Rs 3350; perf phone 1606-1609 calls /
  2.89-2.95M tris (in band; +2 draws from lamp shade+lens), desktop
  3731-3847 / 5.9-6.1M (variance across re-runs; phone is the gate).
- Carried forward: real-device GPU profiling (no device in this env);
  micro/van rear pentagon plate (Kenney quirk); scooter GLB ~230 draws
  (12 primitives -> 2 meshes, remainder is per-instance props); lamp lens
  day tint could run 5% warmer (nit).

## Session 31 (Dec 2026) — phase-5 ACTION visuals judged as themselves;
## explosion + fireworks rebuilt; wet asphalt; billboard back-face culling bug
Fresh evidence batch (tools/s31evidence.mjs, committed last session but never
run) shot every action visual for the first time. Verdicts and fixes:
- [x] EXPLOSION WAS A TOY: a small orange halo glued to the car's tail; the
      "smoke" age identical to the young age. Rebuilt src/explosions.js as
      layers: 14 OPAQUE vertex-colored core puffs (normal blending — additive
      dies at noon; white-hot -> orange via per-frame color lerp), 24-sprite
      additive fringe, 26 gravity sparks with streak trails, 8 tumbling
      DEBRIS chunks that now persist ~3.2s and settle on the road (they used
      to die WITH the fireball — surgically clean streets 1s after a bomb),
      flat RingGeometry shock wave (torus scaled into a glowing donut), and
      a pooled PointLight flash (260 intensity, 0.45s). Irregular 3-lobe
      128px fire texture — the old perfect circle read as a sticker halo.
- [x] FIREWORKS WERE INVISIBLE — but NOT for the obvious reason. Three
      harness runs "proved" nothing rendered; root cause (s31probe2) is that
      headless SwiftShader runs the loop at ~0.3fps (15 frames in 50s), so
      the ~1s rocket fuse is ~20s of wall time. The GAME was fine at real
      frame rates; every wall-clock wait in every harness was lying.
      Harness fix: drive the sim deterministically (step fireworks.update /
      explosions.update with 1/30 inside the page, spawn+teleport cruisers,
      call _spawnRoadblock directly). GAME upgrades while in there:
      celebrate() is now a 3-rocket volley (one rocket = a lone pop),
      bursts 60->110 particles at 1.9 size with a center flash sprite,
      brighter trails, particles SHRINK over life (fat dots at bloom age
      read as bokeh blobs), flash no longer grows while fading (cotton
      cloud).
- [x] BILLBOARD BACK-FACE CULLING BUG (real game bug, found by the smoke
      being unjudgeable): billboarded quads track the camera only during
      update; a camera that swings between frames (or any fresh-vantage
      shot) sees the quad's back face and FrontSide culls the ENTIRE puff.
      Explosion smoke + skid smoke are now DoubleSide.
- [x] WET ASPHALT: monsoon left roads matte-dry (rain_road A/B). Roads now
      lerp color 0xd9d2c4 -> 0x575349 and roughness 1.0 -> 0.38 with
      monsoon.rain — the polished wheel-track lanes stay the smoothest
      cells in the roughness map, so they gloss first. Verified dry vs wet
      A/B + a night rain street shot (lamp pools reflecting on wet bricks).
- [x] WRECK SMOLDER: wrecks now leak dark puffs from the skid-smoke pool
      (opts color/scale/life/rise added to emit) for ~18s — a wreck used to
      go clean 2s after the blast.
- VERDICTS, not bugs: blast young/mid/late all read (fireball -> debris +
      smoke -> husk + litter); fireworks pop + bloom read; chase cruiser
      lightbar/push-bar read rear and front; nakabandi roadblock reads
      (spike strip, TRAFFIC board, constables) once spawned on a clean
      street — in the market, stalls occlude it entirely (cosmetic spawn
      placement, note for later); micro rear reads incl. the carried
      pentagon plate (visible, unobtrusive — retired as nit).
- HARNESS: the s30 clear-line picker has a blind spot — a candidate pose
      INSIDE a building passes (backfaces don't raycast), so it kept
      "finding" engulfed poses around the plaza. Fixed scenes use
      deterministic placement instead (teleport subject onto the empty
      straight road x=0, shoot from fixed open-air vantages).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 74 vehicles);
      story end-to-end 7/7 chapters, Rs 3350; perf phone 9291 calls /
      15.35M tris (in band vs HEAD 9032-9574 / ~15M).
- Carried forward: roadblocks can spawn into the market square (occluded —
      pick a spawn point with clear sight lines); cruiser has no POLICE
      livery text from the rear; scooter GLB draws; real-device GPU
      profiling (no device in env).
- Session 31 addendum: roadblock plaza-avoidance landed — a spawn computed
      inside the temple-square radius (32m) is pushed past the plaza edge
      along its road, on the player's side (verified: center 0,25 -> 0,55;
      horizontal 25,46 -> 55,46; far approach untouched).
- Session 31 addendum 2: rear POLICE trunk plate added (chase_rear34 was an
      anonymous sedan from behind — door plates are invisible head-on). A/B
      also caught the harness shooting the FRONT from a sign-error vantage;
      rear face is min.z (where addVehicleLights puts taillights). Verified:
      legend + taillights + lightbar read clean from behind.

## Session 32 (Dec 2026) — fresh-eyes batch over never-judged scenes: zebra bloom, noon mountain wall, stall-rear hoarding
An interrupted session-32 had left tools/s32evidence.mjs written but never run (no shots,
no log entry). Ran it, judged harshly, fixed, verified in Playwright shots:
- [x] ZEBRA CROSSINGS BLOOMED AS GLOWING WHITE PLANKS (4 shots): pure-white texture
      + 0.76 instance tone crossed the bloom threshold under the 2.55-noon sun; the
      all-over-wear holes only covered the bar ENDS, leaving a ~2m pristine slab.
      Fix (city.js): bone-white base, 16 wear holes the full bar length, instance
      tones 0.62->0.48 with wider wear range. Junctions now read dusty worn paint
      (s32v_zebra_junction vs s32canyon_live before).
- [x] NOON MOUNTAIN READ AS A DARK SLATE WALL through building gaps: from a 2m eye
      a street sees only the bottom ~5% of the NEAR ring (290m, 40m tall), which is
      the shader's darkest tone (foot = rock*0.58 + base*0.18) under a token 0.12
      dust term. From above (s32r sweep, 8 headings) the ring reads great — the
      defect only exists at street level. Fix (sky.js): foot-dust now scales INVERSE
      to ring haze (near ring 0.52, far rings unchanged 0.12), decay 0.045, keeps 70%
      of itself on the sun side. A/B at the original vantage (s32v_tree_ab): gap now
      shows a hazy range.
- [x] MARKET STALL REARS READ AS CONSTRUCTION HOARDING: straight-topped pale-gray
      slabs with floating saturated color chips (the 64px tarp texture blurred to
      nothing; the hanging "jackets" were flat die-cut stickers). Fix (market.js):
      256x128 tarp with sewn seams + stitch-dashed patches + dust foot, repeat 2x;
      irregular sagging TOP edge + a hanging rod (breaks the hoarding line);
      jackets get a shared grayscale wrinkle map, desaturated palette, narrower hem;
      sacks get a burlap weave (were cream pillows); goods palette desaturated
      (candy 0xd62828 etc. read plastic) + a darker-shade material mixed into every
      pile (was one flat colour per heap); olive tarp warmed after it read army
      camo; price boards MeshBasic -> Lambert (they glowed as floating white
      slivers in the night market).
- [x] FLAGS: garland bunting palette desaturated to sun-faded cloth (pure primaries
      read as plastic chips on every street shot).
- Verdicts, not bugs: big vehicles (truck/ambulance) DO spawn — the s32 evidence
      probe matched v.kind ('micro') so it found nothing; vehicle meshes now carry
      userData.carName for probes. Night market reads as a lit bazaar (bulbs, dim
      fruit, muted flags). Noon ridge sweep from above confirms no regression.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 77 vehicles); story
      end-to-end 7/7 chapters, Rs 3350, no errors; perf phone 2.94-2.98M tris (flat
      vs HEAD 2.93M baseline re-measured this env), calls 1926-1983 vs baseline 1756
      — DELTA IS MEASUREMENT NOISE: stall gaps are random per load (0.18 skip), one
      load had 18 stalls, another 23 (~12 meshes each). stallUniqueMats identical
      (27) and per-stall meshes identical (12.00) across builds. Future perf
      comparisons must average over loads or pin the stall census.
- Harness notes: headless rAF may fire ~0.3fps or not at all — a 300ms "night wait"
      produced a byte-identical day shot twice. New window.__stepOnce(dt) steps the
      sim deterministically (night lighting applies immediately); window.__frameN
      counts rendered frames for polling. clearSnap's blocker list must INCLUDE
      skinned meshes (vendors engulfed "clear" poses) but poses can still land
      INSIDE trees/domes (backfaces don't raycast) — deterministic vantages beat
      pickers; stall rows are 4.2m apart, so straight-on rear shots from 4.2m land
      in the neighbouring stall.
- Carried forward: real-device GPU profiling (no device in this env); snow streaks
      on the near ring at glancing street angles read slightly paint-like (mild);
      the tan foreground slab in plaza-edge shots is the stupa plinth base (correct,
      not a bug).

## Session 33 (Dec 2026) — fresh-eyes batch over never-judged scenes: the
## invisible moon, the factory-fresh beaten car
Fresh evidence batch (tools/s33evidence.mjs) over scenes never judged as
themselves: the night sky's moon + starfield, utility poles + sagging wires
close-up, the damaged-vehicle state, and the s32 carried-forward snow streaks.
- [x] THE MOON HAS NEVER BEEN VISIBLE (worst offender — a bug since creation):
      main.js placed it opposite the CLAMPED sunOffset, and daynight.js
      clamps sunHeight to 0.05 for the light rig — the "sun" never sank, so
      the moon sat ~70deg BELOW the horizon every night of this game's life
      (harness measured world y = -372 while nightFactor said full night).
      Fix (main.js): mirror the TRUE solar elevation — the unclamped
      sunHeight puts the moon high overhead at midnight and on the horizon
      at sunset, exactly like the real anti-solar moon. Verified: night
      world y=+366, opacity 1, visible in-frame from street level.
- [x] THE MOON ITSELF READ AS A STYROFOAM BALL once visible: 128px texture,
      white blob + four faint dots, and the radial feather spanned half the
      disc radius (bloom did the rest). Rebuilt (sky.js): 256px, defined
      limb + limb darkening, irregular dark maria clusters (what makes a
      moon read as a moon at a glance), six small rayed craters, halo
      feather cut to the outer 12%.
- [x] A BEATEN VEHICLE READ FACTORY-FRESH: the s33 damage-state probe showed
      a hp-5 sedan pristine and bone-dry — the only damage feedback was the
      PLAYER's smoke emitter (main.js watched state.vehicle only), and no
      body visual ever changed short of the exploding husk. Fixes:
      (1) vehicles.js applyDamageLook() — progressive per-material soot
      (materials are per-vehicle deepClone clones; the SHARED scooter-rest
      body and skinned riders are skipped), patchy via per-material jitter,
      plus a roughness lift for the chalky dust-blasted look; restore on
      repair-shop heal and re-anchored on respray (the paint material's
      original IS the new colour).
      (2) damaged TRAFFIC now leaks smoke too (one puff per 0.15s tick,
      nearest vehicle under 45hp within 140m).
      Judged twice: the first envelope (k*0.38+jit, cap 0.62) left white
      paint at ~0xb5 grey at hp 20 — near-fresh under the noon sun (probe
      measured the material writes; pixels alone were ambiguous). Widened to
      k*(0.55+jit*0.5), cap 0.72: the hp-75 van now clearly reads dust-grey
      against saturated traffic (s33v_damage_light_close).
- Verdicts, not bugs: utility poles + sagging wires PASS at street level
  (hairlines read plausibly, day and night); 520-star field + night street
  PASS (stars small, no bokeh blobs); near-ring snow streaks at glancing
  street angles PASS — no paint-like streaks found, the s32 carried-forward
  mild verdict is retired as not reproducible.
- Harness notes: setNight must run the SIM, not wait for rAF — the
  moon/sky placement lives in the loop, and a timed-out frame wait leaves
  stale positions; tools/s33verify.mjs now calls window.__stepOnce.
  Seeded smoke puffs read as flat ellipses in still shots — billboard
  quads orient to the GAME camera during update, not the shot camera;
  harness limitation, not a game bug. The s33 vantage picker remains
  deterministic (road x=0) after a stall-canopy engulfed two shots.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 80 vehicles);
  story end-to-end 7/7 chapters, Rs 3350, no errors; perf phone 10085
  calls / 15.0M tris (vs s31 band 9032-9574 / ~15M — this load had 80
  vehicles vs the usual 74-77; the added systems draw nothing new: one
  sprite, zero extra meshes).
- Carried forward: real-device GPU profiling (no device in this env); the
  soot is per-material so a single merged body is uniformly dusty — a
  vertex-localised scorch (hood/door patches) would be the real look but
  needs vertex-colour surgery on the merged body; dusk moonrise shot from
  an open vantage (the canyon blocks the horizon) was never composed.

## Session 35 (Dec 2026) — the white toy-lump street, the loaf tempo,
## neon post-it flags
Fresh-eyes evidence batch (tools/s35evidence.mjs) over vehicle close-ups,
scooter-rear (Phase 3 carry-forward), and day/night canyon regression.
- [x] THE WHITE TOY-LUMP STREET (worst offender): 9/10 visible vehicles in a
      street frame read as single-colour white/grey lumps — CAR_COLORS was
      5-of-12 neutral AND ambulance/police/delivery are forced white, and the
      respray painted every body cell one flat colour (bumper+doors+roof as
      one seamless moulding). Fixes: (1) two-tone respray — carSkins now carry
      a WORLD-SPACE-AREA height census per paint cell (UV-area weighting was
      useless: the degenerate-UV sanitizer + Kenney's flat-colour mapping
      leave 704/704 sedan tris at zero UV area, s35c/s35d probes); paint
      cells in the lowest 30% of the body respray to dark plastic. (2)
      CAR_COLORS rebalanced 5-of-12 neutral -> 4-of-16, adding dusty orange,
      delivery teal, maroon, sky blue, taxi mustard. Verified: white van now
      carries a black underbody band, red car has dark bumpers; streets are
      varied again.
- [x] THE TEMPO WAS A SEALED LOAF (s35f four-quarter lineup): raw Kenney car
      wheels (sized for 4.4m cars) dwarfed the 2.9m body, the windshield sat
      buried inside the nose slope, the spare hung as a giant donut,
      canopy+shell shared one paint. Rebuilt on the real Bajaj layout: small
      exposed front wheel (0.62x) under a narrow sloped nose, fork struts,
      proud framed windshield, canvas doors + window band, white roof crown,
      correctly-sized flat spare, flush round headlamps (round 2 verdict:
      cowl-top lamps read as pipes — moved to the nose face). Three shot
      rounds to converge.
- [x] PRAYER FLAGS GLOWED IN PITCH DARK: street banners ran constant 0.4
      emissive — luminous post-its on invisible wires. city.flagMats now
      dims to ~12% at full night (day look unchanged).
- Verdicts: night street PASS (lit windows/signs carry the scene); player
  scooter from behind now PASSES (the extruded body + parcel box read fine —
  the Phase 3 "blobby" carry-forward is retired); wheels read as black
  donuts up close (hub 0x565b61 barely lighter than the tyre) but pass at
  gameplay distance — mild carry-forward: a silver rim ring would help.
- Gates: build passes; bughunt 40s clean x3; perf phone 1901 calls / 2.9M
  tris (band unchanged); perf2's Target.disposeBrowserContext on close is a
  harness teardown quirk, results print fine.
- Carried forward: wheel rim contrast; vertex-localised scorch (s33);
  real-device GPU profiling; night moonrise from an open vantage (s33).

## Session 36 (Dec 2026) — the rims were never painted, the husk was clay
Fresh-eyes evidence batch (tools/s36evidence.mjs): ped close-ups (never
judged as finished shots before), wheel close-up, wreck scorch, street
day/night, aerial, plaza.
- [x] WHEEL RIM CARRY-FORWARD (s35) — root cause found, and it was worse
      than a colour choice: (1) the s21 hub classifier called
      _carCellHist(t, true, true), but skipNamedWheel runs BEFORE
      onlyNamedWheel, so every wheel mesh was dropped and carWheelSkins
      stayed {} forever — the hub repaint NEVER applied to any car;
      (2) the fallback `area < 8` gate compared against UV area, and
      Kenney wheel tris carry exactly ZERO UV area (probe: all 8 cells of
      every wheel template at area 0); (3) hub cells aren't reliably pale
      (taxi/wheel-dark hubs lum 0.41-0.53, under the 0.5 pale gate).
      Rewrite: split wheel-sampled cells by colour alone (dark
      near-neutral = rubber, everything else = hub, tri-count >= 10),
      hub target 0x565b61 -> mid-silver 0xa6adb5 (keeps the atlas
      gradient). Close-up now shows a steel rim in a black tyre.
- [x] SCORCH CARRY-FORWARD (s33): first probe was harness error —
      explosions.explode() is VISUAL only; damage flows onDestroy ->
      takeDamage, so the "clean white car next to a fireball" shot was an
      undamaged car. Properly wrecked (s36husk), the single shared
      MeshToonMaterial husk still read as one brown clay lump (glass,
      wheels, panels one tone). Replaced with per-material husks: glossy
      black glass, matte rubber, charcoal panels with a small tone jitter
      that reads as burnt-paint patchiness. Wrecks can't be repaired (the
      shop only touches health), so permanent material swap is safe.
      The vertex-localised scorch idea is retired — per-material
      separation + fire + smoke reads correctly in stills.
- Harness notes: night shots MUST drive the sim with window.__stepOnce —
  waiting on rAF (__frameN) times out headless and leaves day rendering
  (s36 street_night came back as DAY; s36b fixed it). perfphone after 9s:
  8228 calls / 14.5M tris — inside the s31 band; the s35 "1901 / 2.9M"
  reading was likely a fully-culled camera, treat s31 band as canon.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 78 vehicles,
  all finite); perf phone in band.
- Verdicts: ped close-ups PASS (low-poly but coherent, no toy tells at
  gameplay range); street day/night, aerial, plaza all PASS — the district
  holds; wheel_front PASS; husk close-up PASS.
- Carried forward: real-device GPU profiling; night moonrise from an open
  vantage; car_quarter shot got photobombed by a spawned car (harness
  vantage note: pick parked corners away from AI spawn lanes).

## Session 37 (Dec 2026) — the police lightbar was built at the wrong scale,
## and the moon finally got its day in court
Fresh-eyes batch (tools/s37evidence.mjs) over scenes never judged close-up:
police cruiser, chase-in-action, cow/dog close-ups, the s33 moonrise
carry-forward, street + scooter regressions.
- [x] THE LIGHTBAR WAS DUPLO BECAUSE IT WAS 45% TOO BIG (police_front,
      roof_top): the s20 "slim" bar was measured in world metres
      (1.24 m housing, 0.44 m lenses) but the meshes were built in
      GLB-LOCAL units, and cloneCar('police', 4.5) scales the group
      x1.45 — the bar rendered 1.8 m wide with 0.64 m lenses, cantilevered
      across the windshield wider than the roof. Every "lightbar reads as
      toy blocks" verdict since s20 was this scale bug, not the design.
      Fix: divide every bar dimension AND offset by s (vehicles.js
      buildPoliceModel). Probe: lens world width 0.64 -> 0.44. Roof-top
      and rear three-quarter now read as a real roof bar.
- [x] MOONRISE CARRY-FORWARD (s33) RETIRED: from an open vantage
      (tools/s37verify.mjs, moonrise2/moon_close) the moon rides high,
      a cratered disc with grey-blue seas in a starfield — reads as the
      moon at a glance. Macro nit: the "seas" blobs read slightly
      paw-print-like up close, fine at gameplay scale. Harness trap worth
      keeping: the moon rides OPPOSITE the sun vector (addScaledVector
      -395) — aim with -t, and re-seat moonDisc relative to the custom
      camera before manual renders.
- Judged PASS, no change needed: cow + street-dog close-ups (coherent,
  no toy tells); player on-foot model; tail lenses (the "pale salmon
  squares" in day shots are braking-glow at emissiveIntensity 2.4 — at
  rest the lens reads dark red with a bezel, s37l shot); "legs under the
  cruiser" was background peds seen through the real ground clearance,
  not a driver clip (controlled test with peds cleared, s37legs.mjs).
- HARNESS TRAP (cost one verify round): tools run `vite preview`, which
  serves the last BUILT dist/ — src edits are invisible until
  `npm run build`. The first verify pass re-measured the OLD lens (0.64)
  because dist was stale. Always build before evidence tools.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 80 vehicles,
  all finite); perf phone 9771 calls / 14.4M tris — tri count identical
  to s36, call delta is the few cruiser bars, in band.
- Carried forward: real-device GPU profiling; moon "seas" macro shape
  (mild); day chase-in-action shot never captured with cruisers actually
  closing (harness parked them first — needs sim time before freeze).

## Session 37b — the chase frame, captured live this time
- [x] DAY CHASE-IN-ACTION RETIRED (s37 carry-forward): the earlier attempt
      parked the cruiser before shooting, which froze the pursuit. This
      time: crime, 7s of real sim, freeze mid-pursuit, chase-cam toward
      the nearest cruiser (tools/s37chase.mjs). Frame shows the cruiser
      closing at 2m with the RESCALED bar reading correctly at gameplay
      range — the lightbar fix double-verifies in action. PASS.

## Session 38 — the seven fleet models that were never judged, and the
## taxi GLB that cost payload for a year without ever spawning
Fresh-eyes close-up batch (tools/s38evidence.mjs) over the Kenney models no
session had ever judged as themselves: sedan-sports, hatchback-sports, suv,
suv-luxury, delivery, garbage-truck, ambulance (s35 only did sedan/taxi/
van/police/truck — and "taxi" matched nothing, see below). s34's colormap,
s35's two-tone respray, s30's raycast lamps and s33's soot all landed on
these seven sight-unseen.
- [x] THE TAXI NEVER SPAWNED (payload paid, feature missing): 'taxi' is in
      CAR_FILES (downloaded, in the bundle) but was absent from CAR_MODELS
      AND MICRO_MODELS — a year of traffic without one. Test render read
      well (roof topper, black bumpers/grille). Wired into CAR_MODELS with
      FORCED taxi-mustard paint — a random paint would put a taxi topper on
      a maroon van. Verified in-fleet: fq/side/sign shots read as a real
      taxi (s38v_fleet_taxi_*). Macro nit: the topper is a featureless black
      slab up close; fine at gameplay range.
- [x] PARKED CARS RAN THEIR HEADLAMPS ALL NIGHT (new toy tell, found by the
      night regression shot): the per-vehicle lamp loop set headlight
      0.04+night*2.1 and tail 0.2+night*1.3 for EVERY vehicle, including
      kerb-parked ones — streets glowed with driverless running lights.
      Parked vehicles now sit dark (0.05/0.04); lamps light on entry since
      mode flips to 'player'. A/B verified: AI car lit, parked van dark
      (s38v_night_parked_ab). Safe only since s9 made lamp materials
      per-vehicle.
- [x] TRUE-BLACK PAINT SWALLOWED THE TWO-TONE: CAR_COLORS carried 0x31363b;
      trim is 0x2b3035, so black cars rendered as ONE silhouette lump (the
      s38 hatchback-sports shot — monochrome shadow car). Lifted to
      0x454b52 dark slate; A/B (tools/s38verify.mjs, cloneCar old vs new)
      shows the old car as a lump, the new one with a readable bumper band.
      Contrast is subtle by design — black is 1/16 of the fleet.
- Verdicts, no change needed: suv (blue/white) PASS fq/rq/nose — tall nose,
  arches, band; suv-luxury PASS (orange, clean band front and rear); delivery
  PASS (maroon box truck, shutter-door rear reads); garbage-truck PASS with
  nit (the loader arms stick out like antennae head-on and the crossbar
  floats before the windshield — it IS the model's mechanism, reads fine at
  range; rear hopper PASS); ambulance PASS with nit (rear doors map to a
  near-black wall, white pentagon plates blend into the white bumper —
  plausible tinted-door van at range); sedan-sports PASS (spoiler rear,
  band subtle but present; the batch-1 "no band on white" scare was an
  ambient lookalike in frame — the white car in s38v_fleet_taxi_fq shows
  the band correctly).
- Harness: batch-1 shot 1 and rq_sedan-sports were engulfed/ambiguous —
  ambient fleet vehicles wander onto road x=0. s38verify adds spawnClean:
  teleport every non-subject vehicle 120m east before shooting. Also the
  s37 lesson re-learned: BUILD BEFORE the evidence run (first batch ran on
  a stale dist until rebuilt for verify).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 76 vehicles,
  all finite); perf phone 9391 calls / 14.7M tris (vs s37 9771/14.4M — in
  band; the taxi joins the merged-body pipeline, no draw delta).
- Carried forward: real-device GPU profiling; garbage-truck front arms and
  ambulance rear-door tone (both mild, at-range nits); taxi topper text
  (macro nit); moon "seas" macro shape (mild).

## Session 39 — fresh-eyes sweep; the three fleet models that never got a
## verdict, and a taxonomy lesson about WHERE the black came from
Ran tools/s39evidence.mjs (carry-forward macros + full world survey, 13 shots,
no page errors). Judged: stupa_close, aerial, night_crowd, night_signs, drive_day
PASS — the district holds. plaza_wide/market_close FAILed as SHOTS (camera
spawned inside Thamel's wall-to-wall blocks; see harness notes). Three real
defects found and fixed:
- [x] TAXI TOPPER WAS A CHEESE BLOCK (s38 carry-forward, confirmed by macro):
      the Kenney taxi bakes its "sign" as a featureless black wedge INSIDE the
      body mesh (12 verts at the wedge top, 52 at the roof plane — no sign
      node to reskin). Fix (vehicles.js addTaxiSign): clone the body geometry
      (SkeletonUtils.clone SHARES geometry — in-place mutation would deform
      every future taxi), find the roof plane by vert-count clustering
      (highest y-bucket with >=25 verts), squash the wedge flat, then build a
      real sign: one box, textured faces on all four sides, dark mounting
      plinth, canvas TAXI lettering (own square canvas for the near-square
      ends), emissive driven at night from main.js (parked sits dark, s38
      rule). Two rejected attempts kept out of the tree: template-level squash
      (template scale is not world scale after normalize+cloneCar rescale —
      buckets landed on the wrong plane) and proud face-panels inside a bezel
      (the bezel occluded the lettering from every oblique angle; the texture
      now carries its own border).
- [x] AMBULANCE REAR WAS A BLACK/WHITE HARLEQUIN (s38 judged it PASS-with-nit
      from range; the macro proved broken). Root cause chain, found by A/B
      (raw GLB clean -> painted-only already broken -> merge innocent):
      1. the s34 glass tagging treats du~0 lines sampling PALE atlas strips
         as glass — true for coloured cars, false for a WHITE vehicle whose
         own panels sample the same pale column as its windows (12/16 big
         door tris tagged). Gates added to the tagging: door-* meshes never
         glass; no horizontal pane exists (kills roof/hatch/bonnet tops —
         the biggest black areas); tail-face pieces at the body's rear
         extreme are panel; tall box micros (p98 vertex y > 2.1) get a
         beltline gate at 0.7*p98y. IMPORTANT: the beltline must use a
         vertex percentile, NOT Box3 — a stray high child inflates the bbox
         and silently disables the gate (cost one verify round).
      2. _paintedCarTex's grid-wide glass darkening paints pale cells DARK in
         the baked skin; Kenney's row-spanning panels (ambulance box sides
         cross cells 12,8-12,14) then gradient across darkened glass cells and
         white paint cells — bands on white boxes. Skipped for the ambulance:
         every real pane passes the geometry tag (census: cab windows
         0.056-0.175, box insets 0.067-0.234, windshield 0.27+), so glass
         lives entirely in the merged smoked-glass bucket.
      3. the one-hex respray ERASED the orange stripe (stripe cells are
         "paint"). Rescue liveries ARE the identity — buildMicroModel now
         gives the ambulance its NATIVE swatches via _paintedCarTex
         paintCells=false (keeps the s36 silver wheel-hub fix). Verified:
         orange/white livery, beacons, tinted box windows, clean rear doors
         (s39v_amb_side_day / s39v_amb_rear_day).
- [x] GARBAGE-TRUCK LOADER ARMS (s38 nit): judged at range — the arms are the
      model's real mechanism, PASS no change.
- Harness lessons (both cost verify rounds): Thamel is wall-to-wall, so
  ground vantages are inside buildings almost everywhere — tools/s39vantage.mjs
  finds clear cameras by sampling the cam->target segment against
  city.obstacles footprints every 0.25m (exclude footprints within 2.2m of the
  target: they ARE the target; stalls and the stupa are obstacles too). The
  race marker beam sits at the plaza and defeats naive mesh raycasts — and
  intersectObjects itself throws on some scene objects, so footprint LOS is
  the reliable tool. Floating "studio" vantages (y=60, sky backdrop) are the
  clean way to judge a single vehicle; place subjects at x=0 with cloneCar's
  centre-reseat, not offset math.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 74 vehicles, all
  finite); perf phone 9968 calls / 14.9M tris vs the s38 9391-9771 / 14.4-14.7M
  band — delta is the taxi sign (one multi-material box + plinth per taxi),
  inside census drift.
- Carried forward: real-device GPU profiling; taxi end-face lettering squish
  at extreme angles (macro nit); moon "seas" macro shape (mild); ambulance
  window band is bolder than Kenney's small insets (reads as tinted banding,
  PASS-with-nit).

## Session 40 (Dec 2026) — fresh-eyes sweep: the junction that said KAJU three
## times, and a taxi topper wearing its canvases swapped
Fresh survey (tools/s40evidence.mjs, 13 shots, no page errors) at four times
of day plus carry-forward macros. Verdicts: night aerial (city of lit windows
around the unlit stupa plaza) PASS; night street far (lit stupa, glowing
signboards, red signals) PASS; plaza brick + wear PASS; street-level Thamel
facades PASS. Camera spawned inside buildings twice again (the known
wall-to-wall harness trap; s39vantage-style LOS is the fix, used next time).
Two real defects found and fixed:
- [x] SHOP SIGN REPETITION (worst offender): "KAJU ELECTRONICS" appeared THREE
      times around one junction; NIL CHA GHAR / GORKHA BATTERY doubled up
      across streets. Root cause: the Thamel sign bag was declared per
      block-SIDE — 16 sides of the 4 Thamel blocks each reshuffled the same
      12 names, so every name appeared ~16x city-wide and clustered at
      junctions. Fix: pool grown 12 -> 36 names (24 new fictional Nepali
      boards, all in SHOP_NAMES so the per-name material cache and night
      dial keep working), ONE bag per block (no repeats within a block at
      all — blocks draw ~13-16 of 36), and the pool rotated by a hash of the
      block centre before shuffling so neighbours don't lead with the same
      handful. Generic-block formula left as-is (36 names dilute it 3x).
      Verified in shots: NAMASTE INTERNET / SINGHA BARBERS street reads
      varied, no dupes in view (s40s_*).
- [x] TAXI TOPPER CANVASES SWAPPED (carry-forward macro, confirmed): the
      near-square ±x ends carried the wide 256x96 TAXI canvas while the
      WIDE 0.62m ±z boards — the faces the following camera actually sees —
      carried the square TA/XI canvas, stretching "TA" ~2.8x across the
      band. One-line material array swap in addTaxiSign. Verified with a
      sign-anchored macro (tools/s40taxi.mjs): wide face reads TAXI, ends
      read stacked TA/XI (s40t_*). HARNESS LESSON RE-LEARNED at cost of one
      round: freeze before manual renders — the live loop overwrote the
      first batch with follow-camera frames; also aim macros at the sign's
      real world position, not guessed coordinates, and don't teleport
      subjects onto the plaza (the stupa lives at 0,0).
- Verdicts, no change needed: moon "seas" (pale smudges at macro, invisible
  at gameplay range — retired as mild); dusk/golden-hour absence (day/night
  cycle has no long golden hour by design; day light is warm); crowd-cross
  and market close-ups PASS (Kenney pickup reads fine at gameplay range);
  rear/courtyard facades sparse but plausibly so (PASS-with-nit).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 80 vehicles,
  all finite); perf2 desktop 4019-4255 calls / ~6.0M tris, phone 1960-2108
  calls / ~2.9M tris across two runs (±6% call variance; the s39 band was
  quoted from a different tally — this session's baseline is perf2 as-is).
  Delta from the 24 new sign materials is bounded at +24 calls worst case.
- Carried forward: real-device GPU profiling; night parked-taxi sign emissive
  shot (macro attempt failed — subject parked inside a stall cluster at
  x=0,z=24; pick a road-centre spawn); ambulance window band boldness
  (PASS-with-nit); garbage-truck front arms at-range nit.

## Session 41 (Dec 2026) — the three drive-in workshops were raw bus shelters
Fresh-eyes batch (tools/s41evidence.mjs) over scenes never judged as THEMSELVES:
the three shop workshops (s7 judged only their rings), the s40 busted arrest
beat (never photographed), generic-block courtyard interiors, the
Thamel->outskirts transition. Findings:
- [x] SHOP WORKSHOPS REBUILT (worst offender of the batch, all three): identical
      grey untextured boxes with a giant saturated sign slab spanning the roof,
      no interior, no props, no people, dark at night, and the signs ran full-
      bright MeshBasic at noon (a leftover of the s12 daylight-glow class).
      Rebuilt (shops.js): 4-post tin-roof shell (roofMatFor, now exported from
      city.js), plaster back wall + knee side walls with a shop-colour dado,
      dark wood fascia carrying a NORMAL-SIZE dialled sign (shopSignMats list,
      dialled in main.js with the same 0.85-day/night curve as city boards),
      plank workbench, and per-kind dressing — paint: drum pair, 6-tin pyramid
      with real paint-hue lids, shade-card poster, roller tray; repair: tyre
      stack, oil drum, jack + handle, tool pegboard canvas; garage: desk, two
      stock shelves with boxes, chalk price board. Plus a MECHANIC per shop
      (cloneCharNamed + all-cloth-forced denim, the s24 constable trick, rig
      ticked in shops.update), trade grime on the bay apron (oil / spilled
      paint), and a hanging bulb + warm PointLight dialled by nightFactor
      (probe: 3 workshop lights on at night). Day 3/4 + front + night verified:
      reads as a manned, stocked, lamp-lit workshop now.
- VERDICTS, not bugs: the busted arrest beat PASSES day and night (cruiser
      nose-in at the kerb + navy constable behind the player, correct lightbar
      scale); Thamel->outskirts transitions hold (dense row, market, stupa,
      hazy mountains); courtyard interiors are roof-covered from above with a
      bare-dirt centre strip (invisible from the street — mild, carried);
      courtyard eye-level shots are camera-inside-a-building harness artifacts
      (the known wall-to-wall trap).
- HARNESS: police.cruisers spawn only inside police.update(dt, playerPos) —
      probes must tick it with all three args before placing cruisers
      (undefined playerPos crashes _spawnCruiser in distanceTo).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 75 vehicles, all
      finite); story campaign end-to-end 7/7 chapters, Rs 3350, no errors;
      perf phone 9914 calls / 14.77M tris (in the s38-s39 9391-9968 / 14.4-14.9M
      band — the mechanics + props cost ~75 draws worst case).
- Carried forward: courtyard dirt strip (mild, street-invisible); real-device
      GPU profiling; tall blank brick end-gable on the east transition street
      reads flat (mild — s9 dressing exists, the wall is just huge).

## Session 42 (Dec 2026) — the west pagoda was never judged, and it wore
## a picket fence for a crown
Fresh-eyes batch (tools/s42evidence.mjs) over scenes never judged as
THEMSELVES: the WEST pagoda temple landmark (the central plaza got s5/s14b,
the east stupa s6/s16/s22 — the west pagoda only a passing s6 fix), plus
every carried-forward item from s40/s41. First pagoda batch shot blank
walls: landmarks sit at block mid (-69,-69)/(69,69), NOT the roads-mid
formula guess — coordinates probed from city.js block sets ('2,2','5,5').
Findings and fixes:
- [x] STRUTS WERE A PICKET FENCE (worst offender): the eave "struts" were
      vertical pale posts standing ON the roofline — from any distance both
      roofs read as carnival fencing. v1 fix (diagonal braces in a
      constant-depth plane) punched THROUGH the sloped frustum near the
      corners, where the roof face recedes inward — pale sticks lying on
      the tiles, caught on the very next render. v2 (kept): a RADIAL FAN —
      each strut drops from the wall to its own eave point in its own
      vertical plane through the axis, so corner braces angle diagonally
      and the whole band stays under the hipped skirt (the corner is where
      the square frustum reaches farthest out). Dark carved timber
      (0x4f3a26), 12 per face, both tiers. VERIFIED: tiers/34/front all
      read as a proper brace band under the eave.
- [x] GOLD STICKER WINDOWS: the cella windows were flat gold rectangles
      glued to the brick (confirmed at macro — pure sticker). Rebuilt as
      timber frame geometry + ainak-jhya diagonal-lattice canvas texture
      (makeTempleWindowTexture), emissive dialled at night
      (city.templeGlowMats, 0.12 day -> ~1.0 night). Macro now reads as
      carved bronze lattice.
- [x] BRICK = BATHROOM TILE: 8 courses over a 6.4m wall at repeat (2.5,1.6)
      rendered ~34cm square tiles with wide pale grout. Now 14 courses,
      repeat (1.8,2.9), thin joints — ~26x11cm bricks, macro clean.
- [x] THE SQUARE SAT BLACK AT NIGHT: the west temple square was a pure
      silhouette against lit buildings (the hero plaza has had its light +
      butter lamps since s8; this landmark never did). Added a warm
      PointLight over the west steps AND one over the east stupa square
      (city.landmarkLights, same dial as plazaLight incl. loadshedding),
      plus a row of 7 butter lamps along the plinth edge (neonMats dial).
      Night 3/4 now reads: glowing lattice windows, lamp row, readable
      square.
- [x] PARKED TAXI TOPPER = BLACK SLAB (s40 carry-forward, finally shot at a
      road centre): the s39 dial dropped PARKED signs to 0.03 — a hole in
      the roof after dark. The sign box is a light box: parked now keeps
      0.03 + night*0.55 (near-zero in daylight, faint glow at night).
      Verified wide night shot: pale lit topper on the kerb taxi.
- VERDICTS, not bugs (retire the carries): ambulance window band reads
  correctly at range AND macro (s39 nit retired — the macro stripe IS the
  band, tinted glass, not a defect); garbage-truck front arms read as a
  refuse mechanism at range (nit retired); courtyard dirt strip proven
  street-invisible with an eye-level from-street shot (retired as
  by-design).
- HARNESS: landmark coordinates must be derived from the block sets, not
  the roads-mid formula — block '2,2' centre is (-69,-69), while
  (roads[GRID_N-2]+roads[GRID_N-1])/2 = -115 lands INSIDE a generic block
  (two wasted shots, the known wall-to-wall trap in disguise).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 73 vehicles,
  all finite); story end-to-end 7/7, Rs 3350, no errors; perf2 desktop
  4279 calls / 5.97M tris, phone 1888 calls / 2.87M tris (desktop +24
  calls over the s40 band edge — bounded cost of the strut fan + window
  geos, merged into existing buckets otherwise).
- Carried forward: the torana above the cella door is still a flat gold T
  (nit at gameplay range, visible at macro); east transition street's huge
  blank brick gable + corner-wrapped sign (mild, s41); real-device GPU
  profiling (still no device).

## Session 43 (Dec 2026) — the UI layer was never judged as itself; two of its
## s43 fixes were dead code, and the harness had a stranded-loop bug
Fresh-eyes batch (tools/s43evidence.mjs): the torana carry-forward, the east
gable carry-forward, and the whole UI surface — title, HUD idle/full, busted
band, pause + settings, minimap, in-vehicle, and a 390x844 touch pass. All 16
shots judged. Findings and fixes:
- [x] STORY DIALOG COLLIDED WITH THE ENTER PILL (desktop): dialog bottom 120px
      vs enter pill bottom 110px — the E pill stamped itself mid-sentence over
      KAJU's line. And the PHONE lift was DEAD CODE: the s43 media-query rule
      (#dialog bottom 245px) lost to the element's inline bottom:120px — the
      dialog rendered behind the touch button cluster on every phone. Fix:
      bottom moved into the stylesheet (desktop 168px, clears the ~148px pill;
      touch 245px above the cluster), inline style deleted. Verified day shot
      + phone shot: no overlap either profile.
- [x] RACE INVITE WAS PERMANENT CITY-WIDE HUD NOISE: "Race: drive into the
      ring!" was pinned top-centre in every shot ever taken (idle + no
      cooldown -> always block). Now Races.inviteVisible: only within 90m of
      the start gate (or racing/cooling down). Probed both: far (69,69) ->
      display none, near (0,-20) -> block.
- VERIFIED, already in code from the interrupted pre-commit session: the
  torana rebuild (curved gilt fan + stupa medallion + rivets — macro PASS,
  reads proper at gameplay range, night glow good); the dressed cella door
  (studs, ring handles, timber frame); east-gable balconies + end-gable
  window/sill/drainpipe dressing (re-shot FROM THE STREET after the old
  verify aims [62,3,14]/[58,7,10] turned out to be inside buildings — the
  wall-to-wall trap again; street level now reads as dressed facades, nit:
  gable-end windows read slightly pale at range).
- VERDICTS, no change needed: title screen (gold wordmark, orange PLAY),
  busted band (full-width, police-striped, fine line — displayed correctly in
  the evidence run; the verify re-shot missed it only because its 2.8s
  auto-hide fired before the slow screenshot), pause + settings overlays via
  POINTERDOWN (btnPause ignores synthetic .click()), minimap crop legible,
  phone HUD stack. WANTED toast fills match the star count.
- HARNESS (two real bugs, both fixed):
  1. UI screenshots hang 30s on chromium-headless 159 — the live RAF loop
     never reaches screenshot stability. uiShot now freezes first.
  2. THE STRANDED LOOP: freeze() swaps requestAnimationFrame for a no-op, but
     the last tick had ALREADY scheduled through it — thaw() restored rAF and
     nothing ever called tick again, so every probe after the first UI shot
     ran against a dead game (races._myPos "updating" was just the shared
     Vector3 reference; the raceLine probe read display:block forever). New
     window.__kickLoop probe hook; both s43 tools' thaw() kick after restore.
     Side effect: verify runs take ~2x longer (live loops render between
     shots) — fine.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 75 vehicles, all
  finite); story end-to-end 7/7 chapters, Rs 3350, no errors; perf2 desktop
  4557 calls / 6.09M tris, phone 1866 calls / 2.97M tris (phone in the s38-s42
  band; desktop +6.5% vs s42 — inside the historical ±6% run variance, and
  the session added zero geometry: CSS moves + one getter).
- Carried forward: gable-end window dressing could be bolder at range (mild);
  torana medallion reads faintly "sticker" at macro only (mild); real-device
  GPU profiling (still no device).

## Session 44 (Dec 2026) — fresh-eyes re-judge of every DONE checkbox; the
## mountains failed and were rebuilt (linear-lattice heightfield)
All six phases arrived checkboxed DONE. Re-judged the whole game from 15
fresh Playwright shots (tools/s44_fresheyes.mjs: title, live spawn, eye-level
streets, plaza, night, sky, aerial, drive, phone). What PASSED: street-level
density (blocks, market life, wires, flags), night lighting (lit windows,
signs, stall canopies), title/phone UI layout, zero page errors. What FAILED:
1. THE MOUNTAINS WERE SOFT-SERVE. The analytic-ring->heightfield history
   had kept one thing constant: smoothstep-interpolated value noise, which
   bilinearly rounds every feature into a dome; plus a tanh cap that rounded
   the crests too. From the air the range read as melted ice cream (the
   s44 closeup), and from the street it had washed to a pale smudge — in
   mtn_base_north the range was effectively INVISIBLE over the rooftops.
2. The "fog dome" over the city in the s44 aerial turned out to be the
   hero stupa seen from above — a real landmark, not an artifact. No fix.
3. Plaza brick paving suspected of giant scale — checked: repeat is
   correct (3.6m tile, 0.45m bricks). No fix; the toy read was camera-adjacent
   plinth stones, not texture scale.
- [x] Ridgefield heightAt REBUILT (src/ridgefield.js): linear-interpolated
      value noise (vnL/ridgedL) for every height octave — C1 creases at the
      lattice give V crests and planar facets; warp doubled (0.55/0.85);
      valley carve acc^1.35; massif range widened (0.22..1.62); det up 60%;
      cap raised ABOVE the typical peak so tanh only rounds the extreme tail.
- [x] Normal-smoothing lap centre weight 2 -> 4 (the old lap re-rounded the
      new facets' lighting).
- [x] RIM CRAG octave, band-limited to r 415-730 (az cells 30-46m, radial
      25-40m): the foothill front read as one smooth sage berm from the
      street; now it has crest/valley folds. v3 exposed a uniform "tented"
      rhythm on west headings — crag now samples the warped domain (tu, tvv).
- [x] Verified with the fixed rig (tools/s44_mtn.mjs, freeze-before-snap —
      v1's unfrozen run silently captured the LIVE chase camera instead of
      the manual renders; every shot came back as the spawn view). v4 passes
      north/east/south/west/overstreet: craggy snow giants, articulated rim,
      haze layering. Known nit: the 60m fake-aerial rim still reads soft —
      not a player view; street eye-level is the judging altitude.
- Gates: build passes; bughunt re-run; no errors in any sweep.

## Session 45 (Dec 2026) — fresh 20-shot re-judge; mountains FAILED again —
## rebuilt structurally (explicit peaks + ridges, not noise octaves)
Fresh sweep (tools/s45_fresheyes.mjs): title, spawn, day streets, plaza,
golden hour, night, mountain closeups, aerial, drive, phone. PASS: night
street, temple plaza, street life, UI. FAIL:
- THE MOUNTAINS STILL READ AS CLOTH. The s44 linear-lattice rebuild
  exchanged smooth-serve for wrinkled bedsheet: the rim-crag octave shows
  as vertical fabric folds (mountains_n foreground), giant silhouettes are
  rounded lumps, snow is paint-smear patches keyed on elevation only, no
  rock structure anywhere. Ten-plus noise-octave rebuilds have plateaued —
  summed octaves cannot make angular peaks.
- HARNESS aims inside buildings again (thamel_day, thamel_night,
  golden_street came back as wall-closeup blur — the wall-to-wall trap).
- Outer plain reads as an empty tan disc from the air (skyline_west).
- [x] VERDICT recorded; Phase 3 mountains reopened.

## Session 45 (continued) — mountains REBUILT as an explicit peak field
- [x] Structural rebuild (src/ridgefield.js): noise octaves retired from form.
      152 deterministic peak nodes — giants at r 540-880 (sector-weighted so
      some headings are massifs, others passes), lobed 2-4 horns each,
      footprints elongated 1.7x along the range front, FLUTED flanks
      (per-peak radial spur/gully carving, faded at apex and toe), blended
      by a cubic power-mean smooth-max so overlaps bridge into aretes and
      gaps drop to a 14 m highland pedestal. Noise octaves survive only as
      surface grain for the baked normals.
- [x] Shader: rock darkened, couloir striping up to 0.72, snowline 172 m
      with 24 m dither; broad patches and gully smudges toned down (they
      read as camo blobs on smooth flanks).
- [x] Azimuth-bucketed peak lookup (BUCKETS, 128 cells): heightAt 5.4 us ->
      1.35 us, bake ~1 s -> ~250 ms.
- [x] REAL BUG FOUND BY THE BUCKETS: the azimuth wrap formula mapped x=0 to
      0.5 — INVERTED. Every earlier peak-field version silently rendered
      each peak half a turn from its node (harmless for a ring, lethal for
      bucketing). Fixed: ((x + 0.5) % 1 + 1) % 1 - 0.5.
- [x] Scrub bushes grounded (0.32y lens read as floating cards): 0.55y,
      sunk 20%.
- [x] Verified v1-v7 against tools/s44_mtn.mjs: west (was a cropped dark
      wall in v4) now layered foothills -> snow giants; north has a glacial
      horn; overstreet shows the massif through the street gap; closeup has
      crevassed faces; aerial shows the craggy ring behind the haze.
- [x] HARNESS: wall-to-wall trap aims fixed with road coordinates (roads
      are multiples of SPACING=46 — -57 was mid-block; -46 works).
- [x] Gates: build passes; bughunt 40s clean (bad:[], no errors);
      story end-to-end 7/7, Rs 3350, no errors; perf2 desktop 7853 calls /
      8.76M tris, phone 2421 calls / 3.85M tris (ridgefield adds ~370k tris
      in one draw call; desktop number also carries the s44 11x11 growth
      that had no recorded census). perf2 close() made non-fatal.
- Carried forward: toe aprons still read smooth on low-sector headings
  (south); tan ground-disc edge visible in aerial (s45); city-edge boulder
  instances read as floating polyhedra from range (mild); torana medallion
  "sticker" at macro (s43, unchanged); real-device GPU profiling (no
  device). Harness nit: ?time=0.78 is already night-dark — the s45 sweep
  "golden_street" shot is a dusk-night view, not golden hour.

## Session 46 (Dec 2026) — fresh 20-shot re-judge; mountains + aerial FAILED
## and were fixed (per-pixel rock relief, band carving, haze re-anchoring)
Ran tools/s46_fresheyes.mjs (written s45, never executed). PASS: street
density, night streets, temple plaza, golden-hour street, title/phone UI.
FAIL:
1. MOUNTAINS AGAIN — poured-clay smoothness. Root cause found at last: the
   baked normal grid (1280 az x 144 radial, then smoothed) resolves only
   ~10 m+ wavelengths; EVERYTHING smaller was a mathematically flat sheet,
   so no lighting term could ever show relief. Ten geometry rebuilds
   couldn't fix a shading-channel problem.
2. Aerial high = one flat blue fog blob: fog far was fixed at 470 m, so any
   high camera fogged the entire city; plus the ridgefield's street-tuned
   haze distance anchor (-235 m) let the plain sit at ~55% haze while the
   fogged Lambert ground hit 100% — a crisp disc edge.
3. Midband (450-600 m) was a pale sagging drape: the giant-tuned haze K
   washed it 45-90% flat, and cone carving faded to 0.18 at the toe,
   leaving smooth aprons.
- [x] Per-pixel ROCK RELIEF (src/ridgefield.js FIELD_FRAG): two linear-
      lattice octaves (~13 m / ~6 m) perturb the baked normal per pixel;
      gated by steepness, distance-faded, calmed on snowfields.
- [x] STRATA: horizontal ~11 m rock-layer banding on steep faces — the
      strongest single distance cue for "rock"; killed the uniform clay
      sheet on every flank.
- [x] COULOIR STEEP-GATE: ribs on snowfields resolved as thin vertical
      dark drips (mtn_north_eye); now gated steep 0.45-0.65 so gentle
      snowfields go clean white. Contrast 0.72 -> 0.60.
- [x] PEAK ASYMMETRY: signed-dt footprint stretch per peak (as in PEAKS) —
      every silhouette was an equilateral toy triangle; now scalene.
- [x] FOOTHILL CARVING: small cones (base <~170 m) carve at near-full
      strength everywhere above the foot (the giant apex/toe calm was
      smoothing them into drapes); toe floor 0.18 -> 0.45; taller/narrower
      cones (60-175 m H, 58-153 m base) for silhouette ownership.
- [x] det grain amps up ~40% again (28/12/14/5) + shader perturbation k
      0.9 -> 1.15, far fade 0.92 -> 0.85.
- [x] AERIAL FIX: fog far scales with camera height (70/470 street ->
      70/900 at 300 m+); ridgefield uHazeBase (haze anchor) follows the
      same curve from main.js applyFog — one source of truth. The plain
      now converges on full haze with the fogged ground; disc edge gone.
      Extracted applyFog(dt) + window.__applyFog for the harness.
- [x] BAND HAZE: haze K rises with range (x0.55 below 540 m -> x1.0 at
      800 m), gated by uHazeBase so high cams keep the full-haze plain.
      Near-band relief shading survives; giants still melt.
- [x] pat patch contrast 0.75 -> 0.5 (dark smudge stains on the midband).
- [x] Scrub: vertex-radius jitter keyed on direction hash — ragged clump
      profile instead of crisp pancake silhouettes.
- [x] HARNESS FIX (two rigs were lying): s46_fresheyes + s44_mtn rendered
      with THROWAWAY cameras — fog far + uHazeBase derive from the GAME
      camera's height, so every height-dependent fog fix was silently
      skipped and aerial shots came back as fog blobs that don't exist in
      gameplay. Both rigs now drive the game camera + step __applyFog.
- [x] HARNESS FACT (changes how to read every drive gate): headless
      chromium runs the game loop at 0.6 fps (tools/s46_probe_fps.mjs) with
      dt clamped at 0.05 — game time runs at ~0.03x real time. The s46
      bughunt "drive" samples moving 0.1-0.3 m were THIS, not a physics
      bug (confirmed: walk probe moves 0.066 m/s == 1.33 walk speed x
      clamped dt; story test completes driving chapters fine). Never read
      distances/speeds from headless runs as real; only finiteness/errors.
- Gates: build passes; bughunt clean (bad:[], no errors, 103 vehicles,
  all finite); story end-to-end 7/7 chapters, Rs 3350, posOk; perf2
  desktop 8504 calls / 8.81M tris, phone 2360 / 3.85M (phone flat vs s45,
  desktop within the +/-6% variance band — zero geometry added; the
  perf2 teardown crash after the census is the known non-fatal one).
- Re-shot sweep with the fixed rig: aerial_high/edge_ne now read as a
  dense hazy valley city (rooftops, temple squares, streets; no disc
  edge); north/west/south band shows carved ridges + facets; giants hold
  (strata, sculpted snow, scalene silhouettes); street-level unchanged.
- Carried forward: closeup foreground apron still smooth (low-steep
  valley floor — detGate keyed on steep); golden-hour anti-sun headings
  are near-silhouette walls (physically plausible, mild); aerial disc
  seam faint at the right limb; torana medallion "sticker" at macro;
  real-device GPU profiling (still no device).

## Session 47b (continued, this env) — the s47 code that never got judged;
## fresh-eyes re-run FAILED 4 shots; all four fixed with evidence
The previous env's session 47 (paddy mosaic, outskirt farmsteads, aerial
ring fix, mid-block lamps, golden-hour fog) landed as code but died before
the verdict pass — BOSS.md still ended at s46. Re-ran tools/s46_fresheyes.mjs
against the current build and judged every shot myself:
FAIL: (1) aerial_high = tan disc floating on a saturated-blue SEA with a
crisp circular edge; (2) toe farmland = polar-keyed mosaic that drew
CONCENTRIC FIELD BANDS curving around the valley + saturated green/gold
confetti palette with hard step edges; (3) scrub = 520 near-black faceted
chips uniformly scattered, one 4 m lump on the road shoulder (west);
(4) mtn_closeup_n foreground = still a poured-clay sheet (s47's plainK
relief never fires above y 9, and the plain itself was a +-1.1 m sheet).
PASS: street density, night, temple plaza, golden street, title/phone UI.
- [x] OCEAN FIX (applyFog): fog COLOR goes dusty (0xded8c8) with the same
      camera-height curve that stretches fog far (farT*0.82). Noon fog was
      sky-blue, so the fully-hazed ring beyond r~500 converged to blue
      while the inside stayed tan — that was the "sea".
- [x] FOG PARITY (ridgefield FIELD_FRAG): the exp haze saturated faster
      than scene fog, so ridge plain hit ~85-100% haze while the Lambert
      base plane beside it sat at 43% fogged — the crisp disc edge was the
      convergence line. New uFogNear/uFogFar uniforms (fed from applyFog,
      one source of truth): at high cameras (uHazeBase->0) ridge haze
      swaps to the scene fog's own linear factor, and the directional
      sun-warm/anti-sun-blue tints fade with hbK — ridge and ground now
      converge at the same rate to the same colour; no boundary can exist.
- [x] MOSAIC REBUILD: cells moved from polar (arc, radial) — which the eye
      read as concentric rings — to square world-grid cells with borders
      WOBBLED by two octaves of a new vn2() 2D lattice noise (vnRing's fu
      is frequency AND wrap modulus, so it can't run unwrapped at 1e6
      scale; plain never wraps so corners key directly). Palette muted to
      dusty rice green / dust-dulled gold / stubble tan + per-field
      brightness jitter; bunds ride the wobbled border.
- [x] SCRUB: tones lightened (dark-olive set read near-black), size cap
      2.3 -> 1.55, sunk deeper, CLUSTERED into 92 thickets (uniform
      scatter read as confetti), start r pushed past the road shoulder.
- [x] APRON GEOMETRY: plainH rebuilt from +-1.1 m (invisible from 40 m up
      — the closeup foreground was literally a flat sheet) to erosion
      knolls 0-10 m at 50-150 m wavelengths, floored at +0.3 so it never
      dips under the flat y=0.01 city annulus, fading in past r 336.
      detGate gains a gentleK band (steep < 0.26-0.48, y 9-150) so the
      shader relief also covers the formerly steep-only apron.
- Gates: build passes; bughunt bad:[] / ERRORS none; story 7/7, cash
  3350, posOk; perf2 desktop 8207 calls / 8.81M tris, phone 2245 / 3.74M
  (phone improved vs s46). Re-shot all 8 target views (tools/s47b_verify.mjs,
  fog stepped 8x so the height-dust term converges): aerial_high is one
  continuous dusty valley — no sea, no disc; closeup foreground rolls with
  sun-catching knolls; north/south toes show muted irregular fields, no
  arcs, no confetti; scrub reads as olive thickets, not black chips.
- Carried forward: EAST heading midband still reads as dark wavy DRAPERY
  folds (much better than s46's flat concrete wall, but the vertical
  stripe character dominates — needs stripe-amplitude cut keyed on this
  heading's aspect); golden-hour anti-sun headings near-silhouette (mild);
  torana medallion "sticker" at macro (2 sessions carried); harness nit
  ?time=0.78 golden shots are dusk not gold (use 0.72); real-device GPU
  profiling (still no device).

## Session 48 (continued, this env) — the unjudged s48 fixes judged; paddy
## fingerprints killed with Voronoi fields; apron gullies carved in geometry
The previous env landed s48 code (flute meander, per-spur amp, stripe
dropout + contrast compression, anti-sun haze, aerial fog far, torana
repoussé v1) and died before any verdict. Ran tools/s48_mtn.mjs +
s48_fieldmap.mjs and judged every shot myself.
FAIL: (1) closeup_n + south_band apron = pale green draped cloth — the
`far` melt curve (smoothstep 160-620) faded detGate AND wrap compression
exactly at the 350-700 m band; plan-view relief (tools/s48b_plan.mjs) proved
the GEOMETRY had cones + gullies there — shading was erasing them. (2) Tan
plain carried dark curvy "fingerprint whorls" (south_band + aerial margins):
the wobbled-grid paddy bund is a fully-connected LINE network, and with 54%
of cells picking stubble tan it resolved as tan ground + dark quilting.
(3) torana read as a brass BELL (smooth symmetric silhouette + one giant
round niche). PASS: east/north giants, aerial city.
- [x] far2 (smoothstep 340-820) now drives detGate, gentleK and the wrap
      compression — aerial melt identical past ~820 m, mid band keeps its
      sun. Paddy + snow-dither fades keep the old `far`.
- [x] VORONOI PADDY: fields are now irregular patches from a jittered ~34 m
      point grid (F1/F2), bund only along the thin F2-F1 seam (16% dark) —
      no grid lines possible. Palette rebalanced ~42% grow / 33% stub /
      25% ripe (54% stub made the floor a tan sheet).
- [x] APRON DRAINAGE (geometry, not shader): radial V-gullies carved in
      heightAt, ~39 m spacing at the apron, meandered, per-gully depth by a
      second lattice, spurs between. First attempt put a ridged octave in
      the per-pixel detH instead — aliased into contour-map spaghetti over
      the WHOLE range in one screenshot; reverted. High-frequency relief
      belongs in geometry where the bake grid lowpasses it (2.2 m az cells
      at r=450).
- [x] TERRACED TOE: terraceK extends the field mosaic onto gentle toe
      slopes (y 8-40, steep <0.2-0.38) — at grazing angles shading
      collapses and hue patchwork is the cue that survives; the drone
      closeup's uniform sage sheet was exactly that band with one albedo.
- [x] TORANA rework (city.js): Kirtimukha glory face at top centre — the
      motif is a WIDE FANGED GRIMACE with small fierce eyes under heavy
      brows (v1's face read as a friendly puppy, redone) — over a
      pointed-arch sunk niche holding the chaitya (dome/harmika/13-step
      spire kept); silhouette apex now rises to a point (was a smooth dome).
- Gates: build passes; bughunt bad:[] / ERRORS none, 104 vehicles, all
  finite; story 7/7, cash 3350, posOk; perf2 desktop 8375 calls / 8.83M
  tris, phone 2456 / 3.93M (phone +9% calls vs s47b, no geometry added —
  census variance; the perf2 teardown crash after the census is the known
  non-fatal one). Re-shot all six mountain views + torana macro/range:
  fingerprints gone, aprons read as dissected terraced slopes, east band
  reads as hazy escarpment, torana reads as repoussé gilt work.
- Carried forward: golden-hour anti-sun headings near-silhouette (mild);
  real-device GPU profiling (still no device); harness nit ?time=0.72 shows
  "Evening" not gold on the HUD label; closeup_n very-near band (r<420
  flat zone) still smooth by design — it is the city-protection flat ring.

## Session 49 (this env) — golden-hour anti-sun silhouettes lifted; HUD label nit fixed
The two remaining carried-forward items that could be worked in this env (real-device
GPU profiling still has no device; the closeup_n very-near flat ring is by design).
Ran tools/s49_golden.mjs and judged the ?time=0.72 headings first:
FAIL golden_west (sun-side heading — the visible flanks ARE anti-sun): the foothill
band was a near-black paper cutout — one flat ~15-RGB shape, zero texture, zero haze
lift, full frame width. Root cause: every directional haze term is gated by
dayClear = smoothstep(0.15, 0.55, uSunDir.y), which is ~0.03 at a 0.19-elevation
sun — at low sun the range got NO airlight, just nightK 0.59 x dim ambient on
0.4-0.7 albedo. Backwards physics: low sun is when dust forward-scatters hardest.
PASS golden_east for form (but it read noon-grey, not golden — same root cause).
- [x] GOLDEN-HOUR AIRLIGHT (ridgefield FIELD_FRAG): new lowSun key
      (smoothstep 0.45->0.08 on sun elevation x uDayK, defined above the
      alpenglow block, shared). airK = max(dayClear, lowSun) drives the
      sun-side haze melt with a low-sun-boosted coefficient; the sun-side
      tint lean goes full amber (1.30, 0.94, 0.66) at low sun to match the
      FOG_SUNSET veil the ground wears; the anti-sun haze factor gains a
      strong golden-hour lift (0.85, vs 0.35 at noon) while the BLUE
      anti-sun tint stays dayClear-gated — low-sun anti-sun airlight is
      warm dust, not blue.
- [x] BACKLIT SHADOW LIFT: ambI*alb*nightK crushed anti-sun flanks to
      ~0.06-0.11 raw — below the visual floor, so every shading cue died
      even where geometry existed. Low-sun-gated gamma lift
      (mix col -> pow(col, 0.68), lowSun*0.85) pulls wrap/shading variation
      back above the floor (~0.06 -> ~0.14); noon untouched.
- [x] HUD LABEL NIT: daynight label returns "Golden hour" for the evening
      half when the sun is under 0.3 elevation — ?time=0.72 shots no longer
      mislabelled "Evening" (verified: HUD now reads "Golden hour").
- Gates: build passes; bughunt bad:[] / ERRORS none, all finite, 107
  vehicles; story 7/7, cash 3350, posOk; perf2 desktop 8752 calls / 8.97M
  tris, phone 2303 / 3.89M (shader-only change, within variance; phone
  improved vs s48). Re-shot golden_east/golden_west/golden_north_mid +
  noon_east_ref: cutout gone — facets and scrub read through the backlit
  band with mild warmth near the horizon; noon east unchanged (s48
  dark-wall fix intact).
- Carried forward: golden-hour backlit flanks still read grey-olive rather
  than violet-amber (mild — form is back, palette could go warmer);
  real-device GPU profiling (still no device).

## Session 51 (this env) — police chase was broken since creation (s29 bug
## class), market stalls were cupboards, fireworks were cotton pom-poms
Fresh-eyes batch (tools/s51evidence.mjs) over the LEAST-RECENTLY-JUDGED
gameplay systems — sessions 44-50 had polished only sky/mountains/weather;
police chase, race-in-progress, fireworks, market stalls, animals, crowds
last got harsh judgment in s7-s11. Three real defects found and fixed, each
verified in Playwright shots:
- [x] POLICE CHASE NEVER CONVERGED (worst offender, gameplay-critical):
      cruisers steered AWAY from the player. s29 fixed the inverted steer
      sign for traffic/rivals (updatePlayer applies heading -= steer*rate)
      but police._chase kept `clamp(+diff)`. Probe (tools/s51chaseprobe.mjs,
      14s of sim, per-second census): cruisers crawled at ~8 m/s —
      sharpTurn (|diff|>1.5, always true with the wrong sign) held them under
      the brake line — orbited and beached on the world clamp x/z=±150,
      closest cruiser 90-150m from the player after the whole probe. THE
      flagship phase-5 feature had never once worked. With -diff they close
      from 85m in ~5s at 25-30 m/s and pile up on the target; chase close-ups
      (cruiser on the player's tail, more converging behind) re-shot day.
- [x] MARKET STALL ROW READ AS DARK CUPBOARDS (3 shots confirmed): stall
      backs were four near-black tarp tones (~0.25 albedo) over a 2m slab
      behind every table, wares only at table height — a continuous dark
      band per stall. BACK_CLOTHS now six sun-bleached mid-tones; a wood
      shelf rack between table and canopy carries rolled cloth + stock
      boxes in goods colours (all merged, free). Day/night re-judged: backs
      read as patched canvas bazaar tarps. NOTE: two re-shots were engulfed
      by randomly-parked vehicles (s4 gotcha) — s51e clears parked vehicles
      from the camera radius first.
- [x] FIREWORKS READ AS COTTON POM-POMS: burst particles were alpha-blended
      soft blobs (trails were already additive, particles weren't) — pale
      pastel puffs over the night sky. Particles now AdditiveBlending, size
      1.9 -> 1.3 (update ramp matched), lightness offset halved. Fresh
      shells read as white-hot radiating sparks; mid-life bursts read as
      ember fields.
- Verified PASS (no change needed): nakabandi roadblock (spawns as a
  spike-strip + warning boards across the road ahead — first time ever
  captured; the harness gate checks vel.length()>6, so set vel inside the
  step loop, and the initial rbCooldown is 12s of sim), cow close-up,
  pedestrian close-ups, cruiser livery/lightbar close-up (s37 fix holds),
  race circuit + rivals on track, night chase mood.
- Gates: build passes; bughunt 40s clean (bad:[], ERRORS none, all finite,
  117 vehicles); story end-to-end 7/7, Rs 3350, posOk; perf phone 2599
  calls / 3.90M tris, desktop 8597 / 8.60M — s50 band, no regression.
- Harness: (1) setInterval cannot fire inside a synchronous __stepOnce loop
  — maintain vehicle.vel inside the loop (tools/s51e.mjs stepDrive); the
  roadblock gate needs vel.length()>6 DURING steps, speed-scalar alone does
  nothing (vel is the real state; .speed is derived). (2) police cruisers
  teleport back to the spawn ring if you place them manually then step —
  evidence shots must let them converge. (3) nearest-ped/cow probes: fields
  are g.peds.peds[].model and g.cows.cows[] (.group/.mesh).
- Carried forward: fireworks ember field slightly gold-dominant from bloom
  (acceptable); parked-vehicle camera engulfs remain a shot-harness hazard;
  traffic-light lens discs read flat pastel at <3m (close-up only, s7
  housing reads fine at gameplay distance); real-device GPU profiling
  (still no device in this env).

## Session 50 (this env) — weatherfx judged for the first time in 49 sessions;
## road-wet tug-of-war found, puddle sticker fixed, morning mist un-invisible
Fresh-eyes batch (tools/s50evidence.mjs) over the ONE system no session had ever
judged: weatherfx.js (puddle sheen, fog banks, morning mist, rain splash rings).
FAIL: day rain read as a textureless BLACK slab road; puddles read as dark
stickers INVISIBLE against it (albedo 0x39485a, darker than the road they sit
on); splash rings sub-pixel, never once visible; morning mist budgeted to
0.02-0.05 bank opacity — literally invisible in the dawn shots. Night rain had
zero wet signature (only real night light on a dark street is the 0.15-floor
sun, rain-cut to ~0.04 — no specular source; the void is physically true).
- [x] ROAD-WET TUG-OF-WAR (code-level, the biggest find): main.js's s31 block
      set roadMats color every frame, then weatherFX.update — called AFTER it
      — re-lerped the SAME materials toward its own bluish 0x707a86 with its
      own _wet accumulator. Two owners, the s31 dusty tone never survived.
      main.js is now the sole owner (weatherfx keeps only puddle/bank/splash);
      wet target lifted 0x575349 -> 0x6e6a5f and lerp eased 0.72 -> 0.66 so
      the aggregate texture survives the damp look (evidence: black slab ->
      damp asphalt with visible surface).
- [x] PUDDLES ARE SKY MIRRORS: day albedo 0x97a2ab (LIGHTER than wet road —
      they read as bright sky reflectors now, aimed at a REAL puddle mesh via
      the s50verify2 scene probe). Night: albedo lerps down to 0x39424e + a
      faint cool emissive 0x161d29 — the first night version read as a PALE
      GREY STICKER with a donut bite (alphaMap erosion punched holes at r
      26-42 of a 34 blob; erosion now rim-band only r 31-41). nightFactor
      wired from main.js for the split.
- [x] MORNING MIST: budget 0.28 -> 0.62, window |sunHeight-0.22|*6 -> *4.5,
      bank opacity 0.4+0.16sin capped 0.5. Dawn street now wears a visible
      haze veil (s50v_mist_morning).
- [x] SPLASH RINGS: spawn band 3-17m -> 2-12m around the player, start scale
      0.5-1.3 -> 0.8-1.8, growth 3.4 -> 4.2/s, opacity 0.5 -> 0.62*rain,
      cadence 0.05-0.11 -> 0.04-0.09. Now visible at gameplay distance.
- Verified: tools/s50verify2.mjs (puddle-anchored day/night) + s50v_* batch.
      Day puddle reads as a mirror; night reads moody dark with lamp pools;
      splash rings visible mid-life; morning mist present; dry day unchanged
      (s50v_dry_street_ref). Night drive shows the headlight pool on wet
      asphalt (roughness 0.38 streak — carried free from s31).
- Gates: build passes; bughunt 40s clean (bad:[], ERRORS none, all finite,
      114 vehicles); story end-to-end 7/7, Rs 3350, posOk; perf2 phone 2162
      calls / 3.75M tris, desktop 7830 / 8.41M — in the s47b-s49 band, no
      regression (material-only changes).
- Harness: puddles findable in-scene as mesh+alphaMap+y~0.03 (no registry on
  __game — weatherFX still isn't exposed; probe by shape). ?rain=1 pins the
  monsoon for deterministic wet shots.
- Carried forward: puddle edges read slightly soft/flat at <5m (mild); splash
  rings read slightly game-y head-on at night (transient, acceptable);
  real-device GPU profiling (still no device).

## Session 52 (this env) — the mission layer was UI with nobody in it: no
## giver NPCs existed, "Grab the parcel!" had no parcel
Fresh-eyes batch (tools/s52evidence.mjs) over the LEAST-RECENTLY-JUDGED layer
as itself: the story/mission scenes — giver spots day/night, the parcel
pickup, the dialog moment, minimap, guide arrow. Last judged only as
sub-elements (markers s13/s25 findability, dialog position s43).
FAIL: (1) "Meet Baa" spawns a bare golden ring — NO giver NPC exists anywhere
in story.js; the dialog speaks from the void (a random ped wandered through
the evidence shot and accidentally played Baa). (2) "Grab the parcel!" was an
EMPTY ring — nothing to pick up. (3) chapter-0's giver marker sat 11m behind
Baa's chai stall from the north road approach — ring AND 2.1m diamond hidden
by the stall's roofline from that whole side. PASS: marker legibility at
distance, dialog bar, minimap content, arrow-over-player (the evidence
"missing arrow" was the freeze-before-update harness trap — stepped probe
shows it hovers correctly above the player). Probes: the night-sky "white
square" was a streetlamp head seen from directly under its arm (retired, no
defect); moon close-up PASS.
- [x] GIVER NPCs (story.js): each chapter spawns its giver on the Idle rig at
      the marker — Baa (Male_Shirt, kurta brown), Ratna Dai (Female_Casual,
      momo-maroon), Lakpa (Male_Casual, trekking orange), Bhimsen (Male_Casual,
      slate 0x51606e after 0x37414c read as a black lump). Cloth tinted with
      the s24 constable trick; rig ticked in story.update; hidden when the
      objective starts, respawned per chapter. Verified: dialog moment shows
      Baa centre-frame delivering his line; four giver close-ups read as
      distinct people waiting at their rings.
- [x] GIVER SPOT VISIBILITY (the buried-marker class): _placeGiver now
      resolves the marker out of obstacle footprints (_clearSpot) and then
      checks footprint LOS from BOTH nearest road approaches (_roadApproaches
      + _losClear, s39vantage method, pad 1.4 — 0.9 let the stall "clear" by
      5cm while still visually blocking), sliding the marker along each
      road's own axis until visible. Arrival check, currentTarget and the
      minimap target follow the RESOLVED spot (_spot), not the raw def.spot.
      Verified: north approach now shows ring + diamond + Baa, day and night.
- [x] THE PARCEL (missions.js): a taped cardboard box (kraft canvas, tape
      band, marker scrawl; one shared Lambert material) sits in the pickup
      ring as a child of the marker. ROOT CAUSE of round 1's invisibility:
      the texture was passed AS the material (Mesh(geo, texture)) — three
      renders nothing and there was no error. Wrap in MeshLambertMaterial.
      Verified at road-centre vantage: box reads inside the ring.
- [x] Giver placement nits found in verify: pure radial offset lined the
      giver up inside the marker beam column (Lakpa washed pale) -> giver
      stands behind the kerb-side marker (footpath side) AND 1.3m along the
      road, facing the road (rotation was facing the buildings). Carried
      forward nit: _clearSpot's escape slide can leave the giver 0.8m over
      the kerb on the asphalt (Ratna) — vehicles don't avoid NPCs.
- HARNESS (cost three verify rounds, all the known wall-to-wall trap in new
  disguises): (a) "20m back from the road centre" crosses the whole block —
  approach cameras must sit INSIDE the road corridor (±8-11m of the road
  line); (b) parked-vehicle clearing must cover the CAMERA position too, and
  moving traffic freezes into engulfs — clear ALL non-player vehicles within
  30m of the camera; (c) footprint-LOS camera selection
  (tools/s52final.mjs losCam) is the reliable pattern now.
- Gates: build passes; bughunt 40s clean (bad:[], ERRORS none, all finite);
  story end-to-end 7/7, Rs 3350, posOk (re-run after the placement changes);
  perf2 desktop 8627 calls / 9.05M tris, phone 2633 / 3.85M (one visible
  giver rig; desktop +0.4% calls vs s51, in band; perf2 teardown crash is
  the known non-fatal one).
- Carried forward: giver kerb overflow (above); giver cloth reads dark at
  night — findable via the beam, but a faint rim/light would help (mild);
  parcel box is small against the 3m ring at range (mild); real-device GPU
  profiling (still no device).

## Session 53 (this env) — the giver mannequin (s52's own fix was tinting
## skin), givers stood in the traffic lane, night silhouette closed
Fresh-eyes batch (tools/s53evidence.mjs) over the s52 carried-forward items
judged AS EVIDENCE (not memory) plus the least-recently-judged scenes: the
shop purchase bay (last judged s7 for the old torus) and the on-foot PLAYER
character (last judged s23). Verdicts and fixes, each verified in
Playwright shots (s53v_*, tools/s53verify.mjs + s53ratna.mjs):
- [x] GIVER KERB OVERFLOW CONFIRMED BY PROBE, FIXED: the s52 note said
      "0.8m over the kerb (Ratna)" — the probe showed worse: giver road
      offsets 4.70 (Ratna, INSIDE the 5m half-width = standing in the
      traffic lane) and 5.20 (Baa, on the kerb edge). New _clampKerb():
      marker clamped to offset 5.2-7.4, giver to 5.95-7.4 (footpath) on
      the road-offset axis, applied after _clearSpot AND after the LOS
      slide. Post-fix probes: 5.95 / 6.40 / 6.70.
- [x] THE RED MANNEQUIN (worst offender — s52's OWN look fix was broken):
      Ratna Dai read as a glossy saturated-red action figure, face
      included. Root cause (tools/s53matprobe.mjs): the s24 warm-colour
      heuristic (r>g>b && r>0.35) fails Female_Casual's SKIN material
      (0.17,0.11,0.06 — warm by ratio, too dark by the r gate), so the
      face was tinted maroon with the cloth; Male_Shirt's skin
      (0.50,0.32,0.17) passes, which is why only Baa kept a face. The
      Quaternius materials are NAMED (Skin/Eyes/Hair/Shirt/Pants/Socks/
      Shoes) — the tint is now BY NAME: Shirt|Dress|Pants only, skin +
      hair + eyes untouched; per-garment brightness variance (x0.84-1.14)
      kills the one-flat-shell plastic read; roughness floored at 0.85
      (gloss kill). Ratna frontal + Baa/Bhimsen close-ups read as people.
- [x] NIGHT SILHOUETTE: Baa was a black lump on a night street (carried
      s52). The giver's cloth mats now carry a cloth-coloured emissive
      dialled in update(): 0.035 + night*0.26 — lifted just above the
      street, not a lamp. Night close-up reads as a lit figure waiting.
- PASS (no change): shop purchase flow (paint shop dwell fired
      "Need Rs120 for paint!" — the full drive-in buy path works),
      workshop/sign/mechanic scene, parcel at 14m (28m is a smudge but
      the beam/ring/diamond carry wayfinding — carried nit stays),
      on-foot player character (green shirt/jeans, warm skin — the first
      evidence shots MISSED the player entirely: freeze-before-update
      trap, mesh never moved with pos; corrected shots move player.model
      directly).
- Gates: build passes; bughunt 40s clean (bad:[], ERRORS none); story
  end-to-end 7/7, Rs 3350, posOk; perf2 phone 2278 calls / 3.84M tris,
  desktop 9089 / 9.14M — in the s50-52 band, no regression.
- Harness notes: __game.focus is the focus() FUNCTION — the driven
  vehicle is state.vehicle; player mesh is player.model (not .mesh);
  a close-up camera at 8.5m off the road line spawns INSIDE the facade
  (the wall-to-wall trap again) — verification cameras must stay inside
  the road corridor (<~5m off the centreline).
- Carried forward: parcel small at range (mild); Ratna's maroon reads
  brighter than every ped outfit at noon (identity colour — accepted);
  story marker ring reads near-white cream under the 2.55 noon sun
  (accepted affordance, s23-dialled); real-device GPU profiling (still
  no device).

## Session 54 (this env) — the animals, judged for the first time in ~40
## sessions: a twitching cow, a wall-walking dog, night lumps, stale spawn
Fresh-eyes batch (tools/s54evidence.mjs) over the least-recently-judged layer
as itself: cows + street dogs (close-ups last judged s13/s24). Code probes
plus day/night/close/wide Playwright shots (s54v_*, s54n_*, tools/s54verify.mjs
+ s54night.mjs + s54spawn.mjs). Verdicts and fixes, each verified:
- [x] TWITCHING IDLE COW (probe-confirmed): the idle state re-rolled
      Math.random()<0.4 ? 'Eating' : 'Idle' EVERY FRAME — rig.play only
      switches on a name change, so the cow cross-faded the two clips ~8x/s
      (measured: 49 switches in 6s of pinned idle). Fix: the clip is chosen
      ONCE per idle stretch (_idleClip, cleared on entering walk/startle).
      Post-fix: 0 switches in 6s. (Same pattern in Dog.update is safe — it
      plays a stable 'Idle' name.)
- [x] COW NOSE IN THE FACADE: wander push-out was collideCircle(pos, 0.6)
      but the cow is ~2.3m long — the walk shot showed the head sunk into a
      shopfront while the body centre stayed "legal". Wander radius 0.6 ->
      1.05. 10s wander probe keeps the nose box clear of every footprint
      (min 3.7m in the corridor run).
- [x] DOGS WALKED THROUGH WALLS: Dog.update never called collideCircle at
      all (only peds do) — a dog could stroll straight through a building.
      Peds now pass obstacles into the Dog; push radius 0.45. Probe over
      10s of wandering: worst penetration 0.0m.
- [x] NIGHT LUMPS (the s53 giver class, animal edition): the night dog was
      an unreadable black blob (night close-up FAIL). The named coat mats
      (Main/Main_Light/Muzzle/Hooves/...) now carry a coat-colour emissive
      dialled 0.03 + night*0.2 in update(); nightFactor wired from main.js
      into cows.update and peds.update. Night dog + cow read as lit-coat
      animals; day A/B unchanged (no glow).
- [x] DOG SPAWN WAS STILL PRE-EXPANSION: s44 fixed the dog CLAMP but left
      the SPAWN at +/-120, so outer-ring streets (+/-215) never had a dog
      (s44's own "edge tiles read DEAD" finding, dogs edition). Dogs now
      spawn on road lines across the whole city like cows. Census: 10/16
      beyond 120 (was 0 possible), 16/16 on road lines.
- PASS (no change): cow close-ups day (read as a real cow, good scale vs
  4.2m cars), gallop pose, eating/idle pose, dog side profile (clean shiba
  read), night cow silhouette, cows-in-street wide shot.
- Gates: build passes; bughunt 40s on the FINAL build (bad:[], ERRORS none,
  all finite, 110 vehicles); story end-to-end 7/7, Rs 3350, posOk; perf2
  desktop 8589 calls / 8.84M tris, phone 2320 / 3.71M — in the s50-53 band
  (one emissive dial per animal, no draw added).
- Harness notes: two wide shots lost to the camera-inside-facade trap
  (animals sit anywhere; offset cameras must be re-anchored to the nearest
  road centreline) — re-shot corridor-safe. Dog "face front" shot: heading
  PI walks -z, so the camera must sit on the -z side; the side-profile shot
  carried the face judgment instead.
- Carried forward: none new; real-device GPU profiling (still no device).

## Session 55 (this env, completed late) — generic peds: night cloth lift +
## facade weathering, verified
The s55 tools were written and the fixes landed in src/, but the log entry
never got written (env died before verification). Finished here.
- [x] NIGHT PED CLOTH LIFT (the s53 giver / s54 animal class, people
      edition): Ped.update never received nightFactor — the largest night
      population read as black lumps away from the lamps. Named cloth mats
      (Shirt|Dress|Pants) carry their own colour as emissive, dialled in
      update(); skin/hair/eyes untouched. Verify: 0.28 dials live on every
      sampled ped; night close-up reads as a lit person, not a lump.
- [x] FACADE WEATHERING (sill/drip stains, grime washes in city.js): day
      central shots unchanged (no muddying), signs still legible.
- Gates (run this env): build passes; bughunt 40s bad:[] / ERRORS none;
  story 7/7 Rs 3350.
- HARNESS TRAP FOUND: s55v_day_edge_junction / day_edge_close were shot from
  MID-BLOCK cameras ((-160,24) etc.) — the wall-to-wall blocks make any
  off-corridor camera spawn inside a courtyard or a wall. The "dead black
  junction" verdict those shots produced was a HARNESS error: the black
  lumps are courtyard clutter (Sintex water tanks + brick stacks, city.js
  ~3206) that legal street views never frame. Corridor rule re-confirmed:
  cameras on road centrelines (roads = k*46) or within ~5m.
- Second trap: snapping without freezing the raf loop lets the gameplay
  camera overwrite the probe camera between evaluate and screenshot —
  every unfrozen "my camera" shot is actually the chase cam. Freeze first.

## Session 56 (this env) — the outer districts: legal-camera census, life
## pass, gable-window fix
The s55 "dead junction" shots were re-taken from LEGAL cameras; the outer
streets still read dead for real: census 10 peds within 60m of an edge road
vs 88 central, zero parked cars in view (the s44 outer rows sit at ±26m of
each road midpoint while the ped tiles sit at ±115/±69 — they never share a
frame), no stalls, and gable-end windows reading as floating black holes.
Fixes, each verified with fresh corridor shots (s56w_*):
- [x] PED TILES x3 + tighter clusters: 3 crowd centres per outer road (was
      2), core share 0.42 -> 0.38, tile span 55-85 -> 38-64 around a ±12m
      jitter. Desktop crowd 340 -> 420 (peds skin/render only within 100m —
      memory, not frames). Tile-centre census 13 within 50m; a street view
      catches a walking group instead of one straggler.
- [x] PARKED ROWS AT THE TILE CENTRES: outer guaranteed rows now sit at
      ±115/±69 (both orientations, both kerbs) instead of a 52m stretch at
      the midpoint. West-edge census within 80m: 10 -> 20 vehicles. Whole
      fleet 114 -> 132; vehicles cull at 150m so phone draws unchanged.
- [x] OUTER MARKET ROWS: three stall rows at outer tile centres (west x=-184
      z=115, east x=184 z=115, south z=-184 x=-115). Stalls distance-hide as
      whole groups — free until approached. The west_market shot reads as a
      lived-in neighbourhood street: stall row + sacks, peds on the
      footpath, parked taxi/SUV, traffic behind.
- [x] GABLE WINDOW BLACK HOLES: the cross-street dressing pane (#262b33 on
      cream walls, no frame) read as missing-texture voids. Lighter glass
      (#3a4046) + pale lintel and jamb pair — the rim shot now reads framed
      windows.
- PASS (no change): night ped close-up (s55 fix), central street regression
  (signs/flags/stalls/temple spire all unchanged), zebra grime, mountains.
- Gates: build passes; bughunt 40s on the FINAL build (bad:[], ERRORS none,
  132 vehicles); story end-to-end 7/7, Rs 3350, posOk; perf2 phone 2289
  calls / 3.88M tris (in the s50-55 band), desktop 9279 / 9.15M (+~8%
  calls from parked rows + 80 peds, desktop-only — phone untouched).
- Harness notes: probe cameras must freeze the loop BEFORE every shot and
  sit on road centrelines (roads = k*46); teleported shots should hide the
  player's scooter + model (it follows the player and photobombs the frame);
  raycast + describe must run in ONE evaluate (uuids die between boots).
- Carried forward: real-device GPU profiling (still no device); outer
  streets still ~4x sparser than central by design (quiet-blocks rhythm —
  judged acceptable at the tile centres, gaps between them read as quiet
  blocks, not abandonment).

## Session 57 (this env) — stupa dome "cow spots" fixed; evidence-harness freeze bug re-confirmed
Fresh evidence batch (tools/s57evidence2.mjs — 11 frozen-frame shots: core day,
race gate, stupa, bay, cow, fleet, golden hour, night junction/plaza/neon, aerial).
- HARNESS: tools/s57evidence.mjs (v1) defined freeze() but never CALLED it — the
  loop kept running and EVERY shot was the chase cam following the teleported
  player (all night shots rendered pixel-identical at the rim pose; the "engulfed
  fleet shot" was the camera inside a stall canopy). Rule stands: freeze before
  the first snap, poses are then honoured. Plaza is at (23,23) — BETWEEN the
  center roads (roads[mid]+SPACING/2), not at the origin; cameras on road lines
  x=0/z=0/46 looking at (23,~5,23) frame the square legally.
- [x] STUPA DOME WEATHERING (worst offender, visible noon/golden/night): the
      worn-through-brick patches (r up to 94px, 7+3 per repeat) mip-averaged to
      ~2m soft brown BLOBS on the whitewash — camouflage cow-spots at plaza
      distance. city.js makeDomeMaps: patches now small (r 16-36 low cluster +
      2 strays), vertically elongated (0.62 x / 1.15 y squash-stretch — plaster
      peels in vertical tears), 5 drip tails per patch, brick tone lifted
      #8f5a44 -> #9a6850 so the far-field average reads as discolouration.
      Verified day west/north + night: dome reads as clean weathered whitewash.
- PASS (unchanged): plaza paving/kora/crowd density, race-gate banner from the
  street, night junction + neon streets, golden-hour label (0.73 = Golden hour;
  0.75 already reads Night per the _night>0.75 label branch), aerial.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 131 vehicles);
  story end-to-end 7/7, Rs 3350, posOk; perf phone 2697 calls / 3.88M tris,
  desktop 8563 / 8.93M (in the s50-56 band; perf2 exited 1 on the known
  context-dispose flake after printing both censuses).
- Carried forward: mission beam/diamond/ring at noon still a pale gold coin at
  glancing angles (affordance, dialled by s13 — judged acceptable); mountains
  spiky at close range when a street gap frames them (rebuilt 3x; leave);
  movePlayer harness hides player model + vehicle.model but the parked scooter
  still photobombs bottom-frame poses (hide via scooter group next time);
  real-device GPU profiling still pending.

## Session 58 (this env) — monsoon rejoined the real world: mountains, stars,
## and the shock ring's daylight-glow debt
Fresh evidence batch (tools/s58evidence.mjs) over the least-recently-judged
SCENES: the monsoon downpour (day canyon/junction/far + night, last judged
s8/s31), stunt ramps (s11), explosion at noon (s12), dawn (0.26/0.28/0.30
sweep, tools/s58dawn.mjs), police close pass (s51 re-verify). Three real
defects found and fixed, each verified in Playwright shots (s58v_*,
tools/s58verify.mjs):
- [x] MONSOON MOUNTAINS PUNCHED THROUGH THE GLOOM (worst offender, 2 shots):
      vivid crisp snow giants behind a gray rain-washed street. Root cause:
      the ridgefield runs fog:false with its own clear-day exp haze
      (uHazeK 1/560), so compressing the scene fog to far=110 never touched
      it. uHazeK now thickens with monsoon.rain (+1/110 per unit rain) —
      at 0.9 rain the range reads as faint dark ghosts sunk into the rain
      sky (day junction + far verified); clear-day haze unchanged.
- [x] STARS OUT IN A DOWNPOUR: sky.stars had no weather sense (effNight^2
      * 0.9 only). Opacity now gated by rain in main.js after sky.update
      (night rain canyon starless; clear-night regression shot keeps them).
- [x] SHOCK RING = FAT GLOWING WHITE DONUT AT NOON (s31 accepted the flat
      ring; s58's verdict kills it): RingGeometry(0.86,1) is a 14%-of-radius
      additive band at opacity 0.9 — at radius 9 that is a 1.3m-wide glowing
      band filling the street (boom_0.3s / boom_husk_4s). The s13
      daylight-glow dial never reached it. Now band 0.94..1 (6%), max radius
      12.4 -> 10.4, opacity (0.34 + night*0.56)*(1-k) with ExplosionPool
      .nightFactor set from main.js. Noon boom reads orange fireball + slim
      tan shock ripple + debris; night keeps the full gold flash ring
      (boom_ring / boom_ring_night).
- PASS (no change): monsoon day canyon (overcast sky, wet dark road, slanted
  streaks), night rain street (neon + lamp pools + streaks), stunt ramp
  (solid timber wedge reads well from approach AND side — s11 rebuild holds),
  police cruiser close (POLICE livery/lightbar/push bar — s51 state holds),
  husk/debris/smoke after the blast.
- Verdicts (mild, carried forward): dawn band 0.26-0.30 reads as plain muted
  day — the s16 directional burn lives at dusk; a morning mirror is a
  candidate. One ramp's approach decals overlap a zebra crossing (cosmetic).
  Fireball core still reads slightly cottony at 0.3s (acceptable — s31
  verdict stands).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 134 vehicles);
  story end-to-end 7/7 chapters, Rs 3350, posOk; perf phone 2625 calls /
  3.88M tris, desktop 8887 / 8.92M — in the s50-57 band (perf2 exited 1 on
  the known context-dispose flake AFTER printing both censuses).
- Harness: monsoon added to window.__game (probes needed monsoon.timer
  pinning; ?rain=1 sets rain 0.9 but the timer still ticks — pin it to
  99999). URL-time drifts ~0.005 per load second (cycle=150s) — re-pin
  dayNight.time after load for exact times.

## Session 59 (this env) — tempo scalp through the canopy; dog/gate re-judged
The s59 evidence tool existed but was never run (env died). Built, ran it
(tools/s59evidence.mjs), judged harshly:
- [x] TEMPO DRIVER HEAD THROUGH THE CANOPY ROOF (crop-confirmed, s59_veh_tempo
      + s59_tempo_head): the tempo builder called addDriver (which raycasts
      DOWN at the head's own XZ and clamps to the first hit) and THEN
      overwrote tempoDriver.position.z = 0.35 — moving the head onto the
      canopy nose slope, where the roof is lower than at the clamp's XZ.
      Fix: addDriver gained a headZ override param; the tempo passes its
      final z THROUGH the clamp (vehicles.js). Verified: __driverProbe
      census all-negative (tempos -0.089..-0.097 = seated under the
      canopy), tempo_top frozen shot shows a clean roof.
- PASS (re-judged this batch): fireworks chaos over a night street
  (streaks + colour visible in frame), celebrate bursts, HUD + respray
  toast, vehicle lineup row (race banner, market street), golden-hour
  canyon + market (warm stalls, low sun, haze), night race gate WIDE shot
  (lit banner, visible start halo — the first gate night verdict).
- HARNESS (two new traps, both cost retries):
  (1) DOGS/PEDS ARE DISTANCE-CULLED vs the PLAYER: beyond the radius the
      model is parked at origin with visible=false — a camera aimed at the
      sim pos photographs NOTHING (three failed close-ups before the probe:
      d.model world pos (0,0,0), visible false). Pattern for animal close-ups
      anywhere in the city: park the dog next to the player (d.pos.set near
      player), __stepOnce x4 so peds.update re-shows the model, hide player
      props, snap (tools/s59dog3.mjs). Retried verdict: dog close-up PASSES
      (clean shiba read, s54 stands).
  (2) The freeze-then-read order matters: reading a wanderer's pos from a
      live loop and freezing after lets it gallop out of frame before the
      snap. Freeze first, then read, then aim.
- Gates: build passes; bughunt 40s clean (bad:[], ERRORS none, 133
  vehicles); story end-to-end 7/7, Rs 3350, posOk; perf phone 2677 calls /
  3.89M tris, desktop 8895 / 9.10M — in the s50-58 band, no regression.
- Carried forward: tempo close-up evidence shot engulfed by a kerbside
  parked vehicle (the s4 trap — census + top view carried the verdict);
  real-device GPU profiling still pending.

## Session 60 (this env) — the "muted dawn" was rain: warm low-sun horizon + a contaminated-evidence lesson
Took the s58 carried item ("dawn 0.26-0.30 reads as plain muted day; morning
mirror of the s16 burn is a candidate"). Investigated before touching code:
- AUDIT: daynight.js is fully SYMMETRIC in |sunHeight| (ang mirrored at
  0.25+d / 0.75-d; sky tint, fog sunset lerp, sunsetK, alpenglow, sun
  colour, sunGlow all key on sin or |sin|). The dawn burn code ALREADY
  EXISTS and renders. The visible dawn/dusk differences in mirrored A/B
  shots are (a) view geometry — the street grid meets the sun azimuth
  differently morning vs evening, and (b) terrain azimuth asymmetry (the
  east horizon carries a big dark massif, the west low green foothills).
- THE REAL FIND: the original "muted dawn" evidence was shot during a
  RANDOM MONSOON SHOWER — applyFog's rain branch collapses fog far to
  110 m and washes the range to a pale gray wall (rain pinned 0 ->
  dawn instantly reads as a backlit dark massif behind a warm horizon).
  The monsoon timer ticks on its own; ANY low-sun evidence batch must
  pin `monsoon.rain = 0` (+ `monsoon.timer = 99999`) or it is judging
  weather, not lighting. Also call __applyFog twice (its near/far are
  dt-lerped — one 0.5 call is only ~48% converged).
- [x] WARM LOW-SUN HORIZON (sky.js dome horizon): the horizon tone lerped
      to a COOL pale grey (0xd6dbd6, 0.4*day) in the low-sun window, so the
      amber burn fought through a white-grey band. Added a sunsetK-keyed
      lerp toward 0xdcbd92 (0.38*day) — dawn gets its golden-dust morning,
      dusk consistent, noon untouched (sunsetK=0 gates it), night gated by
      day. Verified rain-pinned: dawn-east warm horizon + backlit massif,
      dusk-west glow unchanged, noon crisp blue (no shift).
- PASS: golden hour 0.73 re-shot (no wash), night untouched (gated).
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story 7/7,
  Rs 3350, posOk; perf phone 2546 calls / 3.81M tris, desktop 8973 /
  9.17M — in band, no regression.
- Harness: mirrored-pair protocol for time-of-day work — set time, PIN
  RAIN, step, compute the sun azimuth from dayNight.sunOffset, stand on a
  road line looking outward from the edge road (x=+-184), converge fog
  with two __applyFog calls. Off-corridor or facade-facing poses engulfed
  the frame three times before this settled (s60b runs 1-2 unusable).
- The s58 "morning mirror" carried item: CLOSED — the mirror exists; what
  looked missing was weather contamination + the cool horizon band.

## Session 61 (this env) — the fleet stops being toys: Quaternius Cars swap
Fresh-eyes battery (tools/s61_fresheyes.mjs) re-judged the core scenes cold:
street canyons, market, plaza, aerial, night, dusk, drive view all hold, but
the ONE surviving Phase-1 complaint is the passenger fleet — the Kenney Car
Kit bodies still read as toy boxes (slab sides, no arch cutouts, wheels proud
of the silhouette). Probes measured it: Kenney wheel nodes are 1.29m world
DIAMETER on a 4.4m car (real sedan tyre ~0.63m), body slabs run to the ground,
no arch over any wheel.
- Attempt 1 FAILED and was deleted: procedural half-annulus fender arches
  (ExtrudeGeometry) over every Kenney wheel — correct per-wheel sizing made
  them monster-truck pontoons (arch outer dia 1.7m on the ambulance), and
  they were redundant on the fix that mattered. Lesson recorded: you cannot
  arch your way out of a kit with cartoon proportions.
- Attempt 2 LANDED: Quaternius "Cars" pack (CC0) found on quaternius.com
  (Drive folder; the bstrauss23 mirror does not carry it). OBJ+MTL for
  NormalCar1/2, SUV, SportsCar/2, Taxi, Cop converted to GLB with obj2gltf
  (tools/s61qconvert.mjs, ~180KB each). Real arches, tucked correctly-sized
  wheels, faceted paint, recessed glass pillars, baked TAXI topper, real
  black/white police livery + lightbar. Authored at real-world metres
  (3.3-4.2m) — no rescale needed.
- Integration (assets.js): OBJ has NO per-object pivots — every wheel mesh is
  re-pivoted at its own hub by prepQCarWheels (clustered by object-name +
  x-sign; named wheel-front-left etc so collectWheels spins/steers). Clone
  path cloneQCar remaps the plain-colour materials: Windows -> smoked glass,
  Headlights/TailLights -> dark day/amber+red night lens materials, Cop's
  bar segments (probe-TINTED to decode: blue|white|red = BlueLights|
  WhiteLights|TailLights) -> flashing qbar-blue/qbar-red lenses police.js
  already dials; per-model paint repaint (Taxi stays mustard). The existing
  night dial, damage soot, wreck husks and shop respray drive these material
  refs unchanged.
- vehicles.js: CAR_MODELS = the six qcars; buildPoliceModel = Cop (the old
  add-on lightbar/housing/plates retired with the Kenney body); micro fleet
  (van/delivery/truck/garbage/ambulance) stays Kenney — no CC0 van/truck in
  the pack yet; the box-truck look passes for them.
- Evidence: street shots (taxi/cars read as real vehicles), police close-up
  (proper cruiser), lineup, parked rows, night. CREDITS.md updated.
- Gates: build passes; bughunt 40s clean (bad:[], no errors); story 7/7,
  Rs 3350, posOk; perf phone 2274 calls / 3.71M tris — BETTER than the
  s50-60 band (merged qcar buckets beat Kenney's multi-material bodies);
  desktop 9457 / 9.09M in band. Verify probe: all drivers at/below roofs,
  every car 3 wheel pivots + 2 steer, wreck soot 16/16 meshes, police flash
  materials live, no page errors.
- Harness notes: quaternius.com reachable; Drive folder scrape works via
  embeddedfolderview (entries parsed with flip-entry-title + entry-<id>).
  perf2 reruns needed when run in parallel — the known context-dispose flake
  can hit early under load. bughunt/storytest need >3min background budget.
- Carried forward: micro fleet (Kenney) still slab-style — look for a CC0
  van/truck pack (or compose one tempo-style) next look pass; real-device
  GPU profiling still pending.

## Session 62 (this env) — Phase-1 completion: the micro fleet stops being toys
Fresh-eyes battery (tools/s62_fresheyes.mjs, rain-pinned per the s60 protocol):
street canyons, market, plaza, night, dusk range, rain all PASS. Two weak
things: (1) noon mountains still read as pasted white cardboard (flat snow
triangle, scribble streaks, hard rim) — s62b carried item, Phase-3 candidate;
(2) the s61 carried item was real: Kenney van/delivery/truck/garbage/
ambulance bodies are slab toys. Phase rule says finish 1 first.
- SOURCES TRIED AND FAILED: Quaternius "Public Transport" pack found (has a
  real ambulance/bus) but the whole Drive folder is quota-blocked from this
  IP (usercontent endpoint too); poly.pizza Cloudflare-gated; GitHub mirrors
  (tilakverse/nanos-world/beep2bleep) carry no vehicles. Went to the carried
  item's own fallback: COMPOSE tempo-style.
- COMPOSED FLEET (vehicles.js MICRO_BUILDS): extruded side-profile shells with
  REAL wheel-arch cutouts (Shape.absarc notches), tall proud side glass broken
  by painted A/B/C pillars on a real rhythm, raked windshields, vertical tail
  faces, livery bands at the waistline (white/blue micro mix, ambulance red),
  dark underbody chassis, torus fender lips, correctly-sized grounded wheels
  (dia 0.64-0.69m), RHD driver, ambulance roof pod + red/blue lens strip,
  pickup tarp dome + ropes, garbage bin rim rails, delivery roof cargo +
  brand panels (shaded Standard mats — Basic blew out). sun-faded microPaint
  (roughness 0.5, muted hexes) — 5m slabs amplify saturation. Every
  caller-facing hook unchanged: MICRO_MODELS names, carName, userData.paint
  (respray/soot), lights/driver API. Added window.__spawnKind for tools.
- WHEEL ROOT-CAUSE (probe-measured): the standalone Kenney wheel GLB's mesh
  sits ~0.3 ABOVE its root (bbox centre y 0.72 on a pivot at 0.37) — wheels
  floated beside the body. microWheels re-centres the clone on the pivot.
  NOTE: the tempo's kenneyWheel pivots have the same latent offset (scaled
  ~0.19 float) — the rickshaw reads as high-riding so it passed review; if a
  future tempo pass lands, centre those too.
- CONTAMINATED-EVIDENCE TRAP (cost 3 rounds): the tools froze Math.random to
  a constant while force-spawning a model; THREE's generateUUID draws from
  Math.random, so every material built during the spawn got the SAME uuid,
  and mergeVehicleBody's uuid-only bucket key folded glass/trim/band into the
  paint bucket — probe-spawned micros rendered blank slabs while LIVE traffic
  (real randomness) showed proper windows. Fixed both sides: tools seed
  ONE-SHOT (fake value only for the model pick), and mergeVehicleBody keys
  buckets on uuid+COLOUR so a uuid collision can never repaint geometry.
  Lesson: any tool that freezes/seeds Math.random also seeds three.js uuids.
  Evidence before/after: s62b_row_front (white/blue micro + delivery +
  ambulance row reads real), close0 (blue micro: 4-pane band, pillars,
  arches), close4 (ambulance: red pillars, waist band, lightbar).
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 137 vehicles);
  story 7/7, Rs 3350, posOk; perf phone 2632 calls / 3.86M tris, desktop
  9095 / 9.05M — in band, no regression. Census (tools/s62micro.mjs): all 5
  types build, 4 wheels each, wheelMinX 0.74-0.78 tucked, headClear positive,
  __driverProbe clean.
- Carried forward: (1) NOON MOUNTAINS — the pasted-white-cardboard read
  (front-lit; backlit dusk is fine) is now the weakest thing in the frame;
  next look pass should attack the snow albedo/rim/streak shading, not the
  silhouette. (2) Kenney wheel outer face reads as a flat black disc in
  close-ups — acceptable at street distance, tint the hub lighter if a close
  pass lands. (3) Quaternius Public Transport retry (quota resets) could
  still upgrade the ambulance; composed one passes today. (4) Real-device
  GPU profiling still pending.

## Session 62 part 2 — noon snow peaks: the "pasted cardboard" verdict, closed
- AUDIT FIRST (tools/s62mt.mjs, rain-pinned): street-gap + rooftop views of
  the noon range. The mid-ground rock hills PASS; the failure is ONLY the
  snowcaps: flat white blankets, pencil-line ribs running straight down the
  face, silhouettes that are clean Bézier triangles. Diagnosis: the rib field
  was 1D along azimuth (ribs can't meander if their domain has no elevation),
  and the crest jag's low-freq mask left the two dominant peaks in smooth
  zones.
- FIX (sky.js RIDGE_FRAG): snowShade = big-scale 2D (az,elev) light/shadow on
  the cap (does NOT fade with structFade — that fade was exactly what
  flattened the far peaks); snow thins in irregular 2D patches over steep
  faces (rock shows through); rib domain warped by elevation (meandering
  couloirs); in-snow couloirs shadow COLD BLUE (cap*vec3(.52,.58,.72))
  instead of bare mid rock. Crest jag: mask 0.35->0.22, amp 0.05->0.062,
  tall-peak boost 1.5->2.0, + a second 90-lattice jag octave gated to high
  crests. s14's "uniform sawtooth" verdict respected — still mask-localised.
- PASS (street + rooftop views): jagged multi-point silhouettes, snowfields
  with lit bowls and blue-shadow couloirs; the range reads as mountains in
  every gap. Carried: at fov 13 flank zooms the snowShade reads as soft
  satin swirls — invisible at play distances, leave unless a photo mode
  lands.
- Gates: bughunt clean; story 7/7, Rs 3350, posOk; perf phone 2564/3.83M,
  desktop 8887/9.13M — in band. NEW HARNESS NOTE: perf2's context-dispose
  flake was self-inflicted — stray probe vite servers from earlier tools
  starved the rerun; pkill vite preview before perf gates.

## Session 63 — the carriageway stops being a tan continuation of the footpath
- AUDIT (fresh-eyes battery, rain-pinned): s62b closed the mountains; re-judging
  every core scene found the weakest thing in ALL of them — the road itself.
  Pixel-probe on noon_shopbay: carriageway (142,126,98) vs footpath
  (149,133,104) — SAME on-screen value, so no frame read as "street between
  footpaths", and the asphalt's macro variation was ±6 RGB (smooth cardboard
  with pencil-scratch cracks). Every prior road pass had tuned the texture
  quietly (s18/s23/s47) while the material color stayed 0xd9d2c4 — light tan
  multiplied by a mid-grey texture lands back at footpath value.
- FIX (city.js makeAsphaltTexture rebuilt + roadMat color):
  1. ALBEDO STEP: base #6b655c -> #57514a, roadMat 0xd9d2c4 -> 0xb3aa99;
     carriageway now samples ~40% below the footpath/slab family — the
     street reads as a trench between pale kerbs in every noon frame.
  2. AGE PATCHES: two families of overlapping soft blobs — oxidised chalky
     grey and fresh dark tar — real macro contrast (old mottling was capped
     to invisibility by the s23 milky-blotch fix; this contrast comes from
     VALUE steps, not bright speckle, so the s23 lesson stands).
  3. WHEEL TRACKS: radial blobs -> continuous vertical polished bands (the
     old blobs faded in/out every 12m tile — the lanes pulsed).
  4. KERB DUST: warm swept-dust fringe along both road edges (~0.8m fade) —
     Kathmandu keeps its dust at the kerbs, not across the lane.
  5. Fresh tar is DARKER than oxidised tarmac: tar patch/utility cuts
     retargeted (the old cuts were slightly-darker-than-tan = invisible now).
  6. main.js wet-lerp retargeted for the new dry albedo (same ~0.53 ratio):
     dry 0xb3aa99, wet 0x6e6a5f -> 0x5e5950.
- PASS: noon street/shopbay/intersection/plaza — zebras and dashes pop, dark
  tarmac vs pale footpath separates, patches/seams/potholes legible; aerial
  roads now read as dark grid lines (improves the city-wide read); dusk and
  night unaffected (night lamp pools still modelled); rain frame clean.
- Gates: build passes; bughunt clean (bad:[], 133 vehicles); story 7/7,
  Rs 3350, posOk; perf2 phone 2513 calls / 3.86M tris, desktop 9609 / 9.10M —
  in band, no regression. (perfphone.mjs alone printed 14k/20M — that tool
  counts both pass contexts; perf2's split census is the comparable number.
  perf2 context-dispose flake again: pkill + rerun alone passed.)
- Carried forward: (1) Kenney wheel outer face flat black disc (close-ups
  only). (2) Quaternius Public Transport retry for the ambulance when the
  Drive quota resets. (3) Real-device GPU profiling. (4) RESOLVED same
  session: the battery's noon_market camera sat inside a randomly-placed
  stall — tools/s63_fresheyes.mjs moves it onto the road centreline
  (x=0.8, z -10 -> -42, can never intersect); market frame re-shot clean.
- Next-tier weaknesses (post-road, judged s63): market stall BACKS read as
  flat tarp slabs from the street side; temple-square forecourt brick tiling
  repeats over a big empty foreground; twin dominant peaks still silhouette
  as near-identical triangles at noon plaza angles (s62b masks their crest
  zones — revisit only if a dedicated pass lands).

## Session 64 — the noon snowcap stops being satin (and the summit stops
## being a paper crown)
- Fresh-eyes battery (tools/s63_fresheyes.mjs) over every core scene: the
  carried-forward road/stall/night reads all hold, and the weakest thing in
  ALL the noon frames is the snow giant in the street gap — a white satin
  sheet with soft drapery folds, a comb of needle spikes for a summit crown,
  and a dot-trail texture. This was s62b's "satin swirls, leave unless a
  photo mode lands" item, except it fails at plain street distance — reopened.
- THREE BLIND ATTEMPTS ON THE WRONG SYSTEM (lesson recorded below): s64
  reworked the snow-zone shading (hard-edged wide couloirs, deep cold-blue
  shadow, wind-scour rock patches, less wrap compression on snow) — the face
  got real structure, but the summit comb survived UNCHANGED through:
  (1) an apex flute floor cut 0.45->0.26, (2) a height-keyed det calm
  (never fired — mid-envelope giants' apexes sit under 150 m pre-envelope),
  (3) an apex-halo calm keyed on cone-centre proximity (c^8, _apexK) plus
  irregular flute spacing. The height-probe (tools/s64_probe.mjs) then showed
  the BAKED SILHOUETTE IS SMOOTH at every radius — the teeth were never
  geometry.
- ROOT CAUSE (5x summit zoom, tools/s64_crop.mjs): the teeth are SHADING
  ALIASING. snowK's steep-shed gate (smoothstep 0.62-0.40 on the baked
  per-vertex steepness) flickers above/below threshold at ~1px scale on a
  narrow distant cone tip — white/rock teeth, and the same flicker feeds the
  couloir/scour steep gates (radiating spikes + dotted dark rows; detH's
  13/6 m cells at 2-4px alias into dot trails wherever snow is partial).
  Every other fine gate in this shader already melts with distance — this
  one never did. Fix: shed/couloir/scour steep gates melt with `far`
  (shed ->1 by far 0.85, couloir/scour gates -> flat 0.5/0.55 by far 0.6);
  detGate now dies fully on far/snow surfaces (0.85->0.93 far2, 0.85->0.96
  snowK). Geometry-side calm and spacing changes KEPT — real summits read
  better with them.
- Snow-zone rework that did land: couloir rib field widened to ~27 m az x
  110-170 m vert cells with a HARD threshold (0.40-0.52) and barely
  distance-faded (was 18 m cells, half-erased by (1-far*0.5) — exactly the
  satin mechanism); couloir shadow is now a separate ambient-only cold-blue
  shade (0.42,0.50,0.70), not a tint of the lit colour; wind-scour patches
  expose rock through the cap; snow keeps ~65% of its wrap contrast at
  distance (the rock-side far2 compression was melting the caps; snow
  albedo carries crisp shadow structure through real haze) at sun 1.30.
- PASS: street gap reads as a carved snow massif with a single dominant
  horn and meandering blue-shadow couloirs (5x zoom clean, dot trails gone);
  plaza/drive two-peak view reads as real Himalayan giants; dusk, aerial,
  intersection unaffected. Carried from the fresh-eyes sweep: market stall
  backs still flat tarp slabs; rain_street frame showed NO rain visual
  (harness pin sets monsoon.rain — needs its own probe before calling it a
  bug); player scooter close read is still blobby at kerbside distance.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 127 vehicles,
  finite); story 7/7, Rs 3350, posOk; perf2 phone 2605 calls / 3.82M tris,
  desktop 8931 / 9.15M — in band (shader-only change, bake size unchanged;
  perf2 context-dispose flake hit once, passed alone on rerun).
- LESSON (the session's takeaway): when a silhouette defect survives a fix
  aimed at the geometry that should produce it, PROBE THE BAKE DATA before
  attempting fix #3 — one heightAt profile print would have shown a smooth
  crest and pointed straight at the fragment shader. Zoom 5x BEFORE the
  first attempt, not after the third.

## Session 64b — the monsoon stops being invisible at noon (again, for a
## new reason) + the "dry rain frame" harness trap closed
- The fresh-eyes sweep's rain_street frame showed a bone-dry street. Root
  cause found, NOT a game bug: the rain volume is a 44 m box centred on the
  PLAYER, and the battery's camera (street gap at z=-8) stands ~55 m outside
  it while the player idles at spawn — the harness was photographing a
  different neighbourhood than the one raining. tools/s64_rain.mjs
  teleports the PLAYER into the frame and lets the ramp converge (rain
  lerps slowly; headless fps is low, so also pin g.monsoon.rain right
  before the shot — waiting alone converges to ~0.37 after 7 s).
- Real defect found once the frame actually rained: the day streak tone
  (0x51616e, dark slate) was tuned against the pre-s63 light-tan road ("by
  day the streaks run DARKER than the scene") — s63's darker wet asphalt
  inverted the contrast and the streaks vanished exactly where rain should
  read. A/B (tools/s64_streak.mjs, three tones, same camera): silver-blue
  0x8fa2b5 reads clearly over the dark road and stays subtle against pale
  walls — which matches how camera rain shows in real footage (streaks live
  against dark backgrounds). dayCol retargeted 0x51616e -> 0x8fa2b5, day
  opacity 0.42 -> 0.5; night additive glow untouched.
- Density: 650 drops in the 44 m box read as light drizzle at full
  intensity. 1050 now — still one LineSegments draw call, so density is
  free (verified: perf band unchanged). PASS: monsoon noon frame reads as a
  wet grey street with visible silver streaks over road and walls.
- Note for future rain judging: two headless runs of the SAME pin produced
  noticeably different overall exposure (both internally consistent) — the
  scene.background/fog lerp toward _rainSky is rate-based and converges at
  update-call cadence, which varies with headless fps. Judge rain frames on
  the streak/road/sky READS, not absolute exposure.
- Gates: build passes; bughunt 40s clean (bad:[], no errors).
- Carried: market stall backs (flat tarp slabs) still the top look item;
  player scooter blobby close read; Kenney wheel flat black disc; race
  marker rings read oddly bright against the dark wet road (markers dim by
  dayClear — the rain gloom is not dayClear; candidate for the same dim).

## Session 65 (Dec 2026) — the market stops being a construction hoarding
- Fresh-eyes battery + dedicated back-cloth zooms (tools/s65_stallback.mjs)
  before any attempt (s64 lesson applied): the street-side stall backs were
  STILL a hoarding, for five compounding reasons — (1) the s32 "sag" only
  touched the top 10% of the cloth plane, so the top edge stayed dead
  straight and the sides dead vertical = rectangle = plywood board;
  (2) the tarp texture's full-height vertical bleach bars read as plank
  joints (brown backs literally read as a wooden fence); (3) low-contrast
  patch rects read as windows cut into the board; (4) BACK_CLOTHS cycling
  bug: (hue*3+1)%6 over hue=(i*3+rowIdx*5)%8 only ever produced indices
  {4,1} — every stall matched its neighbour (two textures per row);
  (5) the row was coplanar, aligned, 82% continuous = one unbroken wall
  line for the whole block.
- Fixes, all in market.js: 512px patchwork tarp (large sewn offcut panels
  in clearly-different cloth tones, soft gradient fold bands, short
  diagonal bleach swaths — no full-height verticals anywhere, hem band +
  rope line); deep stall-random top sag (~35% of cloth depth, catenary
  arcs), wavy side hems, uneven bottom hem; per-stall cloth scale (0.9-1.04
  x 0.82-1.08 y); backKey now (hue*5+2)%6 (gcd(5,6)=1 cycles all six);
  per-stall along-row jitter ±0.5m, perp ±0.12m, yaw ±0.055rad, gap skip
  0.18->0.28; three hanging goods at different heights (was two matching
  rectangles at one height); wooden crates jut past the cloth's base line;
  sacks flattened (sy 0.5, sunk, widened — the old balls read as wicker
  baskets); fruit piles r x0.75 with a 17-fruit 4-layer heap (the old
  10 x 0.085 balls read as giant candy).
- PASS: street row now reads as a wobbling line of distinct patchwork
  tarps with gaps, clutter breaking the base line, and per-stall colour;
  9m zoom reads as sewn cloth collage. Gates: build passes; bughunt clean
  (bad:[], 123 vehicles); story 7/7, Rs 3350, posOk.
- RAIN MARKER GLOOM (carried from s64b): race/story/mission markers dialed
  by nightFactor only — under monsoon gloom the rings kept full noon
  strength and read as luminous props on the dark wet road. Added
  rainFactor (main.js feeds monsoon.rain) with a shared gloom dial
  (day-carried terms x (1-rain*0.42), night emissive terms untouched so
  markers stay findable). Race halo A/B verified dimmed in rain
  (tools/s65_ringzoom.mjs). The bright white circles in the plaza rain
  frame turned out to be painted parking-bay markings — road paint reads
  bright on wet tarmac; realistic, left alone.
- Carried: player scooter blobby close read; Kenney wheel flat black disc;
  Quaternius Public Transport retry for the ambulance when the Drive quota
  resets; real-device GPU profiling.

## Session 65b — the delivery case gets its print (and the s19 texel-pin trap bites again)
- The player stares at the delivery case every ride — it was a flat
  0xf2ead8 cube. First attempt: moulded-case canvas texture + separate
  brand decal planes (back + sides). FAIL: the decal planes intersected
  the box at oblique angles and clipped into pale pink wedges — killed the
  planes, baked the brand band into the case texture (a printed wrap,
  like real cases).
- SECOND FAIL, the interesting one: with the band baked in, the case
  rendered as ONE FLAT CREAM TEXEL — no seam, no band, no grime. Root
  cause is the merge's full-atlas face guard (s19 confetti lamp): any
  merged face whose UVs span >0.3 of the canvas gets pinned to its
  centroid texel UNLESS the material is tagged userData.fullTex. Box
  faces legitimately span 0..1 — the case needed the fullTex tag. This is
  the SECOND time this guard has silently flattened a legitimately-
  full-canvas texture (s30 lamp lenses needed the same tag). LESSON:
  every new full-canvas texture on a merged vehicle part needs
  userData.fullTex = true, and the symptom of forgetting is "texture
  renders as a single flat colour".
- Probe chain that found it (zoom first held here too): material census
  (tools/s65_probemat*.mjs) showed the material present, map present,
  canvas present — the PIXEL READBACK (getImageData on the canvas) was
  the step that separated "texture wrong" from "UVs pinned".
- PASS: branded case reads as a real delivery box at kerbside and chase
  distance (band legible at 6m), corner trims + grime carry the close read.
- Carried: Kenney wheel flat black disc; ambulance Quaternius retry when
  the Drive quota resets; real-device GPU profiling.

## Session 65c — wheel-nit probe attempts (deferred again, with reasons)
- Tried twice to frame a parked car's outer wheel face at ~2m (the
  "(close-ups only) flat black disc" carried item); both camera rigs
  (bbox-centre flank + nearest-vehicle flank) missed the wheel — parked
  vehicles spawn at the world origin under the plaza and fleet placement
  makes fixed coords unreliable. An 8m crop of the street battery shows
  wheels already read correctly (silver rim + dark tire); the defect is a
  sub-2m kerbside inspection read only. A blind hubcap-disc patch could
  not be visually verified this session — NOT applied (never mark done
  just because code exists). Deferred: needs one reliable vehicle-isolate
  rig first (the scooter isolate tool s65_scootiso.mjs spawned at origin
  and also failed to frame — fixing that rig is the prerequisite).
- Carried after this session: Kenney wheel outer face (needs isolate rig
  first); ambulance Quaternius Public Transport retry (Drive quota);
  real-device GPU profiling (needs hardware).

## Session 66 — the Kenney wheel gets a face (and the ambulance finally lands)
- ISOLATE RIG (the s65c prerequisite, now solved): tools/s66_wheelrig.mjs
  spawns a vehicle, teleports it ONTO the road centreline (x=0.8 can never
  intersect props — moves BOTH v.pos and mesh), pauses the sim AND kills rAF
  (manual renderer.render + 120ms wait before screenshot — a live loop
  re-stamps the chase camera and the headless compositor never settles for
  page.screenshot; that combination is what hung every earlier isolate
  attempt). Frames a chosen wheel's outward face head-on at any distance.
  tools/s66_ambshot.mjs rolls the micro fleet until an ambulance appears.
- WHEEL ROOT CAUSE (probe chain: GLB buffer parse in node — no browser
  needed): every ±axle sidewall face in the Kenney wheel GLB maps to a
  near-degenerate UV POINT (u pinned to one column per face), so no texture
  could ever give it radial detail; cloneWheel then repainted every
  non-rubber cell to one silver, and the -X face (which points OUTWARD on
  the left side — microWheels never mirrors the clone) samples a black
  column. Net read: a flat pale puck or flat black disc.
- FIX (assets.js, zero extra draw calls): _remapWheelDiscUV planar-maps the
  ±axle faces into a reserved atlas square (cells 0-5 x 0-5; vertex groups
  of flat/bevel/tread are disjoint in this GLB, verified — shared verts are
  skipped by guard anyway; centre taken from the FACES' bbox, not the
  origin, because the mesh sits 0.35 above its root inside the template,
  s62b). _wheelSkin overdraws that square with a painted cross-section:
  tyre sidewall ring with moulding streaks + lettering suggestion, rim lip,
  6 stamped-steel spoke slots, recessed step ring, hub cap with bolt
  circle, brake-dust grime. One cached CanvasTexture per wheel name.
  Runs AFTER _classifyCars so hub classification sees the original UVs.
- PASS: 1.8m head-on reads as a real steel wheel (s66_after_rig2); 4m
  kerbside reads on both sides (s66_after_left_wide — the left side was the
  flat-black one); tempo spare wheel (wheel-dark) correct (s66_after_tempo).
- AMBULANCE (carried since s62 as "retry when the Drive quota resets"):
  the Drive folder LIST works again but file downloads still 403-quota —
  however the beep2bleep/FreeAssetsByKenneyNLandQuaternius GitHub mirror
  carries the Public Transport pack's FBX (OBJ meshes stripped, FBX kept).
  FBX -> GLB via the fbx2gltf npm package (node fbx2gltf/index.js, Linux
  binary in bin/Linux/). cloneAmbulance() remaps its baked names: White ->
  rescue white, Red -> stripe, Windows -> smoked glass, Grey -> trim,
  Lights -> dark lens (head/tail slabs come from addVehicleLights like the
  micros), Bumper -> dark plastic, raw 'Material' (wheels) -> dark rubber.
  prepQCarWheels re-pivots FrontWheels/BackWheels; normalize to
  targetLength 4.8 (loaded 3.2m tall — taller than the micro slot it fills);
  buildAmbulanceMicro adds the static red/blue roof pod + driver, same
  builder contract as buildPoliceModel. Note: the pack's MTL is ALL grey
  (Quaternius authored colours in Blender) — the by-name remap defines the
  look; the semantically-named materials make that safe.
- PASS: flank + kerbside (s66_amb_flank) read as a real cab-over rescue
  van; stripe wraps correctly; wheels dark and grounded.
- Gates: build passes; bughunt 40s clean x2 (bad:[], no errors, 134
  vehicles); story 7/7, Rs 3350, posOk; perf2 phone 2537 calls / 3.88M
  tris, desktop 9763 / 9.35M — in band (the ambulance adds ~1 skinned mesh
  + pod boxes vs the composed body it replaces).
- Carried forward: real-device GPU profiling (needs hardware); scooter
  still a stylized read very close up; qcar/ambulance hub faces are
  Quaternius geometry (flat-ish but dark-on-dark, passes at 2m — re-judge
  only if a close-up pass targets them specifically).

## Session 68 (Dec 2026) — the police cruiser stops being a toy (s67 batch verdicts)
Fresh-eyes battery (tools/s67evidence.mjs — its dusk/night segments were themselves
broken, see harness trap below) over never/recently-judged scenes. Verdicts:
wires-up canyon, tree row, plaza crowd, giver close-up, ambulance flank all HOLD.
Three real defects found and fixed, each verified in Playwright shots:
- [x] POLICE CRUISER (worst offender, s67_police_34 / s68_cop_nose): giant amber
      trapezoid lamp stickers glowing at noon on a featureless black nose, no
      plate, bare doors. Fixed: qhead -> dark smoked glass sun-glint material
      (whole qcar fleet shares the baked band), front/rear plates, POLICE door
      decals revived from the dead policePlateTex builder. See commit for the
      full failed-first-attempt chain (bezel discs, bumper planks).
- [x] s19 texel-pin trap BIT AGAIN: any 0..1-canvas decal merged into a bucket
      gets its UVs pinned to one texel (solid wedge). Mark decal/plate materials
      userData.fullTex = true — the guard skips them.
- [x] mergeGeometries null-crash: it LOGS and returns null on attribute mismatch
      (uv-less Quaternius lamp prim + uv cylinder in one bucket) — mergeVehicleBody
      now bails to originals; the null used to crash the UV guard at startup.
- [x] Plate text clipped at 128px canvas ("A 2 PA 00") -> 160px, readable.
- Ammunition for later: the "explosion husk amber pool at noon" (s67_husk) is
  UNRESOLVED — the flash PointLight dies at 0.45s, so a frozen frame showing a
  wide pool over an already-black husk is either headless slow-mo mid-burn or a
  real leak; needs a live-time probe before touching explosions.js.
- Gates: build passes; bughunt 40s clean (bad:[], no errors, 124 vehicles);
  story 7/7, Rs 3350, posOk; perf2 phone 2589 calls / 3.95M tris, desktop 9357 /
  9.14M — in band vs s66 (2537/3.88M, 9763/9.35M).
- HARNESS TRAP (bites every evidence batch): the ?time URL param re-applies over
  runtime g.dayNight.time writes — every "set night then shoot" segment in older
  tools (s67evidence dusk/night, s68nightlamps first pass) silently shot NOON.
  Night evidence must navigate with ?time=0.94 (0.97 = deep night; night:1
  confirmed in-probe). Spawned-then-frozen vehicles also never see the lamp dial
  (rAF killed) — ei stays at its initial value; dial manually or run live frames.
- Carried forward: ambulance windshield floats two small cream squares (s67_
  amb_fleet — FBX remap artifact, needs close repro before touching); jackable
  parked police cruisers (nearest() skips mode 'police' — a feature question,
  not a defect: no parked cruisers spawn); real-device GPU profiling.

## Session 68 addendum — husk-pool closed, ambulance squares triaged, pump harness
- [x] "Explosion husk amber pool at noon" (carried from the batch): CLOSED, not a
      defect. Deterministic time-sampling (tools/s68huskprobe.mjs __pump pattern)
      shows the pool is the 0.45s flash PointLight caught mid-burn — by game-t
      ~1.0s the road is clean and debris settles as grounded chunks (s68_fire_*).
      The s67_husk "lava pool" was the headless slow-mo freeze at game-t < 0.45.
- MEASUREMENT that explains years of harness pain: headless rAF fires ~1 frame
  per 2 SECONDS in every viewport config (__frameN census). Every "40s live
  drive" in old tools advanced ~1 game-second. bughunt's 40s is really ~1s of
  sim — its value is error/NaN catching, not gameplay time. Deterministic
  alternative: addInitScript stubs performance.now (16.7ms steps) +
  requestAnimationFrame (queued); window.__pump(n) runs n ticks, each clamped
  to dt 0.05 — pump(n) ~= n*0.05 game-seconds. Verify with an AI-vehicle
  position delta (cows graze statically — they are NOT a pump sanity metric).
- [x] s67evidence drive segment marked with the trap note (its dusk/night
      writes are no-ops headless; use ?time=0.94 or __pump).
- Amulance windshield cream squares (carried): triaged, deferred. At 3m 3/4 the
  giant black windshield carries two small cream boxes poking through the glass.
  Analysis: everything merges into one amb-paint bucket (raycast can't isolate);
  the FBX White prim is 220 tiny disconnected fragments (wiper/mirror-arm scale);
  the ambulance passes at gameplay distance (s66 verdict re-confirmed at 4m).
  Surgical triangle deletion on the shared template = s19-class risk for a
  close-up-only nit. Re-judge only if a close-up pass targets it specifically.
- Gates after the plate-text fix: build passes; bughunt re-run clean.

## Session 69 (Dec 2026) — live gameplay states finally visually judged
The s69evidence battery (chase / roadblock / busted / race / monsoon night — every
one previously verdicted programmatic-only, s13 attempts died in headless slow-mo)
ran to completion. One code defect found and fixed; everything else held.

### Harness discoveries (they explain all prior session pain)
- [x] __pump now renders ~instantly: stub g.renderer.render to a no-op during
      pump batches (window.__stub/__unstub in s69b+ tools). SwiftShader was
      burning 3-4 REAL seconds per pumped frame on 9M tris — s69evidence's
      move(140) took 9 minutes, whole batteries blew every timeout. All pump
      batches stubbed; unstub + 1 real frame (liveFrame) per shot.
- [x] MEASUREMENT superseding s68's "pump(n) ~= n*0.05": dt per pumped tick
      varies 16.7ms..0.05s (multiple performance.now calls per frame, dt clamp
      0.05). Empirical anchors: busted trip (1.6s) lands ~tick 32; beat window
      (3.5s) closes ~tick 130. Countdown 3.2s ~ ticks 60-130 depending on mix.
- [x] Race start needs driving=true AND hypot(pos - START) < 3.5 — teleport to
      the ring CENTER (races.ring.position), not ring+4 (s69e failed at 4m out).
- [x] Player-mode vehicles are INPUT-driven (updatePlayer integrates input);
      scripted pos/vel writes do nothing. Rivals are steerVehicle-driven and
      race properly (cp advances, 20 m/s).
- [x] g.dayNight.time writes need pumps AFTER them — DayNight applies
      sun/sky/fog inside update(dt); a froze render straight after the write
      draws the old sky (s69g night segment shot DAY because of this).
      The s68 trap note ("?time re-applies over runtime writes") was WRONG —
      runtime writes verified working (s69e/f night probes: t=0.946, night 1).
- [x] Roadblock probe must read g.police.roadblock.cx/cz directly; the
      traverse-for-cone-groups probe matched a cone cluster at the origin and
      s69evidence shot the wrong place entirely.
- [x] _spawnCruiser returns null at the active-cruiser cap — retire first.
- [x] __froze renders DO present without a liveFrame (s69g rival shot).

### Code defect fixed
- [x] NIGHT HEADLIGHTS (s69 monsoon night verdict "tempo in its own halo, no
      beam ahead"): physical light units (r155+) made the 60cd beam ~2 lux at
      12m — invisible — while the 5cd/2m headGlow halo dominated, so driving
      at night read as the car standing in its own pool. Beam up to 260cd,
      decay 1.1, angle 0.5, penumbra 0.35, target 12m; headGlow 5 -> 2.2,
      distance 10. enterVehicle/exitVehicle restores updated to match.
      Verified s69f_night_beam: warm pool paints 6-8m ahead, halo trimmed.

### Verdicts (harsh pass over the never-seen states)
- ROADBLOCK: HOLD (s69_roadblock_zoom) — chevron TRAFFIC POLICE boards, red
  flags, sawtooth strip, constables; reads as a nakabandi at driver distance.
- CRUISER close-up: HOLD (s69_cruiser_close2) — livery, plates, lightbar; nits:
  lightbar elements read as solid plastic bricks, blank grey slab between
  taillights. Gameplay-distance fine.
- BUSTED BEAT: VERIFIED (s69f_busted_beat) — cruiser stops, navy constable
  spawns at the arrest spot, wanted resets. Player cam centers them in real
  play; harness midpoint framing cut the player to frame edge (harness nit).
- RACE: VERIFIED (s69_race_clean grid, s69f HUD CP 1/6 3rd -7.7s rival cp 1,
  s69g_rival_race rival mid-road at cp 2). Known limitation reconfirmed: rivals
  are unmarked random-colour cars — race identity is HUD-only.
- MONSOON NIGHT: HOLD post-fix (s69f_night_beam) — lamp pools, lit shopfronts,
  signs read well; beam defect above fixed.
- Chase cam at 4+ stars: cruisers converge from 47-89m; fine.

### Harness trap retired, gates
- s69evidence/s69b/s69c flawed segments superseded by s69d/e/f/g; keep as the
  stub-pump reference chain. shots/ kept for the s69 verdicts.
- Gates: build passes; bughunt re-run after the headlight change.
- Carried forward: cruiser visibility at NIGHT close-up (s69g attempt shot day
  — missing post-write pump; the monsoon "floating lightbar blobs" stay
  plausibly-just-dark until a proper night close-up); scooter ended tipped on
  its side while speedo still read 32 after a blind plaza drive (s69e) —
  determine wrecked-vs-stale-HUD before touching physics; jackable parked
  police cruisers (nearest() skips mode 'police'); ambulance windshield cream
  squares (triaged s68).

## Session 70 (Dec 2026) — parked-cruiser carry list closed, all judged
The s70 battery (code landed in "More blast" but never judged; shots/ was lost
with the old checkout, so every verdict below is from a fresh rerun) plus bughunt
after the s69 headlight change.

### Gates
- [x] Build passes.
- [x] bughunt clean after the s69 headlight change: 0 page/console errors,
      positions finite, no stuck states across the free-drive sweep.

### Verdicts
- PARKED CRUISERS JACKABLE — VERIFIED. Two mode-'parked' cruisers spawn in the
  heart of Thamel (census: -3.7,-20.5 h=0 and 20.5,-3.7 h=-pi/2, lightbars on).
  nearest() correctly offers them (Enter Police Cruiser hint). Real-KeyE jack:
  driving=true, kind police, stars 0 -> 2, +120, toast. Lightbar flashes in
  player mode (alternating 0.1/1.6 sampled over 24 ticks). Exit + re-enter of
  the SAME cruiser: stars stay 2 (no double crime, _jacked flag holds).
- PARKED NOON CLOSE-UP — VERIFIED (s70b_cop_parked_noon). POLICE flank text,
  BA 2 PA 007 plate, solid roof lightbar at 0.06 emissive (the s70 dial killed
  the baked 0.3 daylight-glow), Kerbside in legible Thamel context.
- PARKED NIGHT CLOSE-UP — VERIFIED (s70_cop_parked_night, the carried s69
  item). time-write THEN 14 pumps (s69g lesson): nightF=1, bars 0.46 dim-lift,
  lightbar sits ON the roof — the s69 "floating lightbar blobs" were the
  missing-pump trap, not geometry. Body identifiable, warm shopfronts around.
- TIPPED SCOOTER / STALE SPEEDO (carried s69e) — RESOLVED AS MEASUREMENT.
  Scripted 10-segment blind drive: max |roll| 0.297 rad (~17 deg lean, never
  tipped), wrecked=false, driving=true throughout, HUD 25 km/h at 7 m/s =
  25.2 — speedo is honest. s69e's "tipped + stale 32" was its own drive state,
  not a physics/HUD bug. s70_drive_end corroborates (upright, mounted rider,
  cornering lean).
- Ambulance windshield cream squares: stays triaged-deferred (s68 analysis
  unchanged).

### Harness lessons
- [x] page.screenshot timeout 20000 was too tight for this runner (SwiftShader
      frozen renders + present) — s70 shot 1 died on it. Battery now 120000.
- [x] NEW TRAP: a liveFrame (pumped game tick) after __froze renders the GAME
      camera over the frozen frame — s70_cop_parked_noon came back black HUD-
      only, s70_cop_driven_noon silently became a chase-cam shot. Fix (proven
      by s70b): the frozen render must be the LAST presented frame — after
      __froze, present = wait ~150 ms, never pump. s70.mjs patched
      (presentFrozen); s70b remains the minimal one-shot reference.
- s70_cop_driven_noon (accidental chase-cam framing) still verdicts the driven
  cruiser at gameplay distance: flashing bar, livery, busy-street context — HOLD.

### Carries
- None open from s69/s70 except the deferred ambulance glass nit.

### Session 70 addendum — the noon "topo-map" mountains found, bisected, fixed
A fresh postcard sweep (s70c/s70d; dawn 0.27 and golden hour 0.72 are the real
anchors — 0.2/0.85 are legitimately night, sun rises 0.25/sets 0.75) found the
giants' white faces covered in nested wavy contour squiggles — topographic-map
drapery, strongest at noon eye level from the plaza.
- TIME-OF-DAY CALIBRATION: real dawn ~0.27 (peach brick, crowds — VERIFIED,
  s70d_dawn_plaza). Golden hour facing WEST is VERIFIED good (s70f_dusk_street_
  west: warm brick, banners, hazed canyon) — s70c's "dead grey dusk" was a
  shaded-side placement, not a lighting bug. No global light change needed.
- DEFECT ISOLATION (the method that finally worked — three code-reading
  hypotheses ALL failed pixel-identical): runtime shader-string patching.
  s70g flat-white probe: bands vanish with all albedo terms dead -> in-shader.
  s70h term probes (zero ONE term per render): no_snow -> face is dark rock,
  bands gone; no_couloir -> bands stay; NO_ROCKTHROUGH -> bands GONE.
- ROOT CAUSE: the s64 rockThrough term (rib*steep breaks + wind-scour, i.e.
  "bare rock breaks through snow") ran at full strength at street-to-giant
  range where its thresholded product field is a few px — aliasing into the
  squiggles. Fix: melt with distance, `rockThrough *= 1 - smoothstep(250, 450,
  dist)` — couloir shadows stay, rock breaks survive only on near snow.
  VERIFIED s70g_final_crop: clean wind-sculpted snow, silhouettes intact.
- Two principled non-culprit edits kept (shipped before the probe found the
  real cause, both still right): strata gated off above the snowline
  (s46 bands never belonged on snow), and baked det octaves calmed in the
  snow band (s70 SNOW-BURY, apex-halo trick keyed on elevation).
- HARNESS LESSONS: (1) s70c camera placements must sit on ROAD coordinates —
  the noon eye cam spawned inside a wall-to-wall Thamel block (half-black
  frame); plaza block is bounded by road lines 0/46, plazaCenter=(23,0,23).
  (2) g.city does NOT export roads (module-level `roads` only) — hardcode or
  import. (3) When two independent "fixes" leave pixels identical, STOP
  reading code and run a runtime term probe — three wrong hypotheses cost an
  hour; s70g/s70h cost one run.
- NEW CARRY: plaza-edge market stall/shop reads as blank plywood slabs with a
  black window hole at eye level (s70g_ridge_baseline mid-frame). Needs
  texture/colour/prop work; gameplay-distance nits unknown.

## Session 71 (Dec 2026) — the "blank plywood" pasal was a missing colorSpace
The s70 carry item, judged at the s70g carry pose + straight back/front views
(tools/s71chai.mjs, frozen-frame camera per the s70 present-without-pump rule).
- [x] ROOT CAUSE — not missing dressing: the pasal was ALREADY dressed (s24
      door, window, patches, mural, crates) but every chai.js canvas texture
      (plank x2, tin, sign, mural) lacked `colorSpace = SRGBColorSpace`, so
      the GPU sampled the #7a5230 brown as LINEAR data — ~2.6x too bright.
      The pasal rendered as bleached cream plywood; every other texture maker
      in the codebase sets it (city/market/shops/missions/races all do).
      One-line class fix, verified: walls now read as weathered dark plank
      wood, the sign reads crisp green/gold (s71_pasal_*).
- [x] Same bleach class found by a "which files have canvases but no
      colorSpace" grep: police.js barrier board (coloured TRAFFIC POLICE
      legend) — fixed. fireworks/story/weatherfx canvases are grayscale
      alpha masks where linear sampling is correct — left alone.
- [x] THE "DOOR" WAS A BLANK PALE RECTANGLE (second real bug, found reading
      the builder while judging): the solid frame box sat 1.5cm PROUD of the
      dark leaf (frame front -1.245 vs leaf front -1.23) and fully occluded
      it. Rebuilt as two jambs + header around a 0.70x1.58 opening with the
      dark leaf recessed 4cm behind the frame front, plus a steel handle bar
      and pale lintel. Now reads as a door (s71_pasal_back/carry).
- [x] SIGN BOARD BACK read as a blank 2.8x0.7 pale slab floating on posts
      from the square; added cross-battens (merged, free) — reads as built
      boardwork from behind.
- Gates: build passes; bughunt re-run after the changes.
- Carries: none new. (Front-view nit: the steel pastry case reads as a plain
  grey slab head-on at 4m — gameplay-distance acceptable; the s68-deferred
  ambulance glass nit stands.)

## Session 71b — fresh sweep: the NIGHT FACADE VOID found and fixed
Fresh 5-pose sweep (tools/s71sweep.mjs — frozen-frame cam + the s69 stub-pump
applied BEFORE freezing; the first version skipped the pumps and rendered the
default day lighting over ?time — dusk worked only via __applyFog, and its
"night" frame was invalid; re-shot as s71y/z).
- [x] NIGHT FACADES READ AS BLACK VOIDS (worst finding; any stretch without
      lamps/neon/shopfront glow — e.g. the west road): the night hemi floor
      was intensity 0.5 x the sunWarmth trim 0.68 = 0.34, and the tint
      lerped to dark navy 0x2a3560 (lum ~0.2) — effective ambient ~0.07.
      Thamel centre hides this behind artificial light; unlit blocks were
      pure black with floating glowing-window rectangles (s71y_night_street).
      Probe first (tools/s71nightprobe.mjs: live hemi 0.34 x 2a3560,
      powerOn true, no loadshedding). Fix: hemi intensity += effNight * 0.55
      and night tint 0x2a3560 -> 0x3e4e82. effNight is 0 through dusk, so
      the s16 dusk verdict is untouched (s71z_dusk_regress confirms).
      Night facades now read as moonlit navy brick with shutters and glowing
      windows, moody not void (s71z_night_street2); Thamel night richer, not
      washed (s71z_night_thamel).
- Verdicts, not bugs: the canyon-dusk sweep frame HOLDS (warm sky, banners,
  canopies, cruisers); market/plaza day frame HOLDS (stupa, pilgrim crowds,
  canopies, wires); the s71x_market_day camera was inside the stall row —
  the engulf trap again, re-shot from road centre. Noon shadowed-road corner
  reads dark but holds detail (s18-measured floors; left alone).
- Carried: pastry case reads as a plain grey slab head-on at 4m (mild);
  tempo side profile slab-like at close range (s10 verdict stands);
  Quaternius ped clothing contrast at distance is weak for some models
  (mild — red-dress reads well); traffic-light head not visible from the
  s71x_traffic_close pose (re-probe before assuming missing).
- Gates: build passes; bughunt re-run after the daynight change.
- Traffic-light carry RESOLVED as a harness pose error: poles sit at
  (rx+6.2, rz+6.2) for road lines rx/rz — the s71x pose aimed at the wrong
  corner and caught the heads' BACKS. From the west (s71z_traffic4) the EW
  head reads exactly as the s7 build: dark housing, three recessed visored
  lenses, red active. No code change.

## Session 72 (Dec 2026) — s72 battery judged fresh; the "player fined for
being rammed" bug found and fixed
The s72 code (chai pastry case rebuild, market panel recolor, tempo
side/cowl/lamp work) landed in "More blast" unjudged — shots/ lost with the
old checkout, so every verdict below is from a fresh rerun
(tools/s72judge.mjs: frozen-frame cam + per-shot in-page pose code, s70
present-without-pump rule, s69 stub-pump for ?time lighting).

### Gates
- [x] Build passes.
- [x] bughunt clean after the main.js fix: 0 page/console errors, all
      positions finite, no stuck states across the free-drive sweep.

### Verdicts
- PASTRY CASE GREY SLAB — FIXED, VERIFIED (s72_case_headon 2m head-on,
  s72_case_34). The rebuilt case reads as a glass display volume: steel
  tray/back/lid framing biscuits actually INSIDE the glass, not embedded in
  a solid box. Biscuits are neat identical cubes (sugar-cube look) — mild,
  gameplay-distance acceptable.
- TEMPO SIDE SLAB/FLOATING COWL — FIXED, VERIFIED (s72c_tempo_side_road,
  s72c_tempo_34front). Side now reads white crown + dark window band broken
  by paint pillars + canvas doors + skirted floor + footboard rails to the
  cowl; lamps read as flush pale discs, not punched holes; silhouette clean.
  HARNESS: the parked tempo sits beside the market stall row — footpath-side
  cameras engulf in stall props (twice). Shoot from the road side, and
  placeAt the player away (the avatar walked into the first 3/4 frame).
- MARKET PANEL CAMO — FIXED, VERIFIED (s72_market_row_noon: dusty clay/
  khaki backs, collage intact; s72_market_row_dusk: bulb strings + lit
  signs, moody not void).
- NEW BUG (found via the stray WANTED HUD in shot 1, repro'd 1 in 5 fresh
  loads, tools/s72wanted.mjs): an AI vehicle ramming the STANDING on-foot
  player at spawn charged the PLAYER -30 + 0.3 wanted ("Hey! Watch it!" —
  the penalty is designed for walking into traffic). Fix: on-foot impact
  penalties (vehicle/cow/tempo in main.js) now require the player to be
  moving (> 0.8 m/s); a still player is shoved, not fined (cow branch also
  stopped adding an unexplained crime+toast on foot). VERIFIED 8/8 clean
  fresh loads post-fix, lastCrime stays -996, score 0.
  WATCH: bughunt covers driving collisions; walking-into-traffic still
  penalises (onFootStill gate only).

### Carries
- Ambulance windshield cream squares: s68-deferred stands (atlas/triage
  analysis unchanged; needs a dedicated close-up before touching).
- Ped clothing contrast at distance (mild, s71b) — stands.
- Pastry-case biscuit cubes read as sugar cubes up close (mild).


## Session 73 (this env) — fresh 16-shot sweep; mountains STILL worst
## (satin/cloth), fixed with real CC0 textures + patch snow + contrast
## rebalance; ambulance windshield cream squares ROOT-CAUSED and fixed
Battery: tools/s73_battery.json through tools/s72judge.mjs — street/plaza/
market day, crowd, cow, ambulance 34+front, pastry case, golden street+plaza,
night street+Thamel, aerial high, mtn north eye+closeup, drive.
PASS (hold): Thamel street density (day+night), temple plaza dusk, night
streets, stupa plaza crowd, cow close, paint-shop interior, drive view.
"Hey! Watch it!" toast fired in street_night with score 0 — s72's
standing-player fix holds; the toast is the AI shout, not a fine.

### Verdicts from the sweep
- MOUNTAINS WORST OFFENDER: snowfields = satin (smooth grey-white sheen,
  soft swirls); closeup flanks = glossy plastic sheets with brown smudges;
  from the city = flat white cardboard triangles. Root cause stack:
  elevation-keyed snow painted ONE continuous blanket; s64c had zeroed all
  per-pixel relief on snow; s48's lit/shade wrap compression flattened all
  broad form in the 450-800 m band; the baked normal grid lowpasses every
  sub-10 m feature — ten noise rebuilds plateaued because SUMMED VALUE
  NOISE CANNOT MAKE PHOTOGRAPHIC GRAIN.
- AMBULANCE WINDSHIELD CREAM SQUARES confirmed at 4.8 m (s73_ambu_34 zoom).
- PED CLOTHING UNIFORMITY at 18 m: army of white/blue t-shirts (carry stands).
- INVALID EVIDENCE (rig faults, not game bugs): aerial_high was a fog blob —
  s72judge renders through a THROWAWAY camera, so fog far/uHazeBase (fed
  from the GAME camera height) were silently skipped; market_day engulfed
  a wall (vendors[0] has no group anchor; use market.groups); case_headon
  landed in the paint shop (chai pos was assumed, not anchored); ambu_34's
  empty frame (getWorldPosition before parkAt's matrix update).

### Fixes, each verified
- [x] PATCHY SNOW (ridgefield FIELD_FRAG): two WIDE linear-lattice octaves
      (~55 m arc x 150 m vert + 28 m x 90 m) gate snow coverage 0.30..1.0
      with a mild steep bias — rock masses break the blanket at every
      distance without the s64c sub-pixel aliasing that melted rockThrough.
- [x] SNOW GRAIN: dedicated 26 m-cell linear-lattice normal octave
      (+-2.2 m), gated by snow coverage, faded with far2 — coarse enough to
      survive giant distance (the 13/6 m detH dotted into contour trails,
      s64c), gives the caps texture.
- [x] WRAP COMPRESSION 0.42 -> 0.26 (and snow undo 0.65 -> 0.55): s48's
      flattening killed ALL broad lit/shade form in the closeup band —
      high-frequency fold suppression now belongs to the relief fades
      (detGate far2*0.93 -> *0.78) instead of the lighting.
- [x] FIELD MOSAIC GRAZING GATE: (t,y)-keyed cells stretched into vertical
      watercolor curtains on the closeup apron; fields now fade toward
      terrain albedo below n.y 0.30-0.52.
- [x] REAL CC0 TEXTURES (the step change): Poly Haven rock_06 (diff+nor)
      and snow_02 (diff+nor), 1k jpg in public/textures, tiled in
      FIELD_FRAG — u = t*620 (integer, seamless az wrap), v = world
      metres/16. White 1x1 DataTexture placeholders swap in on load.
      Rock: steep faces only, snow-excluded, gain 1.35, normal k 0.5.
      Snow: cap tone multiplied by real snow grain, normal k 0.9, fades
      with far*0.45. Hardware mips handle distance. CREDITS.md updated.
      v1 LESSON (kept in code comments): cliff_side's fine strata at
      6.4 m/tile aliased into rust-brown CORDUROY over every face
      including the gentle apron — swapped to grey fractured rock_06 and
      the steep gate tightened to smoothstep(0.30,0.55).
- [x] AMBULANCE LENSES ON THE WINDSHIELD (root cause, not triage): the
      census found the amber headMat lens slab at z -0.56 — ON the
      windshield plane. addVehicleLights raycasts for the nose surface at
      42% bbox height; on the cab-forward Quaternius body that ray hits
      the WINDSHIELD GLASS first, so both amber slabs mounted on the
      glass and read as cream Post-its (bisect chain: bare clone clean ->
      not driver -> not pod -> not lens slabs -> census caught the z).
      Fix: the headlamp ray marches DOWN (stepping x inward on taper)
      until the hit is on the near-vertical nose face (hz >= zFront-0.45);
      generic guard for any future cab-forward body. Verified: glass
      clean, lamps sit on the nose (s73_ambu2_full re-shot).
- Carried (next session): snow giants still read soft in silhouette at
  city distance (texture helps close/mid; the baked-normal smoothness of
  the big faces is the remaining ceiling); rock texture at mid distance
  reads as soft dark smudge patches (gain already down 1.9->1.35);
  AERIAL POLKA: first VALID game-camera aerial in ~25 sessions shows the
  outer plain as soft olive/tan blobs (voronoi paddy melt at far + 430 m
  mip) — possibly pre-existing, needs term-level probes; ped clothing
  uniformity (s71b carry, stands); golden-hour ?time anchor (0.72 is
  dusk; use ~0.70 for true gold).
- Gates: build passes; bughunt re-run after ridgefield+vehicles changes
  (results in this log's gate lines); story + perf re-run below.
- [x] GATES: build passes; bughunt clean (bad:[], ERRORS none, 128 vehicles,
      all finite); story end-to-end 7/7 chapters, cash 3350, posOk, no
      errors; perf2 desktop 8933 calls / 9.03M tris, phone 2583 / 3.93M
      (desktop +5% calls vs s72, phone +9% — zero geometry added, variance
      band; the 4 texture fetches are shader-side only). perf2 teardown
      crash remains the known non-fatal one.

## Session 74 (this env) — the mountains stop being satin curtains with
## needle crowns: one dead-code bug, three probe-confirmed root causes
Battery: tools/s74_battery.json through tools/s72judge.mjs. FIRST valid
aerials in ~25 sessions (fog now pumped against the GAME camera before the
throwaway render — the s72 fog-blob trap closed). PASS (hold): Thamel street
density day+night, night streets, stupa plaza crowd, market (anchored via
market.groups), cow, chai case (anchored via chaiStop.pos), drive view,
aerial polka (the prior session's ground-tile fix holds — crops clean).
Ped clothing variety visibly better than the s73 sweep (the committed
clothing-pass work was judged here for the first time).

### Verdicts, each root-caused by runtime term-kill probes
- VERTICAL CURTAINS on every giant face (full-height light/dark bands,
  the s73 "snow giants read soft" carry): s73's patchy-snow gate was
  VERTICAL BY CONSTRUCTION (~55 m arc x 150 m vert cells) and its
  rock-through bled dark albedo in those bands. Probe: no_snowpatch
  cleans the face; no_couloir/no_gully/no_scour/no_pat don't.
- RUST-BROWN SMUDGE PATCHES on the foothill band (s73 carry): the rock
  DIFFUSE tint at 250-480 m mips into mud smears (no_rocktex = clean
  faceted green foothills, baseline = smears).
- NEEDLE-SPIKE CROWN on every summit: NOT flutes (apex floor 0.26->0.07
  did nothing), NOT lobes (re-layout to shoulder bumps did nothing),
  NOT facet noise (tip calm did nothing) — silprobe2 + band probes proved
  the tips are clusters of separate cone points AND that the s64 apex
  calm `fade` was computed and NEVER APPLIED (the fl refactor dropped the
  multiplication — every apex-calm tuning since s64 was dead code).
- CONTOUR-TERRACE BANDS on the smoothed faces (revealed once flutes were
  calmed): survive no_snowtex AND no_snowrelief AND baked-det calm —
  they are the baked flute/cone-join creases themselves plus residual
  det grain, rendered soft by the smoothed normals.
- SPECKLE CARPET on the giants' lower faces (closeup): rock_06 at 750 m
  is 7 mm/texel; the mipped residual under the far-fades (which never
  reach 1 there — giants are 400 m+ out from every camera) is pure noise.

### Fixes, each verified by re-shots (s74v_* battery)
- [x] snowPatch rebuilt ISOTROPIC (~42x42 m + ~165x90 m octaves),
      rock-through floor 0.30 -> 0.55 (patches THIN snow, never open to
      full slate), threshold widened 0.28-0.74 -> 0.30-0.60. Curtains gone.
- [x] rockTintK death 160-480 -> 120-320 m (smudges gone; foothills read
      as faceted slopes in every street view).
- [x] `fade` APPLIED to the flute deviations (fl = 1 + fade*(...)).
      This is the one-line fix that three sessions of apex tuning were
      trying to make. Needle crown gone.
- [x] TIP ROUND: parabolic ease-out over each cone's top 15% (zero slope
      at apex) — clustered tips read as domed summits, not congruent
      needle points.
- [x] snowCalm 0.85 -> 0.94 + farCalm (det fades 85% by r 700) — baked
      grain buried under snow and at giant distance; terrace bands
      reduced. Facet structure now belongs to foothills, shader terms
      carry the giants.
- [x] snowTexK far fade 0.45 -> 0.25 (texture grain carries distant caps).
- [x] rockTexK hard distance gate (full inside 300 m, gone by 520 m) —
      speckle carpet gone; near foothill faces keep photographic grain.

### Judged state after fixes (harsh)
mtn_north_eye: massif cluster reads REAL — white giants, dark rock
faces, faceted green foothills, no needles/drapes/smudges. golden_street
backdrop: clean pale peak + green ridge (was the satin drape cone).
CARRY: faint contour-band arcs still visible on the left giant's snow
face (baked flute-join creases; every shader kill survives them — next
lever is geometry: vary flute depth/width per spur or add a 2D rock
texture octave keyed on the BAKED NORMAL, not (t,y)); giant faces read
slightly flat where farCalm buried all grain; foothill apron closeups
still show soft radial-fold "theater curtain" reads at grazing angles.
- Gates: build passes; bughunt clean (bad:[], ERRORS none, 125 vehicles,
  all finite); story end-to-end 7/7 chapters, cash 3350, posOk, no
  errors; perf2 desktop 9315 calls / 9.14M tris, phone 2546 / 3.86M
  (phone slightly BETTER than s73; desktop +4% = variance, zero geometry
  added — all changes are heightfield/shader math).

## Session 75 (this env) — the s74 carries die at term level: scrawl =
## rock diffuse tint, terrace band = paddy-roll creases, curtains = uniform
## drainage, herringbone = flute sawtooth
Battery through tools/s72judge.mjs, term kills through tools/s75_termkill.mjs
(9 kills x 3 cameras), snow kills tools/s75_snowkill.mjs, geometry probes via
node heightAt sampling. Every fix below is term-attributed, not guessed.

### Verdicts, each root-caused
- DARK SCRAWL/SMUDGE STAINS on every foothill face, every view (the s73
  "soft dark smudge" carry, s74's 120-320 m death gate did NOT cure it):
  s75 term kills — norocktint cleans all three cameras, nogul/nopat/nostrat/
  norocknor leave it. It is the rock_06 DIFFUSE tint, mipping into mud marks
  at dist 100-350 m — and its clean window (inside ~120 m) is unreachable:
  no gameplay camera gets within 300 m of these faces (city corner 325 m,
  foothills 400+). Dead weight everywhere it can be seen. REMOVED (tint +
  texture load; normals kept — lighting can't stain).
- PALE CONTOUR BAND + terraced slopes across the foothill rim: NOT shader
  (nobasehaze/noparity leave it). heightAt curvature probe: spikes at
  r 456/504/552/600 — exactly plainH's roll lattice rows (48/150 m LINEAR
  interp, C1 creases). The paddy roll ran at full strength on MOUNTAIN
  FLANKS past r 470: horizontal derivative breaks at 11-22 deg slope jumps.
  Fix: roll fades out over 415-470 (paddy roll belongs on the plain).
- APRAON THEATER CURTAINS at grazing: the apron drainage was 72 uniformly-
  present radial gullies = one regular corrugation. Fix: (1) drainage
  CLIMBS — gullies keyed to local h (carve only where ground rises; flat
  inter-cone apron stays quiet), (2) DROPOUT — ~half absent via
  smooth(0.28,0.52,gd), spacing 72->61, amp 20->16.
- FLAT SATIN GIANTS: farCalm buried all baked form past r 700 and every
  surviving shader term is stripe or dither. Fix: one BROAD slab octave
  (~250 m cells, 17 az x r/240*0.96 radial, +-13 m) surviving farCalm,
  calmed at apex, half-buried under snow. Interp is LINEAR in azimuth /
  SMOOTH in radius (new vnXL): vertical slab-edge creases survive, radial
  creases (contour benches on a cone) cannot.
- Faint contour arcs on giant snow faces (s74 carry): the flute modulating
  fields (sel/mw/sw) were LINEAR-lattice -> crease rows on flanks. Switched
  to smoothstep interp (they only modulate amplitude/phase, never form;
  the gully/spur triangle wave stays linear).
- HERRINGBONE zigzag on the giants' upper snow faces (exposed once the
  tint scrawl died): s75z_nosnowtex proved it BAKED — the flute carving's
  lit/shade, meander-bent into chevrons, no longer masked. Two-part fix:
  (a) apex flute floor 0.07 -> 0.02 (safe now: fade actually applies, tips
  rounded, facet noise calmed — the real needle fixes), (b) GIANT SAWTOOTH
  CALM — flute/facet deviations x 0.6 in the giant band (smooth 560-700 r);
  foothill carving untouched.

### Judged state after fixes (harsh)
mtn_north_eye: PASS — faceted sage foothills, structured giants, no
scrawl/bands/needles. mtn_closeup: chevrons now read as soft natural
fluting; faces carry slab form. oblique_plain: curtains gone, remaining
soft base wash reads as valley haze. golden_street/street views: clean
peak backdrop. Night + drive + aerial regression-checked: hold.
- CARRY: outer plain at 430 m aerial still melts into soft olive blobs
  (voronoi paddy at far mip) — pre-existing, needs term probes; ped
  clothing uniformity (s71b); base-haze band could spread its y ramp if it
  ever sharpens; perf2 teardown crash (known, non-fatal).
- GATES: build passes; bughunt clean (bad:[], ERRORS none, 125 vehicles,
  all finite); story end-to-end 7/7 chapters, cash 3350, posOk, no errors;
  perf2 desktop 9345 calls / 9.03M tris, phone 2593 / 3.93M (variance band,
  zero geometry added — all heightfield/shader edits; one 0.9 MB texture
  load REMOVED).

## Session 76 (this env) — the "base-haze band" carry dies at term level: it
## is the paddy mosaic mipping into a mean-tone stripe, not haze at all
Battery tools/s76_battery.json (10 views), term kills tools/s76_bandkill.mjs
(9 kills x 3 cams) + tools/s76_bandkill2.mjs (5 kills x 2 cams), verify
tools/s76_verify.mjs. Every fix term-attributed.

### Root cause (the s75 carry "base-haze band could spread its y ramp")
The pale stripe with hard edges across plainmid/oblique/eye wide views was
NEVER haze: with the ENTIRE haze mix killed (s76_nohz) the band survives —
albedo. Kill matrix: nofield (mosaic off) CLEAN, noterrace CLEAN,
nohz/nogentle/noparity/nobasehaze/noband/noanchor/noflank/noanti/notint all
LEAVE it. So: the terrace paddy mosaic. The palb palette's mean (R +0.010,
B -0.035 vs foot olive) sits lighter and warmer than the base albedo it
replaces, and the old melt (`1.0 - far * 0.62`) was a HALF melt — at
150-460 m cells blur by mip while strength stays ~50%, so the mosaic
resolves as one flat pale stripe with edges at the terrace ramps. The same
class was the other s75 carry (aerial "plain melts into olive blobs").

### Fix
fieldMelt = smoothstep(150, 460, dist); palette melts toward the LOCAL base
albedo (mix(palb, alb, fieldMelt)) inside the existing fieldK chain —
pattern amplitude AND mean tone converge together, so blurred cells cannot
leave a tone step. One term kills both carries.

### Judged after (harsh)
v_plainmid: hard band GONE, smooth melt, near cells crisp. v_oblique: band
GONE. v_eye: boundary now soft mist (reads as haze — fine). v_aerial: blob
field GONE, plain uniform under haze. v_closeup: byte-for-byte the accepted
s75d state (no regression — the mosaic was already invisible at that range).
- CARRY: oblique/foothill slopes still read soft-satin at 300-700 m
  (pre-existing; drainage structure only reaches upper faces); aerial plain
  featureless beyond the mosaic ring (scattered villages/ponds/roads are an
  expansion ask, not a defect); ped clothing still clusters magenta/purple
  (s71b carry, next).
- GATES: build passes; bughunt clean (bad:[], ERRORS none, 119 vehicles, all
  finite); story end-to-end 7/7, cash 3350, posOk, no errors; perf2 desktop
  9193 calls / 9.10M tris, phone 2771 / 3.96M (variance band, shader-only).

## Session 76b — ped clothing rebalance (the s71b carry)
Crowd re-judge tools/s76_crowd.mjs (18 m / 8 m / plaza-wide). s76c_crowd_18m:
tops now teal / green / white / cream / tan / brick / rose / steel blue, no
adjacent purple pair, foreground pair no longer twins. PASS. (8 m shot was a
plinth closeup — camera framing, not a defect.)

## Session 77 (this env) — fresh-eyes sweep: hair palette; the s74 "contour
## band" carry finally dies by term isolation (with a harness lesson)
Battery tools/s77_fresheyes.mjs (11 views) + corrected re-sweep tools/s77b_resweep.mjs
(dawn/dusk times fixed — 0.05/0.80 are night by design; 0.22-0.26/0.74 are the real
windows), term-kill batteries tools/s77_mtnterms*.mjs, isolation tools/s77_iso.mjs,
verify tools/s77_verify.mjs.

### Verdicts and fixes
- PED HAIR: one plaza frame caught THREE blondes (Female_Dress 0.21,0.16,0.03 and
  Male_Shirt 0.35,0.26,0.06 ship golden hair; 2 of 6 templates). cloneChar/
  cloneCharNamed now tint Hair* with a jet-black..dark-brown palette (s77h verify:
  no blondes, plausible mix). PASS.
- MOUNTAIN GIANTS, left: concentric RIPPLE RINGS under every summit — the s74
  "tip round" parabolic dome has slope 2 at the c=0.85 join vs the cone's slope 1
  (C1 break on a constant-c ring = contour arc; every lobe contributes one).
  Hermite f(w)=-w^3+w^2+w, w=(c-0.85)/0.15: same endpoints, slope 1 at the join,
  0 at apex. Rings gone (s77f crop). Numeric probe: jumps cluster at the old join.
- MOUNTAIN GIANTS, right: TWO BROAD DARK ARCS on the smooth crest face. Kill
  journey: every shader term kill SURVIVED individually — because the probe
  harness RESET the fragment shader on every patch call, so every "stack" only
  ever had its LAST patch active. Fixed with __patchAll (one combined replace set).
  Real bisect: all-killed = CLEAN; h1 clean; h2 arcs; q2 isolates; single-active
  attribution (tools/s77_iso.mjs): ONLY couloir shows them. The s64 rib product
  painted free-floating shadow blobs on smooth crest faces where nothing is
  carved (visualized with a couloir-grayscale probe: 2 isolated tadpole blobs).
  FIX: the bake now stores per-vertex gully depth (aFlute -> vFlute, written by
  heightAt/fluteAt from the winning cone) and the couloir shadow is gated by
  smoothstep(0.03, 0.18, vFlute) — shadows only inside actual carved gullies.
  Arcs GONE (s77h crop); couloir cue survives on carved flanks (s77v2_closeup).
- Also landed (each A/B'd, no regression): snowCalm/broadCalm snow ramps re-keyed
  from the h band smooth(150,205) (a contour-aligned amplitude ramp) to a wide
  r fade smooth(545,700); the four det octaves + facet grain f moved vnL -> vnXL
  (linear radial lattice rows benched cone flanks at constant-r rows — s77_ny_map
  showed the row creases; azimuth facet raggedness kept).

### Judged after (harsh)
mtn_eye: giants clean — no rings, no arcs, no streaks; couloirs only in flutes.
mtn_closeup: flute chevrons read as carving, not stains. golden/street/night/
aerial/oblique/drive: hold at the accepted s76 state; hair fix verified in-crowd.
- CARRY: aerial still reads as a uniform haze disc at 430 m (matches the accepted
  s76 verdict — city intentionally melts; revisit only if the fog model changes);
  giants' faces could still take more slab form at closeup (s75 broad octave is
  subtle at the closest views).
- GATES: build passes; bughunt clean (bad:[], ERRORS none, 127 vehicles, all
  finite); story end-to-end 7/7 chapters, cash 3350, posOk, no errors.

## Session 78 (this env) — the horizon "line" was the mesh rim, not the
## horizon; chevron decorrelation; the traffic light that showed red AND green
Battery tools/s78_fresheyes.mjs (11 views), seam probes tools/s78_horizon.mjs +
tools/s78_hzp.mjs + tools/s78_hzp2.mjs (mag/green dome orientation), mountain
term battery tools/s78_mtnterms.mjs, regression tools/s78_dawndusk.mjs.

### Verdicts and fixes
- MTN_CLOSEUP HORIZON LINE (worst shot of the sweep): a razor-straight
  horizontal boundary where blue sky met a pale band. Kill journey: dome
  fog-mix/dust/cloud kills and the ridge hz kill all LEFT it; pixel profiles
  (pngjs, after fixing a row-flip bug in the first probe) showed sky
  (75,131,190) vs terrain (136,156,171) with a 3px transition. Dome
  magenta/green orientation probe: dome ends EXACTLY at the line, no green
  below — the line is ~8 deg ABOVE the true horizon. Root cause: the
  heightfield RING's outer rim (~2600 m) still carries full-height
  mountains, so past the rim the mesh chops fogged slopes along a perfect
  horizontal circle, and the dome painted full sky above it. Three-part
  fix: (1) DOME fog band now runs smoothstep(0.16, 0.34, vDir.y) — pure fog
  tone through the whole band the rim can cut, washing back to sky by ~20
  deg, the way valley haze swallows far ranges; (2) RIM PARITY — the
  directional tint faded out with hbK (camera height), leaving ~17% tint in
  the fully-hazed tone, so ridge and dome disagreed from the SAME fog
  uniform (hazeTint = mix(hazeTint, uHazeColor, smoothstep(0.80, 0.98, hz)));
  (3) measured post-fix delta across the cut: 1/255 (was 61/255).
- GIANT-FACE CHEVRONS: term battery found NO single kill removes them and
  ALL killed cleans them — stacked dark terms anchored to one flute family.
  Two bake-side fixes: (a) PER-FLUTE MEANDER — mw depended only on (t, r),
  so every gully of a cone bent IN PHASE into congruent chevrons; meander is
  now keyed on the flute index, smoothly blended across flute boundaries
  (keeps the C1 wins of s75/s77). (b) GIANT FLUTE CALM 0.4 -> 0.62 — the
  corrugation itself read as uniform wax-drip bands at 500-900 m; the
  distance couloir cue is shader-side and survives. Also raised the s77
  couloir vFlute gate 0.03/0.18 -> 0.08/0.28: the thin "M" scribbles on
  smooth faces are gone, deep-gully couloirs stay.
- TRAFFIC LIGHT RED+GREEN (s78_golden): the corner pole stacked the NS head
  (3.55 m, red active) directly above the EW head (2.15 m, green active) and
  from oblique views the two ACTIVE lenses read as one broken signal. Dim
  lenses now go desaturated near-black (0.22 hue still read as lit under a
  bright sky); EW head moved to 3.35 m with a 0.85 m lateral offset — two
  separate signal boxes (s78_golden post-fix: one lit lens per head).

### Judged after (harsh)
mtn_closeup: line GONE (sky melts into haze band), chevrons reduced to soft
fluting; the closest faces still read satin between flutes (carry). mtn: left
giant's serpentine scrawl fainter, silhouette hold. street/golden: haze band
above the foothills reads as valley air; signal heads correct. night/dawn/
dusk: hold at the accepted s77 states (dusk at 0.75 matches s77b_dusk's
accepted darkness). aerial: unchanged accepted fog disc.
- CARRY: giant faces could still take more slab/rock form at the closest
  views; aerial haze disc (accepted s76/s77, revisit only with the fog
  model); perf2 teardown crash (known, non-fatal); ped clothing clusters
  (s71b, re-check next fresh sweep).
- GATES: build passes; bughunt clean (bad:[], ERRORS none, 128 vehicles, all
  finite); story end-to-end 7/7 chapters, cash 3350, posOk, no errors;
  perf2 desktop 8971 calls / 9.28M tris, phone 2683 / 3.91M (variance band,
  shader-only edits; traffic light change is transforms only).

## Session 79 (this env) — the mountains were GONE (silent shader death);
## the "mint stripe" was a probe artifact; floating scrub fixed
### Mountain-vanishing regression (worst possible class: silent)
Fresh-eyes sweep on the committed state showed NO mountains at all — flat sand
to a razor horizon. Root cause: the s79 SCRUB KEYING block in the ridge
fragment shader sampled (t2, y2) declared ~130 lines LATER (the s22 face-
wobble terms); GLSL has no hoisting, so the whole fragment program failed to
compile and three.js dropped the ridge draws after one console.error. The
session that wrote the scrub edit died before running gates, so the broken
state was committed. Fix: declarations moved to first use (identical terms).
- GUARD RAIL added: after the first frame, tick() walks renderer.info.programs
  and console.errors any p.diagnostics (compile failure) for ~600 frames — a
  dead material can now never pass a gate/sweep silently.
- Also fixed: roughness set on a MeshLambertMaterial (outer annulus) —
  warning noise on every boot.
- heightAt now exported on window.__game for probes.

### The "pale stripe across the range base" (s79 carry) — PROBE ARTIFACT
Every detached-camera sweep (incl. s76-s78 verdict batteries) renders with
uHazeAnchor/uHazeBase/fog tuned for the LIVE game camera; from a detached pose
the haze profile shifts and paints a fake fluorescent mint band at the toe.
Term batteries (albedo kills, valley-haze kills, toe kills) all left it;
hiding the ridge mesh removed it; matching the uniforms to the detached pose
(replicating main.js's farT/edgeK formulas per pose) removes it; LIVE camera
views never had it. Verdict: not game content. The stripe verdicts in the
s79_mtnterms notes (nofield attribution) were chasing this ghost.
- tools/s79_fresheyes.mjs now sets matched uniforms per pose — future sweeps
  judge the real render. Battery scripts s79c/s79h/s79m/o/q/s left as
  evidence of the null results.

### Closeup "serpentine scribbles" (s78 carry) — pose aliasing, not content
The dark meandering lines on the s79_mtn_closeup face survive EVERY shader
kill (det/couloir/scour/strata/snowtex/snownor), every carve-profile change,
the apron-drainage kill, and the mesh-det kill — pixel-identical throughout —
but VANISH when the camera moves 40 m (s79u_shiftx). They are a view-dependent
aliasing of the probe pose (0,220,-500), which sits INSIDE the heightfield
ring — unreachable in gameplay (clamped at 244). At real gameplay distances
(s79l_street_day / edge_day) the range reads clean. Carry CLOSED.

### Judged with matched uniforms (harsh)
street_day: clean valley read — tan plain, green fluted front, hazed snow
giants; no band. edge_day: the real player-facing view, passes. high_day:
paddy mosaic cells read slightly hard-edged from 120 m (minor, carry).
street_dusk: black silhouette masses against star sky, acceptable. Remaining
carry: the two flanking giants still read as near-mirror cones (shape
variety), and close faces are satin between flutes — both only visible from
out-of-bounds probes now; revisit only with a real in-bounds closeup rig.

### Floating scrub (real bug, fixed)
A big olive clump hovered ~0.5 m over the ring road at the golden city edge.
Two causes: (1) main scrub scatter placed at (cos a, sin a) but sampled
heightAt(a) — ridgefield az convention is (sin, cos), so past r=336 every
clump read the MIRRORED azimuth's paddy roll (±3.5 m wrong ground); (2) the
jittered clump geometry's lowest vertex varies -0.43..-1.04 while placement
sunk a fixed fraction, so shallow-bottomed clumps floated regardless.
Fixes: sample heightAt(PI/2 - a, r); normalise geometry floor to exactly
-0.5 and sink half the squashed height (4% tuck); inward jitter clamped to
WORLD.half+4 so clumps can't land on city streets.
- GATES: build passes; bughunt clean (bad:[], ERRORS none, 130 vehicles, all
  finite); story end-to-end 7/7 chapters, cash 3350, posOk, no errors.

## Session 80 (this env) — the "meringue giants": five root causes found,
## each fixed at term level; front-lit noon giant still carries
### Fresh sweep (tools/s80_fresheyes.mjs, 13 views) — verdict
Street-level district all holds (street/golden/market/crowd/night/drive pass at
the accepted states; crowd clothing reads varied, s71b carry CLOSED). The worst
remaining element is the one the s78 carry predicted: the flanking giants read
as SATIN MERINGUE CONES — perfect triangle silhouettes, uniform white above a
dead-straight snowline, zero internal structure — visible from REAL gameplay
views (s80_mtn/golden/stupa/drive), not just out-of-bounds probes. Reopened.
### Root causes (each isolated before fixing; all in src/ridgefield.js)
- COULOIRS WERE SILENTLY OFF ON GIANTS: the s78 giantK corrugation calm was
  baked INTO the stored gully signal (winFlute = fade*giantK*gully), so every
  giant's vFlute was x0.38 and the couloir gate smoothstep(0.08,0.28,vFlute)
  collapsed to near-zero coverage past r 560. s78's note always meant the
  stripes to stay "independent of baked amplitude". Store is now fade*gully.
- SNOWLINE DITHER MELTED TO ZERO AT RANGE: line wander x(1-far) drew a
  perfectly straight contour across every cap (a 600 px dead-straight edge in
  the s80 crop). The s46 aliasing that melt targeted was ~35 m az x 6 m cells;
  these octaves are 45-95 m vertical (10-20 px at giant distance) and cannot
  alias. Melt softened to (1 - far*0.5).
- SNOW WRAP WAS THE ROCK WRAP: snow reused the 0.28-offset wrap (compressed by
  far2, then 55% un-compressed) — measured ~20% post-tonemap lit/shade flank
  difference at noon, so caps read as ONE poured sheet regardless of
  orientation. Snow now has its own tight wrap clamp((ndl+0.10)/1.10) with
  ambient fill untouched: flank ratio ~1.9, which is what draws the face
  boundary on real peaks.
- STEEP-GATE BLINDNESS (the systemic one): steep = 1-n.y, and the giants'
  35-40 deg flanks measure 0.15-0.35 — BELOW the 0.28-0.52 gates that switch
  on strata, couloir steep components and rock relief. Every structure term
  was silently OFF on the giant band while the steeper foothill front kept
  them. New radius-keyed giantBand (r 600-720) re-calibrates those gates to
  smoothstep(0.14,0.30,steep) for giants only.
- ROCK-SIDE WASH: wrap midtone compression 0.26 -> 0.12 (s73 already found
  0.26 flattened broad form at 450-800 m) and strata below the snow zone at
  0.9 strength (0.55 was invisible through the accepted ~70% haze).
### Judged after (harsh, pixel-diffed between iterations)
Side-lit giants: clear face boundary + gully shadow seams (s80b_stupa right
giant went from white egg to shadow-streaked face). Snowlines wander. Couloir
bands fire on giants again. Front-lit NOON giant (s80_mtn left cone) improved
least — at ~75% haze with sun behind camera it still reads soft; carry stays,
needs either deeper pre-haze contrast or silhouette work, not more melts.
Aerial disc + dawn/dusk (s78_dawndusk) unchanged from accepted states.
### Gates
Build passes; bughunt clean (bad:[], ERRORS none, 129 vehicles finite); story
7/7 chapters, Rs 3350, posOk, no errors. Shader-only edits, transforms
untouched. New tools: s80_fresheyes.mjs, s80_ab.mjs, s80_pngdiff.mjs.
- CARRY: front-lit noon giant still satin-soft (the ONLY view where it does);
  giant silhouettes are still single clean triangles (lobes near-coincident);
  golden-hour street read is dull-brown rather than warm (lighting, not ridge);
  stray magenta streak on the clinic facade top (s80_golden, looks like a
  stretched sign quad) — repro needed.

## Session 81 (this env) — golden-hour carry + the magenta streak
### Streak: CLOSED
- s80_golden's "stray magenta streak" = a neon TRIM strip (0xe040fb, generic
  block builder) on a facade 28 m out, sliced by a nearer roofline into a
  floating bar. Root cause: trims rode the same `glow` dial as painted signs,
  so at golden hour (nightFactor ~0.26-0.35) they rendered at 66% neon on an
  UNLIT MeshBasic against a still-bright sky. Trims now key their own
  smoothstep(nightFactor, 0.55, 0.95) — dark glass until genuinely dark.
  Verified: brightest streak pixel went (230,50,210) -> (86,18,105).
### Golden hour: judged three times, third state accepted
- v1 (deeper amber curve + hemi trim 0.45): warmer but washed.
- v2 (trim 0.6 + warm hemi colour): DARKER not warmer — in a north-looking
  street the visible facades face away from the western sun, so cutting
  ambient just dims the canyon. Warmth for non-sun-facing faces must ride
  the ambient COLOUR (0xe8a268 @ 0.8 x sunWarmth), not intensity.
- v3 (+ low-sun luminance lift: sun x(1+0.35 sunWarmth), hemi x(1-0.35)
  (1+0.35), fog amber keyed max(sunsetAmt, 0.9 sunWarmth) @ 0.42): street
  reads golden — cream facades, dusty haze, luminous road. Noon untouched
  (all keyed to sunWarmth). Night/day/aerial re-shot, no regression.
### The big one: a TDZ bug that silently killed half of step()
- The first draft of the sun-intensity lift sat ABOVE the sunWarmth
  declaration: `ReferenceError: Cannot access 's' before initialization`
  EVERY frame, swallowed by tick()'s 3-shot try/catch (pageerror channel
  silent!), so everything after dayNight.update in step() — vehicle light
  dials, neon/sign/flag/lamp dials, story, missions — never ran. Two full
  sweep rounds were judged on a corpse (that's why v2 "read grey").
- Found via the console channel, not pageerror: tools/s81_tickerr.mjs
  listens for 'tick error:'. bughunt ALREADY captures console errors
  (tools/bughunt.mjs line 11) — it would have caught this; it simply
  predates the bug. Keep listening on BOTH channels in every gate.
### Gates
Build passes; bughunt bad:[] ERRORS none; story 7/7 chapters, Rs 3350,
posOk, no errors. Tools added: s81_streakprobe, s81_tickerr.
### CARRY (unchanged from s80): front-lit noon giant satin-soft; giant
silhouettes still single clean triangles. That's the next reopened item.

## Session 81b — giant silhouette carry: CLOSED (structure, not shader)
The s80 carry said "deeper pre-haze contrast or silhouette work". Silhouette
work was the structural half and it held:
- CONCAVE GIANT PROFILE (src/ridgefield.js peakField): cr was linear in c —
  every cone's front view was one straight-sided triangle regardless of
  flutes/lobes. Profile exponent now keys to base size (base 170->320:
  k 1.00->1.31), so ONLY giants bend: sagging lower apron, steep shoulder
  into the summit, the c=0.5 point drops to 0.44-0.39 — the wide-footed
  mass read that says "huge". Flute/fade/amp gates stay on raw c; the s74
  tip dome + s77 C1 join ride the bent cc so the join stays crease-free.
- LOBES BREAK THE SKYLINE: lateral offset 2.1 -> 2.6 half-widths, heights
  0.26+0.44 -> 0.32+0.46 (s74 kept the wide flank footprints, so no needle
  crown regression). s80_mtn right giant now carries a shoulder horn beside
  the main crest — a massif, not a cone.
- CRISP SNOWLINE: transition 22 m -> 14 m (was reading as an airbrushed
  gradient), dither wander kept at range (melt 0.5 -> 0.35, amp 24 -> 30):
  hard but crooked, never a straight contour. Broad gully shade widened/
  strengthened (gate 0.06-0.32, mix 0.60).
- REMAINING (new carry, honest): the front-lit NOON ROCK BODY below the
  snowline still reads smooth-pale — strata/relief exist but frontal noon
  light + ~70% haze flattens them. Side-lit and golden views are fine.
  If reopened: attack pre-haze albedo structure on the rock body (strata
  contrast keyed to sun elevation), not more silhouette work.
### Gates
Build passes; bughunt bad:[] ERRORS none; story 7/7, Rs 3350, posOk.
Regression sweep clean: aerial, golden street, day street, night, drive,
stupa — no change outside the intended band.

## Session 82 (this env) — the smooth-pale noon rock body: three root causes,
## each term-isolated before fixing
### The s81b carry, judged with evidence
Fresh sweep (tools/s82_fresheyes.mjs, 10 views) confirmed the carry: the
front-lit noon giant's rock body read as smooth pale cloth — s82_stupa (a real
gameplay camera) showed a uniform pale-grey sheet under the right giant's cap.
### Root causes (s82_probe2 + gate visualizations, not eyeballing)
- OCCLUSION GEOMETRY: from every street camera the foothill front hides the
  giants below ~140 m — the only visible rock body is the 130-172 m strip,
  exactly where the s70 absolute-elevation strata gates (melt 148-185,
  strength fade 130->175) buried it, the rock tint died at 145 (s82_yElev),
  and rock_06 texture dies past 520 m (s74). The strip carried ZERO structure
  terms; nothing downstream of "strata exist" could show them.
- NOISE-GATE BLINDNESS ON GIANTS: smoothstep(0.52,0.80,strat) fired ~0 on the
  giant band's (t,y) rows (s82_v_stratNoise: raw gate dead on the bodies,
  alive on the mid-band) — so even s80's "full strength" was strength times
  nothing. A deepened multiplier (probe2 deepstrat) moved sd 10.08 -> 10.17:
  proof the coverage, not the contrast, was the constraint.
- NOON GULLY FLATNESS ON BARE ROCK: at noon every baked normal on a front-lit
  face points at the camera-sun (wrap ~1), so carved gullies read as flat as
  the spur beside them. The snow side got broad gully shade in s80; rock kept
  none. s82_ab measured the strip's sd ~13.4 BOTH before and after the strata
  re-key alone — banding survives ~70% haze as texture, not form.
### Fixes (all src/ridgefield.js, shader-only)
- Strata re-keyed to SNOW COVERAGE: stratK recomputed after snowK exists,
  gate (1 - snowK*0.85) replaces both elevation gates — bands bold on rock
  right up to the snowline, buried under continuous snow (what s70's verdict
  actually meant). Giant-band threshold relax smoothstep(0.52,0.80) ->
  mix(.., smoothstep(0.40,0.70), giantBand). Strength holds s80's 0.9 and
  gains the carry's sun-elevation key: noonK = mix(1, 1.30,
  smoothstep(0.45,0.75,uSunDir.y)).
- Rock tint reaches the giants: the 105-145 elevation kill now extends to
  165-200 on giantBand only, so the visible strip is slate, not the pale
  'high' albedo; continuous snow still paints over it via snowK.
- ROCK GULLY SHADE: rockGully = smoothstep(0.10,0.30,vFlute) * (1-far*0.3),
  ambient-only cold tint (0.58,0.64,0.80) at 0.7 on (1-snowK) — the rock-side
  twin of s80's snow gully shade, anchored to real carved gullies.
### Measured + judged after
Body strip: mean 143.1 -> 137.5, sd 13.45 -> 14.19; giant apron band
sd 10.52 -> 13.25 (+26%). Visually: the game-camera left giant went from a
uniform pale sheet to slate with vertical gully structure; the raised camera
(s82_mtn_noon_crop) shows crisp snowline, banded slate apron, no regression
at golden (warm street holds), night, aerial, drive, stupa.
### Gates
Build passes; bughunt bad:[] ERRORS none (131 vehicles finite); story 7/7
chapters, Rs 3350, posOk. One silent-shader-death trap hit on the way
(duplicate float stratK declaration after moving the block — mountains
vanished exactly as s79 documented; caught by the same-session sweep).
### CARRY
- The visible strip is narrow by construction (foothill occlusion); the
  noon body is now structured but still soft at 600-800 m — further gains
  need either broader-scale structure (buttress shading, 50-150 m) or less
  haze on the giant band, not finer texture.
- Golden-hour giant at the street end still reads grey-pale (lighting
  regime, not ridge terms).

## Session 83 (this env) — HEAD had a DEAD RIDGE SHADER; the golden-hour giant carry closed
### First: the biggest regression in the repo's history was sitting in HEAD
Every s83_* evidence tool from the lost prior session rendered, but every
frame logged `Fragment shader is not compiled` — and s83_noon_street showed a
FLAT SAND HORIZON, no mountains at all. Root cause: the prior session began
the s82 carry's "buttress shading" in src/ridgefield.js (vertex varying,
attribute aButt, SP bake, fragment buttK block — all complete) but left
`varying float vButt;` undeclared in the FRAGMENT shader. The ShaderMaterial
failed to compile, the range was gone, and `npm run build` cannot see GLSL so
the gate that "passes" said nothing. s79 documented this exact death class;
it shipped anyway. LESSON (extends the s81 tick-error rule): the shader-error
channel must be listened to on EVERY gate, not just when mountains are the
subject — bughunt DOES capture console errors and would flag it; it simply
wasn't run after the breaking commit. One-line fix (declare the varying);
the buttress term now actually renders for the first time.
### The carry: golden-hour giant grey-pale — root-caused with the lost session's probes
Ran s83_west2 (haze decomposition) fresh: preHaze body cold, tint cold,
noAlpenglow a no-op. Live uniform dump + CPU-side term math disagreed with
the rendered pixels until a channel probe (tools/tmp/s83_channels) exposed
the trap: SCREEN-SPACE averages of patched channels pass through the
golden-hour POST GRADE — a flat 0.5 grey measures (131,80,65) — so term
algebra from screenshots is invalid; only A/B frames and raw uniforms count.
- The game's "Golden hour" LABEL BAND (time 0.70) sits at sun ~25 deg
  (sy 0.426). Every warm key the ridge had was keyed BELOW that: lowSun
  smoothstep(0.45,0.08) = 0.01 (inert), glowK window *2.0 = 0.15 (inert),
  fog amber key sunWarmth*0.9 @0.42 = 9% (fog still [115,130,156]).
  The street reads golden off DIRECT sun; the backlit giants live on
  ambient + haze tint and both stayed blue. west2's real-giant (112,116,137)
  decomposed to ~25% haze over a cold body — the "65% melt" the earlier
  sessions assumed was wrong; the BODY and the TINT both needed warming.
- Fixes, all keyed to the band, all noon-zero: (1) ridge FS: new
  `goldenK = smoothstep(0.60, 0.25, uSunDir.y) * uDayK`; warmLean goes full
  amber on max(lowSun, goldenK); the s48 anti-sun BLUE tint retires there
  (* (1-goldenK)). (2) sky.js ridge ambient: the dust lerp target becomes
  the city hemi's own amber-cream endpoint (0.91,0.64,0.41) at ambWarm*1.6
  (dump before: [0.415,0.432,0.461] blue-dominant). (3) glowK window 2.0 ->
  1.5 so alpenglow runs the whole label arc. (4) daynight fogWarm
  sunWarmth*0.9 -> *1.35 (the veil the giants actually melt into).
### Judged after (harsh)
Gold west: grey-paper cones -> warm mauve-dust massifs with visible strata
banding and a coherent dusk veil. Gold north: street-end giants went
cream-tan, canyon haze matches the golden street. Noon (street, body crop,
aerial), night, dawn, rain: pixel-identical regimes, re-shot and accepted —
goldenK is 0 at noon, uDayK/effNight kill it at night; dawn (0.25) reads
warm-brown sunrise with no stars (s24's de-nighting holds).
### Harness traps this session
(1) The GLSL gate: a commit can pass `npm run build` and still render NOTHING.
(2) Running two Playwright gates concurrently starved the box — screenshots
timed out at 30s and one gate killed the other at its time limit; run gates
SEQUENTIALLY. (3) tools/sweep.mjs had fed HOURS (21.5, 17.8) into
dayNight.time (a 0-1 fraction that wraps %1) since it was written — every
pose landed at an arbitrary time of day (the "night aerial" that started this
investigation). Fixed to t/24; re-ran: dusk pose now actually dusk, aerial
actually day. Fixed: 1280x720 screenshot hangs under CPU starvation are
contention, not code.
### Gates
Build passes; bughunt bad:[] ERRORS none (130 vehicles finite); story 7/7
chapters, Rs 3350, posOk. Tools: tmp/s83_{shadererr,unifdump,horiz,
termprobe,channels,bodyprobe,timeset,regress2}.mjs.
### CARRY
- Noon giant body still satin-soft at 600-800 m (s82 carry, unchanged; the
  buttress term now compiles and renders — judge it fresh before touching it).
- The buttress read: JUDGED this session (tools/tmp/s83_buttab.mjs, buttK*0
  vs real, noon street + raised crop). Verdict: SUB-PERCEPTUAL at gameplay
  distance — the A/B frames differ only in a faint warm shift on the giant
  flanks; it neither stains nor reads as lit faces. Harmless to keep, but the
  s82 "buttress shading" hope is spent; the noon satin carry needs the other
  route (less haze on the giant band or broader pre-haze contrast), not more
  of this term.
- Purple trim bar on the Chitwan Medicals facade (gold_north) maxes at
  rgb(108,46,110) — s81's accepted muted state, but it still reads as a
  floating bar where a roofline slices it; a geometry fix (tie trim ends to
  facade edges), not a colour one.
- Golden dusk street (s83fix_street_dusk, time 0.742) reads warm but the
  ROAD is near-black; if reopened, it's road albedo under low sun, not haze.

## Session 84 (this env) — the lost s84 session's work audited; the "satin giants" root-caused at MASK level and re-structured
### First: HEAD carried a whole unverified session
The repo opened with s84-era edits already in the files (ridge geo-banding +
bandK cap, the neon-trim snap in city.js, the sweep drift fixes) and NO
session log — the same lost-session state that produced s83's dead shader.
This time the shader gate came FIRST: build passes, s83_shadererr clean
(0 GLSL errors), bughunt bad:[] ERRORS none. The carried code was sound —
but its TARGET (the satin carry) was not closed, and nothing could say so,
because no shot had ever been taken.
### The noon satin carry died at the TERM level, three roots stacked
Mask census (tools/tmp/s84_mask.mjs — render the term itself as grayscale,
one seed, one page): m_couloir near-BLACK across the giant band; m_rib
firing broadly at the right scale; m_flute white on the foothills, ~0 on
the giants. So the stripe system ("the single strongest real-mountain cue",
s64) was gated OFF exactly where the satin read lives: the s78 giantK
corrugation calm shrank the baked vFlute signal below the
smoothstep(0.08,0.28) gate (s80 restored the STORE, not the magnitude).
Then the numbers: the giant region measured mean 215 / sd 8 — a flat
near-white field — and SIX rounds of term-level A/B (geo band ±32% chroma,
dark albedo 0.155, bandK 0.85->0.68, hard-thresholded couloir shadows)
each moved it less than 3 points. Two further masks nailed why:
m_snowk showed the street-facing giant flanks are ROCK (snowK≈0 — only the
caps hold snow, so snow-side striping can never structure them), and
m_hz showed the region sits at ~85%+ haze — only near-1.0 pre-haze terms
survive (why the 0/1-thresholded m_rib read while its softened product did
not). And the noon light terms sum to ~4x, so even albedo 0.155 still
rendered near-white pre-haze; rock, snow and hazeTint all converge on
white and NOTHING can contrast against it.
### The fix set (all in ridgefield.js, all giant-band gated, foothills keep
### the accepted front)
(1) ROCK BODY DARKENED to gneiss values (0.090,0.096,0.110) on the giant
band — the ONLY lever that measurably moved pixels (sd 8->13); the s20
"storm-cloud" fear was low-haze-era; through 70% haze dark rock melts to
exactly the mid-tone that carries structure. (2) geologic banding re-keyed
to warm/cool chroma on that dark body (luminance bands die in the grade).
(3) couloir + gullyShade vFlute gates RELAX on the giant band
(0.02-0.10 / 0.02-0.14) and the cores boost to full (s78's own design note
said the shader stripes are supposed to carry the giants). (4) NEW rockRib:
the hard rib field paints a cold shade on bare rock too — half the visible
giant area is rock, which snow-only terms can't touch. (5) bandK far cap
0.85 -> 0.68 (the lost session's 0.85 cap measured zero visible change).
VERDICT after re-shoot (s84b/s84c/s84d): noon street + crop show banded
rock faces, rib shadows on the caps, striated flutes — the meringue read
is gone; residual: the mid-band mounds still read soft (foothill front,
accepted), and the gold_body closeup reads dark (probe pose mid-air;
street-level gold held). NOT claiming the carry 100% closed — claiming
"white satin cones" -> "structured dark massifs", verified across noon,
gold, dusk, night, rain, aerial.
### The dusk carry CLOSED as harness error, and THREE trap classes logged
s83's "golden dusk road near-black" could not be reproduced at the true
pinned time: at 0.745 the street reads warm with glowing windows and a
legible dark-brown road (s84b_dusk_street). s83's frame was clock-drifted.
Traps, all fixed in tools: (1) the evidence tool never paused — cycle is
150 s, ~10 s of runtime drifts a pose 40+ game-minutes into night
(s84_mtn). (2) Pausing BEFORE the first update freezes _night/sunHeight at
constructor defaults — the pose renders DAY light with any label
(s84c: "Day" at 0.742). (3) sweep.mjs pinned time and paused in ONE
synchronous evaluate, so no update() ever ran at the pinned time — stale
lighting everywhere (fixed: pin, wait 400 ms, then pause). s84_mtn's
correct order: pump warm-up -> pin time -> pump a few frames -> freeze.
### Harness meta-lesson (extends s81/s83)
Every "no visible change" A/B here was REAL data: in a pipeline where
light x haze x grade stack to ~4x/0.15, intuition about which term should
move pixels is wrong ~always. Masks (render the term as grayscale) and
numeric region stats are the only valid evidence; single-run A/B only —
the ridge re-seeds per page load, and this session's first snow/rock map
was measured on a DIFFERENT mountain than the one being edited.
### Gates
Build passes; shader gate 0 errors; bughunt bad:[] ERRORS none (126
vehicles finite); sweep all regimes correct labels after the harness fix
(126-131 vehicles, ERRORS none). Tools: tmp/s84_{ab,fixab,mask,h,fs}.mjs,
s84_mtn.mjs (paused, pump-ordered), sweep.mjs (pin/fix/pause).
### CARRY
- Mid-band mounds (foothill front, r 430-600) still soft-sage drapery —
  accepted front per s79, but the new dark giants make the contrast gap
  visible; judge fresh before touching.
- gold_body closeup (probe cam 25 m up at -520) reads charcoal-dark; if
  any gameplay-reachable view shows it, warm the goldenK body key; the
  street-level gold views held.
- The purple trim bar now ties to the shopfront header line (s84b gold
  shots); muted colour per s81 accepted. Roofline-accent trims (h-0.28)
  not re-judged this session.

## Session 85 (this env) — the s84 carries audited; the "sage cloth front"
## root-caused at GATE level and re-keyed
### First: another unverified carried session, again rendered fine
HEAD held s85-marked shader edits (scrub curtain-break segmentation, cone
tone picks) + tools with NO session log. Shader gate first (0 GLSL errors),
bughunt bad:[] — the code was sound; the carries could now be judged fresh.
### The three s84 CARRY items, judged fresh (tools/s85_carries.mjs)
- Roofline trims (carry 3): CLOSED. Eye-level census in all four directions
  (trim_n1/n2/e1/w1): trims tie to the shopfront header line, muted purple
  per s81; no floating-bar artifact at any eye-level heading.
- gold_body charcoal closeup (carry 2): CLOSED as not gameplay-reachable.
  The probe pose (cam 25 m up at z=-520, 300+ m out) sits mid-air inside the
  haze field — nothing a player camera can reach; street-level gold views
  (s85_gold_street/streetend) held. No shader change made.
- Mid-band mounds (carry 1): the session's work. Confirmed: pale-sage
  drapery with curtain pleats, the weakest large region in the frame.
### Front-band census (tools/tmp/s85_mask.mjs — the lost session's tool, now run)
m_alb 74/10.5 — the front's albedo itself carries a crisp PALE STRIPE across
the range base (s79's terrace mosaic, unmelted at 130-300 m) plus
still-congruent vertical curtains. Final render mean 137: noon light lifts
the dark olive albedo ~1.85x into pastel. Street frame decomposition:
front 139.2/10.2 rgb(131,152,135) vs giant bodies 117/28.5 rgb(96,117,138)
— the front rendered BRIGHTER than the s84 dark giants (inverted depth) and
near-flat (sd 10.2 vs 28.5).
### Three rounds of term-isolated A/B (tools/tmp/s85_ab{,2,3}.mjs, one seed,
### street + closeup poses, pngjs region stats)
- Round 1: terraceMelt (110,240)->(60,140) kills the base stripe at range;
  foot/mid albedo deepened ~11% (0.372/0.318 -> 0.330/0.284, G trimmed) —
  front 139->133, inversion gap 24->16 pts. Gully strength 0.7->0.85 alone:
  +1 sd. Round 2 (buttK front leg 0.55): SUB-PERCEPTUAL again (s83's
  verdict repeats) — not taken.
- Round 3 root cause: the front's baked vFlute measures 0.12 +- 0.075
  (m_vflute), so the s82 rockGully gate smoothstep(0.10,0.30) fired at ~3%
  strength almost everywhere — soft partial pleats ARE the cloth. Front band
  (r 400-600) re-keys to that real distribution with a HARD transition
  (smoothstep(0.13,0.19)), giants keep the accepted gate. sd 9.8 -> 11.9
  street with discrete dark ravines; closeup folds break up.
- Honest-term note: an alb warm-spur lift drafted with round 3 was INERT
  (alb is consumed into col before the line ran; only snowRock reads alb
  later) — the A/B gain it "measured" came from the gate alone. Deleted;
  dead terms don't ship.
### After (harsh)
s85reg sweep at the mountain street cam (tools/tmp/s85_regimes.mjs; note the
MAIN tools/sweep.mjs street poses stand inside city blocks — z=-60 is not on
the 46 m road grid — usable for label checks only; its framings predate this
session and were never judged): front 122.1/17.3 rgb(129,135,102) — sd
+70%, the sage cast gone (G-R gap 21 -> 6), depth gap 24 -> 20 pts with
giant bodies also darker on this seed. Gold warm banding holds; dusk
silhouettes + stars; night correct; rain muted-grey correct. Residual: the
front still sits ~20 pts brighter than giant rock bodies (sunlit green
front vs hazed dark giants — physically defensible); mid-band closeup folds
improved but still smoother than real foothills. Harness trap (again,
s84c #2): pinning dayNight.time while __setPaused(true) renders the pose at
stale light — the first s85reg run shot gold identical to noon; pose must
un-pause, pin, pump, re-pause.
### Gates
Build passes; shader gate 0 errors; bughunt run post-fix. Tools:
tools/s85_carries.mjs, tools/tmp/s85_{mask,ab,ab2,ab3,rstats,regimes}.mjs.
### CARRY
- tools/sweep.mjs street poses need re-anchoring to the road grid (z=-46,
  not -60) before its framings can be judged; labels-only use until then.
- Front ~20 pts brighter than giant rock bodies; judge fresh at gold/dusk
  before touching — haze parity terms own part of that gap.
- Mid-band closeup: folds now discrete but still smooth between gullies;
  the rock texture route (rockTexK steep gate excludes gentle fronts) is
  the untried lever if the cloth read returns.

## Session 87 (this env) — the dead s86 harness finished; both s85 mountain carries closed with evidence
### The s86 sweep rebuild had THREE bugs; none ever produced a judged frame
HEAD held the s86 harness rewrite (re-anchored poses, 600-frame convergence
pump, bounded screenshots) with probe tools but NO log and NO verified run —
the first run was killed at a 10 min background cap (600 visible frames under
software GL at ~1-2 s/frame = 15 min PER POSE). Fixes, in discovery order:
(1) NAVY CANVAS: after the freeze, rAF is manual — no visible frame was ever
drawn; every draw was render-stubbed, so screenshots captured the initial
clear (HUD-only flat blue). tick() still calls post.composer.render() while
paused: pump 2 VISIBLE frames after __setPaused(true). (2) DEAD TIME PIN: the
pose evaluate destructured [px,pz,h,rn] but assigned g.dayNight.time =
time / 24 — the NODE-scope `time` referenced inside the browser: silent
ReferenceError per pose (caught into errors[]), every s86 pose rendered at
drift clock. Now bound as tm, and the pin is READ BACK per pose (want =
time/24 %1, |Δ|>0.01 -> "PIN DEAD" in ERRORS — a dead pin can never pass
silently again). (3) HIDDEN PUMPS: pump with renderer.render stubbed (the
s86_regimes trick) — the boom lerp and dayNight live in update(), not
render(). Pose cost dropped from ~15 min to seconds; full 11-pose sweep in
~5 min including boot.
### The dead aerial pose, and the fog/haze override that made mountain cams judgeable
canyon_aerial was literally a copy of the street_day_north row — placeAt only
moves the player; an "aerial" name on a street shot. Added optional pose
field: direct camera pos + lookAt applied AFTER the freeze (paused step()
never touches the camera), with fog and uHazeAnchor/uHazeBase overrides and
per-pose resets saved at boot (overrides can't leak). Key discovery:
s85reg's anchor-0 aerial rendered 80% flat blue — anchor 0 means FULL
distance haze at ~600 m; cancelling the cam-to-ridge distance (anchor 520 /
base 30 aerial, 183 closeup) renders judgeable structure. The sweep now
carries a real canyon_aerial AND midband_closeup (the s85_ab cams) so every
future sweep judges the mountains too.
### Gates after the harness rebuild (first verified sweep frames since s85)
11 poses, ERRORS none, pins verified; harsh pass on the frames: street day
dense wall-to-wall with signboards/wires/rigged peds (not toys); morning
long shadows + traffic light; plaza stalls/police/flags; dusk warm windows
dark road; night legible, not too dark; rain muted-correct. Residual noted:
day_north mid-distance washes white toward the vanish point (haze pocket +
beacon glow) — judged acceptable at street level, re-judge if it worsens.
bughunt bad:[] ERRORS none (129 vehicles, all finite). Build passes.
### Carry 2 CLOSED: front-vs-giant brightness at pinned gold/dusk
s85reg re-shot at the pinned cams (its own harness was sound): gold front
89.4/16.1 rgb(105,95,69) vs giants 87.0/25.1 rgb(87,85,89) — the ~20 pt
inversion gap is GONE on this seed (2.4 pts, front warm-chroma, giants cool
+ MORE structured: sd 25 vs 16). Dusk front 23.2/4.6 vs giants 27.9/19.3 —
silhouette-correct (giants carry the dusk frame). No shader change taken;
the "haze parity owns part of the gap" suspicion is moot at these numbers.
### Carry 3 CLOSED as physically inert: the rockTexK front lever, tried
s85's untried route: let uRockNor fracture normals reach the gentle front.
Three one-seed A/Bs (tools/tmp/s87_rocktex.mjs, pngjs region stats):
0.08-0.28 window at 0.5/1.0 strength — ZERO pixel movement (sd identical to
0.1). Coverage mask (paint rockTexK red, anchored at the col lighting line —
col is born at 1275, AFTER rockTexK at 1229): with a 0.02-0.12 window the
mask paints the ENTIRE front band red — gate coverage was never the problem.
Real normals at the low window: sd 14.5->14.5 closeup, 11.9->11.9 street.
Root cause: at steep~0.04 the perturbed normal still points at the sky with
near-identical wrapped-ndl dot — lighting cannot separate. Third inert
result for this lever family; the lever is DEAD, not mis-gated. If the
satin read at mid-band closeup is ever reopened, the remaining route is
front-band GEOMETRY carve in the bake (a terrain task, not a shader task).
### Harness meta-lesson (extends s84/s85)
A probe harness can LOOK complete (poses, pumps, screenshots on disk) and
have never rendered a judged frame: dead pin threw into errors[] that
nobody read; manual rAF meant "the page rendered" was false. Read-back
assertions (PIN DEAD) belong in the tool, not the operator.
### CARRY
- street_day_north mid-distance white wash (~100-150 m, vanish point):
  accepted this session; if any future change pushes haze or beacon glow,
  re-judge that frame first.
- canyon_aerial noon front reads pale cream (albedo, not haze — mask and
  aerial cams now make this directly judgeable); same geometry-carve
  closure as carry 3 applies at aerial range.
- tools/sweep.mjs is now the single entrypoint for regime + mountain
  judgment (11 poses, pins asserted); s85_regimes.mjs kept as the raw
  render variant (no composer) for shader-only stats.

## Session 89 (this env) — the unlogged s88 noon-cream code verified; road confetti + zebra polka killed; the noon mountain cream ROOT-CAUSED to the paddy mosaic paint order, not albedo; front-band corduroy killed by a geometry carve
### The s88 leftover
HEAD held s88 shader work (frontBody noon cut + its b/c iterations) with tools but NO BOSS.md
log. First act: full 11-pose sweep at HEAD. Streets/morning/dusk/night/plaza/rain all pass —
BUT canyon_aerial + midband_closeup still read pale cream/mint satin, and the midband closeup
is literally CORDUROY: congruent vertical pleats, the drapery verdict alive at noon. Measured:
aerial front 189.0/20.4 rgb(188,191,174), midband drape 187.7 rgb(182,190,182), plain 199-202.
### Road fixes (street frames, highest visibility)
- NOON CONFETTI: pale glint specks (~5 cm = the surface-map aggregate stones) scattered over
  tarmac AND zebra paint in every daylight street frame — the s47 foil-confetti family back
  through bumpScale. roadMat/roadMatH bumpScale 0.045 -> 0.022: sparkle gone, lane relief kept.
- ZEBRA POLKA: 16 wear holes at r 3-6 read as a holey polka pattern (the s23 "grime dots on
  paper cards" verdict). 9 shallower chips (r 2.5-5, alpha 0.30-0.55): paint now reads as worn,
  not perforated. Both judged in s89a/s89h crops.
### The noon cream: four falsified theories in a row — measure, don't model
1. Albedo magnitude (s88's own note): 0.34 -> 0.26 -> 0.19 moved the front 189.0 -> 186.5 ->
   183.3. A 5x albedo cut = 6 points. NOT a knee-shoulder problem — the lever wasn't ON the
   pixels. (s88's "measured twice" interpretation was wrong; its gate worked, its target didn't.)
2. Red-gate mask build (s89mask): frontBody fires on foothill slopes but the WIDE pale apron/
   plain shows NO mask — unowned by the ridge shader.
3. Outer-ring Lambert (hide-probe s89id): darkening 0xffffff -> 0x8f8874 -> 0x4a463a moved the
   composited plain ZERO points — the ring isn't the plain either (it IS the bottom band of the
   aerial frames: hiding it removes the band; every darkening collapses to near-black 73-74
   through ACES while 0xffffff reads 148, right beside the darkened plain's 157 — reverted).
4. THE ANSWER: the plain the mountain cams see is the ridgefield's PADDY MOSAIC — `alb =
   mix(alb, palb, ...)` runs ~60 lines AFTER the frontBody cut and repaints albedo wholesale
   where fieldK fires (the whole flat plain + lower toes). The mosaic's warm pale mean x noon
   light = 199-202 sRGB no matter what the base albedo does. Fix: `palb *= mix(vec3(1),
   vec3(0.44,0.48,0.44), noonDeep)` inside the mosaic block. One line:
   front 189 -> 147.7, plain 198 -> 157.2, drape sd 18.2 -> 29.5. Depth order front < giants
   finally holds at noon.
   Lesson (extends s84/s85/s86/s87): the s88 "iso" toggles (bloom/grade/GTAO) could not see
   the mosaic because the toggles were POST-processing; term probes must target the DRAW
   ORDER, not just the term list.
### Corduroy: the geometry carve the s83/s87 carries pointed at
peakField: per-flute dropout + depth pick (smooth(0.24,0.48,gd) on a per-flute-index lattice,
~25% of flutes flatten to planar sheets; surviving depths 0.55-1.6x), blended across flute
boundaries with the same mb weight as the meander (C1, the s75 join-crease lesson), gating the
WHOLE corrugation (spur takes its crest pair down with a dropped gully). Combined with the
mosaic cut the midband closeup flips from fabric to dissected front: broad faces + discrete
gullies + tone patches. A/B: drape 187.7/18.2 -> 162.8/29.5.
### Harness
- sweep.mjs argv[3]: comma pose-name filter for A/B subset runs (full 11-pose stays the gate).
- tools/tmp/s89_crop.mjs (2x crop), s89_stats.mjs (region lum/rgb/sd), s89_ident.mjs
  (hide-probe by userData.probe at the aerial cam — the s74 method, reused).
- JS trap, third time's the charm: the bake-side helper is `smooth()`, GLSL's is `smoothstep()`
  — writing smoothstep() in the JS bake killed boot (silent __game-timeout). heightAt node
  sanity-import BEFORE the 3-min browser boot from now on.
### Gates
Build passes; full s89h sweep judged: aerial front band reads as dissected green foothills
with field patches (NOT satin), midband closeup passes, streets clean (no confetti/polka),
morning/dusk/night/rain/plaza unchanged-correct. bughunt bad:[] ERRORS none (134 vehicles,
all finite). Pin checks all green.
### CARRY
- Giants at aerial noon still read as silky draped white-blue cones (s87 accepted; still the
  weakest mountain read — reopen only with a fresh harsh verdict, aerial cam now judges it).
- Midband foreground plain is flat pale sage (sd 4.7) meeting the khaki outer-ring sliver
  (148 vs 157 — adjacent tones, reads as a dirt strip; only touch if a future change pushes it).
- City wires render as scratch lines from aerial DIAGNOSTIC cams (y=190; gameplay cams stay
  low — no action unless a gameplay camera ever climbs).
- Front-band field patches read slightly quilt-like at aerial range — acceptable valley-floor
  character; revisit only with the giant-band work.

## Session 90 (this env) — the s87 aerial-noon satin carry REOPENED by fresh verdict; four-round term isolation pinned the drip owners; wrap mute + shade intermittence + giant dropout folded in (real but incremental — carry narrowed to the lobe-cone FORM)
### Fresh verdict (the carry's reopen condition met)
Full s90 sweep at HEAD, harsh: foothills/midband pass (s89 holds), but the giants at
canyon_aerial noon STILL read as silky draped white-blue cones — vertical drip streaks,
featureless satin caps, no mid/high-frequency structure. Reopened per the s89 condition
("reopen only with a fresh harsh verdict, aerial cam now judges it").
### Round 1 (tools/tmp/s90_iso.mjs — shader kills at the aerial cam)
Killing gullyShade + couloir + buttK + rockRib + stratK — even ALL together — left the
drapes: the shader bands are NOT the owner. First conclusion: baked flute lit/shade.
### Round 2 (tools/tmp/s90_iso2.mjs)
Killing patchK + snowN grain + snow photo + everything-shader (a4-style full kill plus
geoB/pat) STILL left the drapes. Also measured: patch/grain/photo are ALBEDO terms —
they move nothing visible at giant range (third confirmation of the s84 lesson: only
light-term contrast survives 70-85% haze). Remaining owner: baked geometry shaded by
the wrap. THE KEY MEASURE: light terms read, albedo terms don't.
### Fix set (src/ridgefield.js)
- GEOMETRY: s89's flute dropout deepened on the giant band (threshold 0.24-0.48 ->
  0.32-0.60 at r 560-700: ~half the flutes flatten to planar sheets; foothill front
  keeps the accepted carve). The stored gully/spur depth folds the dropout in —
  shader shade terms may only fire on SURVIVING gullies (s77's free-floating-shade
  rule; giantBand's relaxed gates were shading dropped flutes).
- SHADER: noon corrugation mute — at high sun (smoothstep 0.55-0.85 of uSunDir.y) on
  the giant band, wrap + wrapS compress toward a midtone pivot with flat sun
  compensation so the face keeps brightness while the parallel folds lose swing.
  Gated by sun height: morning/golden/dusk keep the crisp wrap (accepted looks).
- SHADER: shade intermittence — couloir/gullyShade/rockGully scale by a broad course
  gate (t,y cells 120-240 m) x true stored gully depth: bands come and go along the
  gully course and stop reading equal-width (the drip family's remaining tell).
- Folded after A/B (s90_muteab, s90_crispab): mute depth 0.25 (of four tested);
  giant-band shade gates crisper (0.03-0.08), couloir boost 3.0, gullyShade 0.80 —
  the "carved, not silk" edge of the family.
### Harness traps this session
- Cam order: __cam() in a separate evaluate NEVER renders (paused + shimmed rAF) —
  call __cam BEFORE __variant so each variant's pump(2) renders the pose. First
  s90_iso run shot a stale street frame as "base".
- GLSL: identifiers with two consecutive underscores are RESERVED — the stratK___unused
  rename killed the patched compile with 69 errors (three-underscore variant). Use _dead.
- JS bake has lerp(), GLSL has mix() — writing mix() in the bake edit would have been
  the s89 silent-boot trap again; caught by checking helpers before boot.
### Gates
Build passes; full s90h sweep judged: streets/morning/dusk/night/rain/plaza
unchanged-correct, midband closeup improved (intermittent carve), aerial giants
somewhat reduced drips. bughunt bad:[] ERRORS none (127 vehicles, all finite).
### CARRY (narrowed)
- Aerial-noon giants STILL read soft/silky — but four iso rounds prove every SHADING
  lever is now exhausted; the remaining owner is the bake-level FORM: conical massifs
  with smooth overlapping lobes, band-limited grid + 3-tap normal smoothing, and noon
  front light gives no macro face boundary to exploit. Closing this needs CRAGGY
  FACE STRUCTURE at the bake (intersecting planar faces with straight arête edges,
  not cone+flute), which is a peakField redesign, not a term re-key. Do NOT open
  this without a fresh aerial verdict AND a street-view check (the giants read fine
  from every gameplay camera — the aerial cam is diagnostic-only).
- Midband foreground plain / khaki outer-ring sliver: unchanged (s89 note stands).
- tools/tmp/s90_iso{,2,3,4}.mjs + s90_muteab/crispab.mjs are the reusable live-patch
  A/B harness; s90_crop*.mjs the crop-stack judge.

### Session 90 addendum — three bake-FORM attempts, all reverted (photographic verdicts)
The narrowed carry (form, not shading) was attacked the same session since its
preconditions were met (fresh aerial verdict fail + street check pass):
- v1 smooth face DENTS (3 planes, 5-15% depth): invisible through the 60-70% giant-band
  haze — a smooth perturbation of a smooth cone cannot read at 700 m.
- v2 max-of-planes PYRAMID blend at 0.65: REGRESSION — between-face corners hold
  50-80% height at the cone base, so every giant kept a wall to the ground and the
  band merged into one continuous plateau slab (molar-teeth silhouettes).max-of-planes
  needs per-face base radii to work; not compatible with the shared cone envelope.
- v3 per-cone SECTOR SLOPES (4 coarse sectors, per-sector profile exponent, C1
  hermite blend on the rays): renders clean, heights sane — but NO VISIBLE GAIN.
  With 4 sectors a camera sees ~1 face per giant (no arête in frame), and the noon
  wrap mute suppresses the slope-difference shading by design. Exponent variety
  alone is not the form.
All three reverted to HEAD (the committed s90 shading set stays — it moved the
streak metric and the midband carve). STANDING VERDICT: closing the aerial-noon
satin read needs an explicit per-massif FACE MESH construction (authored arêtes +
faces as primary geometry, cones/flutes as detail), not modulation of the cone
field. Project-scale task; do not reopen without a fresh aerial verdict.

## Session 91 (this env) — the SWEEP HARNESS BUG: every pose after the first was shot from a mid-flight camera; south "black wall" was an artifact; all 10 poses re-judged clean on converged cameras
### Fresh sweep + the fail
Full s91 sweep at HEAD. Nine poses looked right, but street_day_south FAILED hard: a
pure-black wall filling the left ~15% of a daylight frame (region lum 3.4, rgb 2,1,21 —
blue-black). Also re-failed the aerial-noon giant carry on fresh verdict (unchanged; see
carry).
### Root cause chain (probe: tools/tmp/s91_wall.mjs)
1. NOT materials: raycast through the black band hit cityStatic MeshStandardMaterial
   col=ffffff, facade atlas texel rgb(98,108,115) mid-gray, face normal POINTING at the
   camera. Albedo fine.
2. NOT lighting-only: hemi x7 A/B lifted the region 3.4 -> 67 (it IS hemi-lit; the face
   gets no sun (sun NW at 10.5) and no fill (fill also from north), then GTAO crushes the
   rest — correct physics for a camera INSIDE a building gap).
3. THE ANSWER: the camera was not where the pose put it. CAMSTATE under repro
   (north pose -> south pose): cam (-38.87, 3.4, 35.48), camDir (-0.25, -0.17, 0.95) —
   6 m east and 10.5 m short of the mark, looking across it. South pose ALONE: cam
   (-44, 3.4, 40) dead behind the player, bright frame (lum 127).
4. Harness mechanics: each sweep pose ends with __setPaused(true); the NEXT pose ran its
   600-frame convergence pump while still PAUSED — tick() skips step()/updateCamera()
   when paused, so the boom never converged and only the 8 pin + 2 visible frames moved
   it (0.89^10 ≈ 0.25 of the way). Every pose AFTER THE FIRST in every sweep since the
   s86 rebuild was shot from a mid-flight camera; adjacent street poses masked it (small
   offsets along the boom axis), the north->south hop (74 m across the city) exposed it
   as a camera inside a building gap.
### Fix
tools/sweep.mjs: __setPaused(false) BEFORE the 600-frame convergence pump (comment
documents the bug). One line.
### Re-judgment on converged cameras (s91fix full sweep, harsh)
- ALL 10 poses pass. South is bright/clean; rain road reads mid-brown wet asphalt (the
  old near-black rain road was the unconverged camera standing in a shadowed gap);
  north/east/morning/plaza/dusk/night unchanged-correct.
- SUSPECT CARRIES from the mid-flight era: the s89 "street_day_north mid-distance white
  wash" and possibly other distance-frame verdicts were judged on drifting cameras.
  s91fix north reads clean at mid distance — carry marked CLOSED as an artifact unless a
  converged frame re-fails it.
### The "pale road blobs" side-quest (converged frames, east/south)
Intermittent pale beige patches on asphalt. Ruled out one by one: asphalt color canvas
(dumped live via city.roadMat.map canvas -> maxLum 107, no pale texels), fog banks
(sunHeight 0.93 at the 10.5 pin -> mist 0, all 12 banks invisible), puddles (_puddle 0
dry), stain/pothole decals (dark). IDENT: MeshLambert col=ffffff, texel rgb(228,224,213)
= the zebra paint body EXACTLY. Verdict: crossings on CROSS streets seen nearly edge-on
mip into a soft pale smear with wear-chip speckles — normal foreshortening of worn
paint, accepted. (s91_disc.mjs is the reusable screenshot->pale-pixel->rayback tool.)
### Gates
npm run build passes; full s91fix sweep ERRORS none, pins green; bughunt bad:[] ERRORS
none (131 vehicles, all finite).
### CARRY (revised)
- Aerial-noon giant satin: standing verdict unchanged (s90 face-mesh note).
- Dusk near-road very dark (loadshedding + golden hour): accepted again on the converged
  camera; reopen only with a fresh fail.
- Street lamps' additive pool reads as a hard-edged tan disc bottom-right at night when
  a lamp sits just off-frame right (night pose). Cosmetic, low priority.
- tools/tmp/s91_wall.mjs (pose+raycast+material probe, north-repo repro built in),
  s91_disc.mjs (pale-pixel ident), s91_pix.mjs (region stats) are the reusable probes.

### Session 91 addendum — the s90 giant carry CLOSED: the unlogged face-mesh code verified + three fixes (coverage, face strata, fill spec-sheen); aerial-noon giants now read as authored faceted massifs
### State found
ridgefield.js at HEAD already carried the s90 verdict's FACE MESH implementation
(authored planar faces via barycentric height + aFace dominance into the shader,
one s91b needle-blade iteration) — committed in the repo import but never
verified or logged in this environment. This addendum is that verification +
completion.
### Round 1 — coverage (s91_facecover.mjs: bake aFace stats by radius band)
Faces won only 7-12% of the giant band (560-900) — they lost nearly everywhere
to the fluted cone, so most giants kept the s90 satin read (the s91b verdict's
one passing giant was the lucky one whose front caught a face). Three knobs,
each measured: secondary ahF 0.48-1.06 -> 0.62-1.17 H, half-widths 0.45-0.95 ->
0.55-1.0 base, reaches 0.32-1.04 -> 0.45-1.2 ah, NF 3-4 -> 5-6. ownFrac now
0.26 (430-560) / 0.36 (560-700) / 0.13 (700-900). Silhouette check (street
north/morning): no needle blades, no molar slabs — the s91b lesson held because
faces stayed WIDE with TIGHT apex scatter.
### Round 2 — face strata (s91c aerial verdict: wedding-cake terracing)
With faces owning ~30%, the 11 m strata rows fired on the planar faces as bold
horizontal bands (~15 px at giant distance — no longer sub-pixel texture; the
exact s70 topo-map read, re-exposed by the new coverage + the noonK 1.30
boost). stratK now *= (1 - faceOwn*0.85) — faces keep a 15% ghost.
### Round 3 — the pale road "stain" solved at last (s91_lightpool.mjs)
The intermittent pale blob near the player in day street frames was NOT albedo:
texel there is plain road (88,82,75) while the render reads ~+40 lum. Per-light
A/B: killing the FILL directional (0xe8dccb @ 0.45, pos (-50,40,-30)) drops the
delta to -2 — it was the fill's SPECULAR grazing off the road's roughness map.
Fix: fill raised to y=85 (reflection vector points over street cameras; diffuse
fill unchanged). Blob gone in all four re-shot street poses.
### Round 4 — iso confirmation (s91_iso.mjs)
The right giant's residual drip streaks survive couloir+gullyShade kills AND
mute-off — baked flute normals on non-face surface, i.e. more face coverage was
the only lever (round 1's NF/widen push is what actually closed it).
### Verdict (s91g full sweep, harsh)
Aerial noon: giants read as faceted snow-capped massifs with straight arêtes,
rock feet, no terracing, no silky lobes — the s87/s89/s90 carry is CLOSED.
Streets/morning/dusk/night/rain/plaza unchanged-correct, road stains gone.
Build passes; bughunt bad:[] ERRORS none (128 vehicles, all finite).
### CARRY (narrowed to cosmetic)
- Upper snow bands of the giants still carry faint soft vertical streaking at
  the diagnostic aerial cam only; every gameplay cam reads them clean. Reopen
  only with a fresh harsh verdict at the aerial.
- 900-1250 band stays 0% face-owned (far outer peaks) — invisible at every
  gameplay camera; noted for any future aerial-cam work.
- New probes: s91_facecover.mjs (bake aFace coverage stats),
  s91_lightpool.mjs (per-light A/B), s91_iso.mjs (shader-term kills, current
  line numbers).

## Session 92 (this env) — fresh harsh sweep at HEAD found 4 real defects; rain pose, shop-on-road, lamp-pool wash all fixed and verified
### Fresh verdict (s92head full sweep, harsh)
- street_rain FAILED: bone-dry road, clear sky, HUD "Day". s91g's "rain" pose had
  been dry too — long-standing, not a regression.
- street_day_south FAILED: a blank beige slab wall mid-street 10 m ahead of the camera.
- dusk+night: bottom-right pale wash (the standing lamp-pool carry) — probed this time.
- aerial/midband/street north/east/morning/plaza: unchanged-correct.

### Fix 1 — the rain pose was never raining (tools/sweep.mjs)
Sweep set g.monsoon.timer/rain but left monsoon.state at its initial 'dry', so every
update() lerped rain toward target=0; the 600-frame convergence pump (10 s sim) killed
it (0.4^10) before the shot. The old ?rain=1 URL path set state='rain' with it — rain
died when the pump harness replaced URL boot. Harness fix: pin the STATE with the
intensity. VERIFIED: s92h_street_rain — streaks, wet dark asphalt, rain sky, HUD
"🌧️ Monsoon!".

### Fix 2 — a workshop stood IN the carriageway (src/shops.js)
s92_slab.mjs rayback: the beige slab was the shop-2 workshop's plaster back wall at
(-45.8, 54.5). Root cause chain: (a) line 265 passed roads[GRID_N-1] - 8 as roadX — a
pre-s44-grid leftover that broke clearShopSpot's invariant (roadX must BE a road
centre); side +1 landed at x=-45.8, dead on road -46, and roads carry no obstacles so
clear() passed. (b) Deeper: the ±52 preferAlong constants (tuned for the 22 m grid)
sit inside the 10 m junction-mouth exclusion in the 46 m grid, so shops 2/3 had been
hitting the blind FALLBACK all along. (c) Deepest: the wall-to-wall centre blocks
cannot host a workshop at all — the interior core box blocks every pocket, so the
rotating-frontage search (s92 added ry=±90° so the bay faces its road, with the
clearance test on the rotated footprint and a margin-0 retry pass) still failed there.
s92d scan walked every road anchor against the final obstacle cage: real pockets
exist beside roads -46 / 0 / +92. Anchors set there; all three shops now return
{pos, ry≠0} from the search. VERIFIED (s92c_shop0/1/2, camera over the road): legible
fascia signs, open bays with mechanics, painted bay aprons on the road, right on the
temple-square frontages — no more blank walls anywhere.

### Fix 3 — the dusk/night bottom-right wash (src/city.js lampPoolMat)
s92_probe.mjs rayback: the wash pixels hit the lamp pool InstancedMesh at 5.9-11.1 m —
a pool quad under a lamp just off-frame right, its gradient tail covering the
foreground uniformly at grazing angle with no pole in frame to anchor it. Fix:
onBeforeCompile distance fade on the pool material, diffuseColor.a *=
smoothstep(9.0, 13.0, vPoolDist) (first try 4.5-9.0 still left the 6-11 m pixels at
30-100%). VERIFIED: s92h dusk/night — corner clean; pools down-street (>13 m) still
light the asphalt.

### Gates
npm run build passes; s92g full sweep ERRORS none (118 vehicles); s92h re-shoot
ERRORS none; bughunt bad:[] ERRORS none.

### CARRY
- Aerial snow-band vertical streaking: still faintly visible at the diagnostic aerial
  cam (s92head_canyon_aerial, right giant's face) — unchanged from s91 carry.
- A straight full-width horizontal line across the mid-hills in aerial + midband
  (terrain zone boundary or haze band edge at constant z) — noticed fresh this
  session; not yet probed. Judge on the next aerial pass.
- Night road between pools is now very dark (fade killed the mid-field pools at
  9-13 m). Accepted — matches loadshedding night; reopen if a night verdict fails.
- New probes: tools/tmp/s92_probe.mjs (pose+pale-pixel+rayback ident),
  s92_slab.mjs (bbox/parent/map-canvas ident), s92_shops.mjs + s92_shopfront.mjs
  (overhead/frontage shots; camera pin AFTER __setPaused(true) — the s91 bug class),
  s92_scan.mjs (clearShopSpot footprint test across every road anchor).

## Session 93 (this env) — the s92 mid-hills line carry probed and closed: terrace strip faded inside the camera's own height slice
### State found
s92 CARRY item 2 ("straight full-width horizontal line across the mid-hills in
aerial + midband — terrain zone boundary or haze band edge at constant z; not yet
probed"). Fresh s93head shots confirmed it real: midband_closeup showed a crisp
pale band at y476 (29/31 columns step), aerial showed a ruled boundary at the
hill toes.
### Attribution (tools/tmp/s93_line.mjs rayback)
Line pixels raycast back to the RIDGE MESH at r 331-332 (the ring's inner rim,
R0=336) 32-42 m from the midband camera, world y 10.4-12.9 — i.e. the terrain
right at the inner edge, not haze, not a zone seam. The pale band is the
terraceK mosaic strip: keyed to the height band y 8-14 (a CONTOUR strip), and
the midband camera (y=12) sits INSIDE that slice, so the 34 m Voronoi cells at
32-42 m resolve as one edge-on pale smear bounded by the strip's own ramps —
s79/s85's "pale stripe" class re-exposed by a camera the s85 melt (60-140 m)
was never tuned for. kills via ?killfield=all removed the pale band but
revealed a second edge-on strip (the frontBody radius ring 330-390 darkening);
killfront A/B proved frontBody is LOAD-BEARING (killing it produces a huge
cream band — the exact s88 failure it was built to fix). So only the terrace
strip was the defect.
### Fix — s93 EYE-LEVEL GUARD (src/ridgefield.js)
terraceMelt *= smoothstep(2.5, 6.0, abs(vWorld.y - cameraPosition.y)): a
y-keyed strip within ~2.5 m of the camera's own height cannot read as terraces,
so it fades. s88c's "y-ramp coverage draws contour bands" lesson applied
camera-relative. Street cams (y~2.5) keep the strip (toe is 5.5+ m above them);
high cams never reach it. A/B (tools/tmp/s93_ab4.mjs, 4 boots, ?eyeguard=0):
guard-off puts the straight streak back in midband; guard-on leaves only a soft
low-slope grey shading that reads as ground haze.
### Debug knobs added (src/ridgefield.js, no effect without flags)
?killfield=terrace|plain|all|front and ?eyeguard=0 string-replace the fragment
shader for term-isolation shots. GOTCHA logged: do NOT inject into the shader
template with ${} — the minifier flattens the big template into a plain string
and the literal ${} text broke GLSL compilation (the all-hazed s93_ab4 first
run, 4 wasted boots). String .replace() after material creation is the pattern.
### Aerial half of the carry
Under the sweep's exact overrides (hazeAnchor 520 + hazeBase 30 — note
s93_line.mjs originally missed hazeBase and skewed every mid-band tone), the
aerial line does not reproduce at HEAD: hills descend into the mosaic plain
with a natural toe. s93g sweep aerial confirms. Carry closed.
### Gates
npm run build passes; s93g full 11-pose sweep ERRORS none (131 vehicles);
midband + aerial judged fresh and pass; street poses unchanged-correct (s92
rain fix intact); bughunt bad:[] ERRORS none (126 vehicles, all finite).
### CARRY
- Midband: a soft blue-grey low-slope band remains (frontBody tone + haze) —
  soft-edged, reads as ground haze, accepted; reopen only if it crisps up.
- Aerial snow-band vertical streaking at the diagnostic aerial cam: unchanged
  from s91/s92 (upper giants, aerial cam only).
- New probes: tools/tmp/s93_line.mjs (row-consensus scan + rayback), s93_ab4.mjs
  (4-boot guard on/off matrix; one server, page re-goto per variant),
  s93_midband.mjs / s93_verify.mjs (killfield A/B), s93k/s93g shot sets.

## Session 94 (this env) — the s91-93 aerial "satin curtain" carry finally ROOT-CAUSED at BAKE level: the drapes are the per-vertex FLUTE NORMALS themselves; fixed with a macro-normal distance blend
### State found
Fresh env (node_modules missing — npm install + npx playwright install chromium needed before any gate). Fresh s94head sweep clean, no errors; harsh verdict: the aerial snow-band carry alive and ugly — both giants' snow faces read as draped satin curtains (regular full-height parallel grey bands), same vertical draping down the green mid-hills. An UNLOGGED lost session had left tools/tmp/s94_ab.mjs + round-4 kill knobs in src/ridgefield.js; audited and resumed from there.
### Attribution (5 kill rounds, every replace asserted live, crops compared)
- Rounds 1-4 (lost session, re-verified): killing the painted terms — couloir,
  gullyShade, wrapS flute-mute, patchK — left the bands pixel-identical.
  Round 4's sastrugi-normal kill (?killfield=sasn) ALSO left them identical.
- Round 5 (s94_ab2.mjs, new kills det/rockn/snown/vnorm/vnorm30): detGate
  relief, rock texture normals, snow texture normals — all identical again.
  ONLY vnorm (lighting normal blended 70% toward world-up) removed the bands.
  Conclusion: the drapes are BAKED into the per-vertex normals — the flute
  corrugation (50-150 m azimuth alternation) inside vNorm, lit by the direct
  sun, paints dot(n,sun) as a dense azimuthal comb = full-height parallel
  bands on every face. Every painted term was innocent; the s84/s88/s90
  tone-level fixes could never have closed this.
### Fix (src/ridgefield.js)
MACRO NORMALS: a second normal set baked from a low-pass copy of the height
grid (r-scaled separable box blur — azimuth kernel 20000/r cells, 3 passes,
because flute wavelength is fixed in METRES while the azimuth cell size is
2*pi*r/AZ; radial 17-tap box x2 for the 40-115 m det octaves), stored as
aMacro. FIELD_VERT blends vNorm toward aMacro by camera distance
(smoothstep(80, 220, dist to camera xz)): far vertices (every giant/hill view)
get only the macro form shading (cone slopes, aretes, 250 m slabs), near
vertices keep fluted normals as texture. Fragment-side det relief and every
painted couloir/gully/patch/texture term are untouched, so surface interest
survives the flattening. Debug knobs: ?macronorm=0 (old normals) and
?macronorm=full (pure macro) for A/B; ?killfield=det|rockn|snown|vnorm|
vnorm30 added for future term isolation.
- Round 1 (halfwidth 16000/r, blend 180-420): dense comb reduced but broad
  bands survived ON THE GIANTS at macroK=1 — residue was IN the macro bake;
  blur strengthened (3 passes, 20000/r, radial +/-8) and blend tightened.
- Round 2 (120-300): giants clean; mid-hill washes unchanged -> not partial-
  blend leakage, they live in the macro bake's broad slab form -> accepted.
- Round 3 (80-220, final): giants + midband clean; VERIFIED (s94f/s94g):
  aerial giants read as smooth sun-lit faces with soft broad form shading,
  midband hills have believable soft shading, no crisp drapes anywhere.
  Street poses unchanged-correct (s92 rain fix intact).
### Harness lessons
- s94_fix.mjs: the liveness assert was written BACKWARDS (demanded the blend
  survive a kill arm) — a kill arm "failing" it means the kill is LIVE.
  Fixed to ok !== (name === 'on'). Trust shots over asserts when they
  disagree; but fix the assert before the next session trusts it.
### Gates
npm run build passes; s94g full 11-pose sweep ERRORS none (128 vehicles);
bughunt bad:[] ERRORS none (129 vehicles, all finite).
### CARRY
- Mid-hill broad soft vertical washes (aerial cam, in the macro bake's 250 m
  slab form) — soft-edged, read as terrain shading; accepted; reopen only if
  they crisp up.
- Left giant's snowline rim shows slight pixel steps at the aerial cam
  (pre-existing, mesh row resolution; was hidden under the drapes).
- New probes: tools/tmp/s94_ab.mjs (lost session, audited), s94_ab2.mjs
  (round-5 kills), s94_fix.mjs (on/off/full A/B, aerial + midband poses).

## Session 95 (this env) — the "black slab street" in rain/dusk ROOT-CAUSED to the grade pass's cool-lows navy ADD at luma 0; splash rings were unlit chalk hoops
### State found
Fresh s95head full sweep, ERRORS none; harsh verdict: street_rain and street_dusk
FAILED — the road rendered as a near-black NAVY slab wall-to-wall while facades
stayed bright; rain pose also showed chalk-white ellipse RINGS lying on the
tarmac (painted-circle read).
### Attribution (pixel + pass probes, one boot per probe, tools/tmp/s95_*.mjs)
- s95_rainprobe: rain road pixel sampled (0,0,26) with hemi 3.1, road albedo
  0x878073 — diffuse math cannot produce black there. Gotcha logged: the road
  is littered with 4-vertex transparent puddle planes at y 0.03-0.1, so
  rayback pixel identification hits puddles/wires FIRST — verify by projecting
  known road world-points instead.
- s95_aoab (composer vs raw renderer.render): raw road (15,11,6) — still dark,
  so not GTAO alone; composer (0,0,24-28) — a constant navy FLOOR appears.
- s95_lightab (hemi x2.5 / sun x3 / road color x2.2 arms, raw): mid-distance
  road responds to all three and reads fine (122-178); only the LOW-ALBEDO
  shadowed wet road actually sits near the crush point.
- s95_passab (gtao/grade toggle matrix, same frame): GTAO innocent (road
  identical on/off). GRADE GUILTY: noGrade restores (17,13,7) vs full chain
  (0,0,27). Root cause in GradeShader: the "cool lows" term added
  vec3(-0.016,-0.008,0.028) at FULL strength when luma=0 — every crushed-black
  pixel got a pure navy ADD. Wet/dusk roads sit at luma~0 over their whole
  area, so the grade painted the street slab navy-black. The s50 wet albedo
  (0.53 of dry) put the road exactly at that crush point.
### Fix
- src/post.js: cool-lows tint now rides lowBand = (1-l) * smoothstep(0, 0.09, g)
  — full navy cast for MILD shadow, zero at crushed black (true blacks stay
  neutral). Warm highs already scaled by l, untouched.
- src/main.js: _roadWetColor 0x5e5950 -> 0x6e685c (~0.63 of dry) so the
  shadowed wet road no longer sits AT the crush point.
- src/weatherfx.js: splash rings were s50's visibility overcorrection —
  0xdfeaf4 MeshBasicMaterial (UNLIT chalk, the same class as the s93 lane-dash
  smear) at 0.62 peak opacity. Now MeshLambertMaterial 0x9aa4ac, thinner band
  (RingGeometry 0.14-0.2), quadratic fade, peak 0.34 x rain, growth 3.4/s.
### Gates
npm run build passes; s95fix subset (rain/dusk/night/day-north) judged: rain
road now warm dark asphalt (was navy slab), dusk street warm and readable,
night neutral-dark, dry day unchanged-correct. s95g full 11-pose sweep ERRORS
none (127 vehicles); bughunt bad:[] ERRORS none (all finite). Aerial/midband
unchanged (accepted carries intact).
### CARRY
- Night road between lamp pools is still genuinely dark (neutral now, not
  navy) — reads as power-cut night; acceptable, reopen only if pools thin out.
- The accepted s94 carries stand (mid-hill soft washes, snowline rim steps).
- New probes: tools/tmp/s95_rainprobe.mjs (rain/dry state + pixel dump),
  s95_aoab.mjs (composer vs raw), s95_lightab.mjs (light-arm attribution),
  s95_passab.mjs (gtao/grade toggle matrix).

## Session 96 (this env) — the satin drapes were SIX redundant stripe systems; root-caused by ALBEDO STACK BISECT and faded as a family with distance
### State found
Fresh env (npm install + playwright chromium). HEAD = s95. An UNLOGGED lost session had left ~25 tools/tmp/s96_* probes (arm3-9 rain-road material isolation, texread/micromat texture readback, bake band analysis, peakgeo/frontgeo geometry kills, an azMute azimuthal-wash fix already IN src). Audited by resuming its probes; fresh s96head full sweep ERRORS none, harsh verdict: the aerial "satin curtain" carry is ALIVE at HEAD — both giants' snow faces and the green mid hills in regular full-height vertical bands — after s84-s95 all claimed it closed.
### Attribution (hide matrix + shader-stack bisect, every arm shot and judged)
- s96_which hide matrix: ridgefield mesh HIDDEN -> sky+ground completely CLEAN.
  The drapes are drawn by the ridgefield mesh (dome, haze, analytic
  cylinders all innocent).
- ?macronorm=full (pure aMacro normals): bands IDENTICAL -> not the baked
  normals. ?azmute=0.85 and =1.0 (tangential normal component fully muted,
  default window): bands IDENTICAL -> not the tangential lighting comb.
  ?normtest=noy (n.y pinned, xz kept): IDENTICAL. ?normtest=horiz (n forced
  to pure UP — uniform lighting!): BANDS STILL PRESENT -> painted albedo,
  not lighting at all.
- ALBEDO STACK BISECT (new ?normtest=alb0..alb4 debug returns, pure alb, no
  lighting/haze): alb0 (elevation+rock) CLEAN; alb1 (+scrub/dry/frontBody/
  coneTint) CLEAN; alb2 (+paddy mosaic/gulK) BANDED; alb3 (+strata/butt/
  geoB) BANDED. So the stripes live in the albedo terms — and killing any
  ONE family (?killfield=all paddy, =gul, =cone, =dry, =butt, =paintall,
  =paintmax — every kill verified LIVE via tools/tmp/s96_live.mjs) leaves
  the drapes pixel-identical. THERE IS NO SINGLE DRAPE TERM: scrub, dry
  grass, cone tones, buttress swaths, geoB bands, gull streaks, rockRib
  couloirs and pat EACH paint the same read — every one is keyed on the
  azimuth lattice (t2, fu 42-380 cells) with ONE-OR-TWO vertical cells over
  a whole face (fv=1, y2/140-320), i.e. the s22 drapery disease the wobble
  was meant to cure, re-introduced by each anti-flat term since s79.
  ?normtest=litflat/litflatns (flat albedo, snow override killed) still
  banded -> rockRib/pat confirmed as the lit-path members.
### Fix (src/ridgefield.js)
AZIMUTH-COLUMN FADE: distAz = true fragment distance (NOT uHazeAnchor-
anchored — the aerial pose's anchor 520 shifted the first attempt's window;
v2 uses raw length), azFade = 1 - smoothstep(280, 560, distAz), multiplied
into EVERY family member: scrubG, dryN, coneTint, gulK, buttK, geoB,
rockRib, pat. Structure at range stays on the macro form shading (lobes,
aretes, cone slopes); the fine columns keep full strength under ~280 m
where the s85-accepted foothill-front carving read lives. All kill arms
re-keyed to the edited source so the matrix stays usable. New debug knobs:
?azmute=k,hi0,hi1, ?normtest=noy|horiz|alb0..4|litflat|litflatns,
?killfield=paintmax (whole-family kill). probes: tools/tmp/s96_which.mjs,
s96_q.mjs (generic query shotter), s96_az.mjs, s96_live.mjs.
### Gates
npm run build passes; s96g full 11-pose sweep ERRORS none (134 vehicles);
bughunt bad:[] ERRORS none (137 vehicles, all finite). Judged: aerial
giants now smooth sun-lit faces with soft broad form shading (was regular
satin drapes); street/dusk/rain/night poses unchanged-correct; midband
200-400 m faces keep carved-gully texture (inside the keep zone, reads as
terrain carving, not drapery).
### CARRY
- Mid-band faces at 200-400 m still show mild vertical streaking (keep-zone
  carve texture); reopen only if it crisps into regular columns again.
- The lost session's OTHER thread — rain-road darkness re-probe after s95
  (arm3-9/texread/micromat, "is the asphalt map double-decoded") — was
  parked unlogged and remains UNVERIFIED; the s96g rain pose reads
  consistent with s95's accepted state, but the texel-level question is
  open. Resume from tools/tmp/s96_rainprobe.mjs / s96_arm9.mjs.
- Aerial: slight broad vertical washes remain on the right giant's lower
  rock strip (macro-normal shading); accepted as form.

## Session 97 (this env) — the tempo parade had never been judged in 96
## sessions: it wasn't a procession at all, it was six traffic AIs in a line
Fresh-eyes batch (tools/s97_parade.mjs, s97_parade2.mjs, s97_speed.mjs,
s97_verify.mjs, s97_brake.mjs, s97_shots.mjs) over the LEAST-RECENTLY-JUDGED
system as itself: swarm.js, the periodic TEMPO PARADE — mentioned once in
BOSS.md's history (as a camera-pose hazard), never judged. Plus the s96 carry
(resume the parked rain-road texel probe).
- [x] s96 CARRY CLOSED — rain road, "is the asphalt map double-decoded": NO.
      tools/tmp/s96_arm9.mjs at HEAD: asphalt canvas meanL 81/255, color
      multiply 0xc2bbab, and a white Lambert reference quad ON the road reads
      227 while the road reads 19 — honest product of a dark texture x mid
      multiply under full sun, no double decode. The probe's near-black pixel
      samples (19,12,6 / 1,0,0) landed inside the player's own shadow band and
      overhead-wire LineSegments hits (dry rayback: every sample hit a wire at
      dist 0) — sampling artifacts. The s96a3_base_rain frame judges PASS:
      damp midtone asphalt with visible texture, s95 fix holds.
- [x] THE PARADE DISPERSED AT THE FIRST JUNCTIONS: each member ran the generic
      traffic updateAI and coin-flipped the 65/35 turn at every junction — a
      spawned line of six scattered onto four headings within ~4 s (two turned
      onto axis x, two piled onto the same spot), census gaps [-0.5, 28, 9,
      3.1, 14.9] incl. a 0.5 m overlap pair (members never brake for each
      other; traffic list excludes the convoy). FIX: updateAI(..., noTurn) —
      parade members go straight through every junction (the corridor IS the
      procession); swarm passes followers the member ahead so the line can
      queue; follower maxSpeed capped at ahead.speed + 2.5 so a stopping
      leader can never be re-ended (the naive concat-others version re-ended
      into 1 m stacks within a second).
- [x] THE PARADE WEDGED FOREVER BEHIND OBSTRUCTIONS: the leader brakes for any
      vehicle ahead within 7 m — including parked cars and red-light queues;
      with noTurn it can no longer dissolve via junction turns, so a wedged
      parade was PERMANENT (40 s frozen at 0 m/s in evidence; zombie convoy
      also blocks the spawner forever since its timer only re-arms on empty).
      FIX: the procession OWNS ITS CORRIDOR — members never yield to traffic
      (player-brake kept), and traffic yields to THEM: main.js passes the
      convoy into Vehicles.update as extraObstacles, concatenated into every
      AI vehicle's scan list. Traffic parts for the procession instead of the
      procession queuing inside it. The earlier jam-timeout design (barrel
      through after 2.5 s) was replaced: burst-then-rebrake still averaged a
      0.5 m/s crawl. Zombie failsafe: convoy age > 150 s force-despawns.
- [x] THE TOAST FIRED 255 M OUT AT THE WORLD EDGE: "TEMPO PARADE!" + sting
      played at spawn, before anything was visible. FIX: announce on first
      proximity (<120 m from the player's neighbourhood) — evidence shots
      show the toast centered while the line is on screen.
- [x] THE PARADE WAS SIX IDENTICAL GREENS: TEMPO_COLORS is per-instance random
      in buildTempoModel, but one roll once made a whole procession single-
      green (s97c_day_line, p~1/729). FIX: rePaintTempo(group, hex) —
      userData.paint meshes remapped through a 3-color cache; _spawn rotates
      TEMPO_COLORS so every run is mixed. Day shots show a blue lead over
      green followers.
- Verified PASS: s97c_day_line / day_pass — procession legible (lead tempo
  stops for the on-road player via the 8 m player-brake; taxi yields at the
  junction; toast centered); s97_verify t42s: all members same axis/dir,
  gaps 6-7 m, full corridor run completes and despawns (n:0), announce fires.
- PARTIAL FAIL carried: NIGHT PARADE PRESENCE — the procession is illegible
  after dark (a few headlight dots; the toast is the only signal; street is
  otherwise lamp-pool dark per accepted s50/s71b mood). Fix ideas: lead-tempo
  pennants/string lights, brighter lens discs, tempo interior light. Not
  attempted this session (scope).
- Gates: build passes; bughunt bad:[] ERRORS none, all finite, 129 vehicles;
  story end-to-end 7/7, Rs 3350, posOk; perf phone 2227 calls / 3.75M tris,
  desktop 9604 / 9.18M — phone in band; desktop ~7% above the s50-s51 band,
  attributed to spawn-composition variance (change is material-swaps only,
  zero geometry) — monitor next session.
- Harness: (1) vite preview serves dist/ — after editing src you MUST
  npm run build before any probe, or you judge the stale build (s97 burned
  three probe rounds on this). (2) One pump frame ~= 0.05 s of sim (main.js
  dt clamp 0.05), so sim runs 3x faster than the 16.7 ms/frame assumption —
  kinematics "overspeed" readings were this. (3) AI traffic moves via
  along/axis lane state, NOT vel — v.vel.length() is meaningless for AI
  vehicles. (4) Market stalls, peds and parked vehicles reroll per boot and
  peds RECYCLE near the player: fixed camera poses need the s51e radius
  clear re-applied right before the screenshot, not just at setup.

## Session 98 (this env) — the lost s98 night-parade code judged; the
## marquee was a dot silhouette, the halo was occluded by its own rails
Fresh-eyes judgment of the UNLOGGED s98 fix sitting in the tree (swarm/
vehicles/main lamp dials) plus the s97 perf carry. Probes: tools/s98_night.mjs
(five poses, day/dusk/night), s98_closeup.mjs, s98_project.mjs (world→screen
projection + clipped zoom), s98_zoom.mjs (frozen true-marquee tempo, zoomed).
- [x] s97 CARRY CLOSED — desktop perf back in band: perf2 census reads
      desktop 8741 calls / 8.92M tris (s97 logged 9604 / 9.18M, itself
      "~7% above band" on spawn variance — now BELOW), phone 2643 / 4.00M.
      The 5x blowout I first measured (perfcount/perfphone: 49k calls /
      45.6M tris) is a PROBE ARTIFACT, not a regression: those two probes
      set info.autoReset=false, reset ONCE, then render 3+ frames (their own
      composer.render AND the live game loop's frames) before sampling —
      they accumulate a whole second of gameplay. perf2 (reset per frame)
      is the only census either gate should quote. Verified at HEAD too
      (stash/pop): identical blowout without my changes.
- [x] THE UNJUDGED s98 DIALS PASS: convoy members' tail/headlight/window
      dials (main.js, `v.parade` branch) read at night — lit windshield
      bands, bright headlamp discs (s98_night_pass_close). The procession
      is no longer "three headlight dots and a toast".
- [x] BUT THE MARQUEE FAILED ITS FIRST JUDGMENT: the lead tempo's festival
      frame existed (bbox max y 2.15, rails at 2.12) yet the bulb garland
      read as a dot SILHOUETTE at 19 m — 3.4 cm spheres, sub-pixel, under
      the bloom threshold, while the plaza bulb cluster blazed at the same
      range because ITS emissives go HDR. Two-round fix: (1) bulbs 0.034 →
      0.055 + one additive halo sprite over the marquee (makeGlowTexture,
      the street-lamp-pool pattern), dialed by nightFactor in main.js —
      tempo-battery powered, survives loadshedding like the butter lamps;
      (2) emissive 3.1 → 5.0 (bloom engages, the plaza-cluster lesson) and
      halo center lifted 2.28 → 2.62 — at 40 m the rails (y 2.12) occluded
      the sprite's lower half and only the gradient's dim top sliver cleared
      the frame; the core now sits above the marquee and reads as a lamp
      burning over the procession.
- Verified PASS: s98d_night_zoom (19 m, frozen: bulb arcs lit, warm halo,
  pennant silhouettes); s98_night_pass_close (blazing festival marquee
  filling the frame); s98_night_line_far (glow + toast carry the 40-70 m
  read); day/dusk poses show NO daylight-glow regression (halo opacity 0 at
  nightFactor 0 — the s13 bug class checked live).
- Gates: build passes; bughunt bad:[] ERRORS none, all finite, 139
  vehicles; story end-to-end 7/7, Rs 3350, posOk; perf2 in band (above).
- Harness lessons (all burned this session): (1) swarm._spawn() pushes into
  the EXISTING convoy — update() guarantees it empty, direct probe calls
  must clear it first (stacked convoys polluted the first run). (2) The
  lamp dials run per-frame in the LIVE loop: spawn-then-freeze probes must
  pump UNPAUSED after spawning or the fresh materials sit at spawn base
  (read "0.3 exactly" was the tell). (3) pumpHidden renders NOTHING —
  screenshots need real __pump frames or the canvas stays virgin navy.
  (4) On-foot third-person puts the player's own back across the frame
  centre: hide the player MODEL for scene judgment shots (camera kept).
  (5) Frustum/projection + clipped screenshots (Box3 → project → clip)
  beat pose guessing; note screen-right is -x when facing +z.
- CARRY: marquee far-read (40 m+) is modest next to the plaza cluster —
  legible as "something lit atop that vehicle" plus the toast; reopen only
  if it dies entirely again. Phone calls 2643 at the TOP of the historical
  band (1365-2599) — monitor next session; nothing in s98 added draws
  beyond one sprite (+0 calls under culling; bulbs stay one merged mesh).

## Session 99 — fresh-eyes sweep condemned the snow caps: the "TV static"
## was the snow DIFFUSE point-sampling into a moire carpet; hard gate fixed it
19-pose sweep (tools/s99_fresheyes.mjs) across the whole 11x11 city, all
light regimes. Verdicts: Thamel corridors/plaza/stupa/market/drive all read
well; the mountains did not — every snowfield above the snowline rendered
as high-contrast dot static, the single worst element in the game (visible
in nearly every exterior frame).
- [x] SNOW MOIRE root-caused at term level (tools/s99_snowab.mjs, killfield
      A/B + 2.4x zooms): ?killfield=snowtex cleans the cap; snown (texture
      normals), sasn (sastrugi) and det (det relief) do NOT — the carrier is
      the snow_02 DIFFUSE alone. Mechanism: tuv = (t2*620, y/16) puts the
      1024px texture at ~1.6 cm/texel while a city-distance pixel covers
      ~0.6 m — the texture's dot motif point-samples into a REGULAR dot
      grid (moire), which the s74 far fade never removed because it
      plateaus below 1 at giant distance (they sit 400 m+ from every
      reachable camera). The s74 "grain is the only surface interest" note
      predates the s75-s90 stack: the kill frame shows terraces + crisp
      faces + couloir/gully shade hold the cap read on their own.
      FIX: the same hard distance gate the rock side got in s74 —
      snowTexK *= 1 - smoothstep(250, 420, dist). Grain survives where
      texel density is honest (front-range patches near the city edge);
      caps at city distance go clean procedural.
- Verified PASS: s99fix_mtn / s99fix_thamel zooms (dot carpet gone, flute
  terraces + snowline keep the form — no satin regression), s99fix_stupa
  full frame (background peaks clean white cones).
- Gates: build passes; bughunt bad:[] ERRORS none, all finite, 131
  vehicles; story end-to-end 7/7, Rs 3350, posOk; perf2 desktop 9295 /
  9.03M, phone 2672 / 3.90M — change is shader-only (one smoothstep term),
  draw deltas are spawn-composition variance; phone still ~3% above the
  historical band top (s98 carry, unchanged).
- NEW CARRIES from the sweep (all need their own judged rounds):
  (1) NIGHT WINDOWS: FIXED this session (below).
  (2) NIGHT STREETS read empty/dark — no lamp pools in several street
      frames (check culling vs the 9-13 m pool fade).
  (3) STUPA at night is a black blob — needs a subtle dome read (butter
      lamps / uplight) (s99_stupa_dusk).
  (4) OUTER-RING streets show zero traffic/peds/stalls in frame — partly
      probe artifact (peds recycle near the player; the sweep never
      teleported the player), but density weighting should be checked
      (s99_ring_day/h).
  (5) Aerial: city reads as white blocks on a tan pancake with a fuzzy
      rim — acceptable stylization, lowest priority (s99_aerial).
- [x] NIGHT WINDOW VARIETY + EMISSIVE ALIGNMENT (carry 1): THREE defects in
      one read. (a) The emissive canvas painted EVERY window #ffdf8a at
      full strength — city.js makeFacadeTexture now rolls per-STOREY dark
      floors (18%) and per-window dark rooms (42%), three colour families
      (warm bulb 60% / cool fluorescent 25% / dim amber 15%) and alpha
      0.40-1.0, so blocks read as rooms, not one lit office slab.
      (b) facadeMatFor cloned the MAP to repeat (rx,ry) but SHARED the
      emissiveMap at (1,1) — at multi-tile faces the glow landed OFF the
      drawn windows. Emissive now cloned with the same repeat.
      (c) daynight.js dial peak compensated 1.0 -> 1.25 for the lower
      canvas mean; 1.45 was probed to blow near windows (4-5 m) into
      frame-filling slabs under bloom (s99_winprobe2: blob centres
      raycast onto exact drawn-window canvas px — alignment verified),
      1.25 keeps far rows legible and near windows shaped.
      buildingMaterial emissive 0xffdf8a -> 0xffffff (tint lives in the
      canvas now). Day check: emissiveIntensity 0 — no daylight-glow
      regression (s13 class).
- Verified PASS: s99win_night_far (aerial: scattered lit windows, dark
  gaps — reads as a real night city), s99win_night_street (floor-grouped
  variety), s99win_shopnight (near window crisp, no blowout).
- Gates: build passes; bughunt bad:[] ERRORS none, all finite, 129
  vehicles; story end-to-end 7/7, Rs 3350, posOk; perf2 desktop 9155 /
  9.21M, phone 2712 / 3.95M — same-count materials/draws (emissive clones
  are per-cache-key textures only); phone still ~4% over the historical
  band top (s98 carry, spawn-variance monitor).
- Harness: perf2 crashed once with the phone-context death AFTER printing
  both census lines (known s45 flake — rerun, don't debug); the s99 sweep
  pose for Thamel-corridor golden hour sat INSIDE a block (x=-115,z=-120
  is mid-block since the 11x11 move — Thamel block centre is (-115,-115),
  roads are at multiples of 46): pose on road lines +2-4 m offset, never
  block centres; monsoon shots need the state machine TICKED after
  forcing rain (set timer/rain BEFORE the pump, not after).

## Session 100 (this env) — the unlogged night-street work judged live; the
## dusk "mystery rectangles" root-caused to FOG BANKS via seeded boots
This env inherited UNLOGGED s100 code in the tree (makePoolTexture wide-wash
pool + 1.5x colour + 10.5->12.5 quads, the 9-13 m near-fade kept after a
failed 5-9 softening, plaza lamp ring, butter-lamp ring + stupa plazaLight)
plus six s100 probes. This session judged it all live and fixed the defect
the s99 sweep actually photographed.
- [x] NIGHT STREET POOLS VERDICT (tools/s100_judge.mjs, 8 poses day/dusk/
      night): centre/V/ring/drive night frames all show wide sodium pools —
      mid-street reads as lit asphalt between lamps; j_graze_night keeps the
      accepted tradeoff (lit head, pool starts past 13 m); dusk dial 0.258 and
      day 0.0 show no wash regression. The in-tree s100 pool work PASSES.
- [x] THE "MYSTERY RECTANGLES" (j_dusk_street full-height translucent
      sheets/columns; also faint in night frames) ROOT-CAUSED: NOT geometry,
      NOT post (gtao/bloom/sky-field A/B all identical), NOT markers — the
      RAYCAST hits that looked suspicious were rain LineSegments at op 0
      (raycast ignores opacity; red herring). Owner: weatherfx FOG BANKS.
      Method that cracked it: addInitScript seeding Math.random (mulberry32)
      makes per-boot layouts reproducible — seed 2 always shows the veil;
      then sprite-hide A/B owned 623k px of the frame. Mechanism: morning
      mist (sunHeight~0.22 -> mist 0.56) turns banks on at golden hour; a
      bank parked ON the camera is a screen-wide flat veil and its 26-60 m
      disk edge crosses the frame as a straight terminator.
      FIX (weatherfx.js): banks fade out under 7-18 m from the player
      (smoothstep near-fade on opacity), sprite height ratio 0.32 -> 0.2
      (bank tops 5-8 m — roofs and upper windows stay crisp; the 8-19 m
      banks blanket whole facades and layered banks wore as one gray
      windshield), and softCircleTexture's tail now dies by the 95% stop
      (was 0.42 alpha held to 55% — the visible terminator).
      Verified: seeds 2/3 re-shot — hard boundary gone, mist reads as
      ground-hugging morning presence (s50 presence lesson holds), seed 3
      crisp-warm unchanged. Day/night unaffected (banks off there).
- [x] s99 CARRY (3) STUPA AT NIGHT: CLOSED by the in-tree plaza lamps +
      butter-lamp ring + plazaLight — j_n_ring shows the dome reading warm
      with lamp-pooled paving and a crowd on the square.
- [x] s99 CARRY (4) OUTER-RING DENSITY: CLOSED as probe artifact. Player
      teleported onto the east ring street (tools/s100_ring.mjs): census
      36 peds / 24 vehicles / 4 stalls within 100 m; the frame shows a ped
      mid-crossing, a delivery scooter, signboarded shopfronts. The s99
      sweep never teleported the player and peds recycle near them — the
      "dead ring" was the sweep, not the city.
- [x] s98 CARRY phone perf monitor: CLOSED. perf2: desktop 8757 calls /
      9.05M tris (below the s97-s99 band), phone 2571 / 3.95M — INSIDE the
      historical band (1365-2599) for the first time since s98; the s98
      "+3-7%" was spawn-composition variance, as suspected.
- Gates: build passes; bughunt 40s free-drive bad:[] ERRORS none, all
  finite, 130 vehicles; story end-to-end 7/7, Rs 3350, posOk; perf2 above.
  Remaining s99 carry: (5) aerial white-blocks-on-tan-pancake, lowest
  priority, still open.
- Harness lessons (all burned this session): (1) probes MUST run from the
  repo ROOT — tools spawn `vite preview` with cwd process.cwd(), so from
  tools/ the server serves the wrong dir and __game never loads. (2) An
  orphan vite from a crashed probe silently poisons the next run: the
  fetch-alive check succeeds against the ORPHAN while the new strictPort
  bind fails — pkill 'vite preview' between probe runs. (3) Piping a probe
  through `tail` loses ALL output on SIGTERM timeouts — write to a file.
  (4) Real-rAF probes under SwiftShader run ~10x slower than pumped ones;
  bughunt legitimately needs 10-15 min here, not 40 s. (5) Seeded
  Math.random via addInitScript is THE tool for reproducible boots when
  hunting per-boot-random artifacts. (6) Raycaster reports transparent
  materials at opacity 0 — filter hits by opacity before chasing them.

## Session 101 (this env) — the aerial carry (5) closed: "white blocks on a
## tan pancake with a fuzzy rim" root-caused to a FIVE-TERM street-calibration
## chain and fixed with one view-verticality key (plainAir)
Fresh-eyes sweep (s99_fresheyes rerun, 19 poses) re-judged every regime
first: street/square/drive/golden/mountain frames hold (emptiness in
corridor frames re-confirmed as the recycle-near-player probe artifact,
s100 verdict; the sweep's monsoon + golden poses are known-broken —
rain forced after the pump, golden pose inside a block). The one open
carry owns the aerials, and this session took it apart term by term with
hide-A/B rigs + pixel-diff (tools/s101_*.mjs):
- [x] OWNERSHIP: the "void" past the pancake is the RIDGE PLAIN fully
      hazed (hiding ridge: 376k px diff); the pancake itself is the base
      ground square + annulus; the FRINGE is annulus(0.01m) vs plain
      first-rows z-fight over r 336-500 (hiding either layer removes it).
      The aerial regime is unreachable in gameplay (chase cam tops out
      ~10m) — it is the probe/judgment camera, which is why six prior
      aerial verdicts never saw this chain.
- [x] plainAir (ridgefield.js FIELD_FRAG): vert = (camY - fragY)/dist,
      plainAir = vert * (1 - smoothstep(14,30,y)) — 0 for every grazing
      street sightline, ~0.9 for straight-down floor fragments. Five gates
      key on it:
      (1) s48 ANTI-SUN BLUE TINT relaxed — the blue airlight calibrated on
          mountain WALLS painted the whole floor slate-blue from above
          (the "blue sea": measured (83,106,112) vs pancake (164,160,130)).
      (2) s88/s89 NOON CREAM CUTS (frontBody x0.19 + mosaic x0.44) relaxed —
          the ACES-noon value fix is a grazing-sightline number; from above
          it exposed a near-black moat (s101t_520 pass-2 verdict).
      (3) HAZE Y-KEY 1.32 (grazing dust-path boost) relaxed; final hz
          relief x(1-0.55*plainAir) after the s78 parity line.
      (4) fieldMelt 150-460 relaxed x(1-0.8*plainAir) + mosaic strength
          mix(1-far*0.62, 0.85, plainAir) + bund seam 0.16->0.30 — the
          melt was erasing 34m cells that resolve at 60-100px from 300-520m
          (the flat tan pancake), and the dusty palette's mean sits ON the
          base albedo so 38% strength was invisible (uniform sage read).
      (5) gulK painted-streak gate — false drainage rays on the flat plain
          (no carved gullies there) die under plainAir.
- [x] ANNULUS: fades out through r 336-346 (was opaque to 500). Opaque
      THROUGH 336 — a 318-332 fade left a dome-coloured gap ring between
      the ground square (264/373) and the plain start (336). Texture
      rebalanced tan-olive -> sage (#6e6c56 -> #71755c, sweeps greener) so
      the city edge sits in the field belt instead of a warm "beach".
- [x] FARMSTEAD HUT float fix (main.js): centre-only heightAt sample let
      huts on apron-gully lips hang (s101t_140); now sits on the LOWEST of
      five floor samples - 0.25m. (The remaining aerial "floaters" raycast
      to the race marker beam at (238,38,233) — game object, correct.)
- Verified PASS: s101t_520/300/140 — city -> dusty margin -> sage mosaic
  plain -> hazed rim, no blue sea, no fringe, no rings (tone profile
  127,153,158 -> 149,163,151 -> 155,166,146 -> 173,168,144, one soft
  warm-out). Street regressions s101s_{graze,mtn,stupa,thamel,golden,dusk}
  unchanged vs the s99 sweep set (plainAir ~ 0 on every grazing view).
  Revert A/B: ?aerialfloor=0.
- Gates: build passes; bughunt 40s free-drive bad:[] ERRORS none, all
  finite, 131 vehicles; story end-to-end 7/7, Rs 3350, posOk; perf2
  desktop 9327 / 8.97M, phone 2746 / 4.01M — shader-only change (no new
  draws); phone calls ~6% over the historical band top, consistent with
  the s98/s99 spawn-variance monitor (perf2's first phone boot timed out
  under three concurrent probes — rerun solo, don't debug that flake).
- Carries: (a) the aerial mosaic reads as soft mottling, not a crisp field
  quilt, at 520m — could push palette hue spread under plainAir; (b) faint
  radial rays remain on the far pedestal plain (partial plainAir at
  y 14-30) — buttress/couloir family not yet plainAir-gated; (c) aerial
  city roofs still read pale-white vs the ring aerial's terracotta (the
  "white blocks" half of carry 5 — facade colormap work, unchanged).

## Session 102 (this env) — the "white blocks" half of carry (c) closed: the
## pale was NEVER the roofs. Hide-A/B + raycast ground-truth owned it to the
## footpath/annulus ground layers; roofs only needed matte + a terracotta
## palette weighting
Method: material-bucket hide A/B at the s101t aerial poses (tools/s102_*.mjs),
then projected known world points to pixels and raycast each (s102_gt). The
search was long because SIX hypotheses failed first — recorded so the next
session doesn't repeat them:
- roofs (tin/conc/mud) — hiding every roof-palette mesh moved the frame <1%;
  the red roofs were already correct (the straight-down "sheen" hypothesis:
  roughness 0.82 + metalness 0.12 did mirror-glint white at the aerial's
  mirror angle — fixed anyway, see below — but it was NOT the white blocks).
- kit 'tex' bucket — hiding it changed 679 px (nothing).
- mystery white root meshes (macro/outer/scrub/683) — none individually owns
  the rects; 683 turned out to be 28 tiny cloth quads at y 0.5-0.8 (harmless).
- specular/plainAir/fog — fog dust lerp is uniform; plainAir is 0 on city.
- OWNERS (proof: hiding the dcd4c2 road + d8d4c8 footpath family turns the
  rects to tan ground; raycast ground-truth):
  (1) FOOTPATH paving — sideMat 0xd8d4c8 x paving slabs 152+30 rendered
      (190,163,145) through the fog stack and painted the pale lattice AND
      block-interior patches. FIX: slabs 128+26, material 0xbdb9ac.
  (2) ANNULUS margin — white x sage tile mean [113,117,92] rendered khaki
      (182,181,147), the cream belt ringing the city edge. FIX: tile-mean
      target [88,91,72] (same sage hue, 0.78x), s101 hue family kept.
- ROOFS (kept fixes, wrong owner but right call): TIN_ROOF_COLORS weighted
  5/8 rust/oxide (was 2/5), CONC warmed off pure grey; tin roughness
  0.82->0.96, metalness 0.12->0, conc roughness 0.95->0.98 — the aerial
  straight-down mirror-angle glint is gone for every future camera.
- VERDICT (harsh, re-judged): s102sheen_noon_down + 300oblique crops — city
  reads as terracotta roofscape on brown ground with a dark footpath
  lattice; margin sits sage with the plain, no cream band, no white blocks.
  Remaining (new carry, low): scattered pale conc/mud roofs at 520m still
  read a step milky vs the ring aerial's deepest terracotta.
- Gates: build passes; s101s_{graze,mtn,stupa,thamel,golden,dusk} re-shot —
  street views hold (paving moodier, correct); story end-to-end 7/7, Rs
  3350, posOk; bughunt bad:[] ERRORS none, all finite, 126 vehicles; perf2
  desktop 9267/8.80M, phone 2560/3.88M — inside the historical band.
- Harness lessons: (1) page.evaluate that RETURNS live THREE objects
  destroys the execution context (structured-clone blowup) — return ids/
  plain data only, it fails as "navigation destroyed", not as a clone error.
  (2) A pale rendered pixel is NOT a pale material: white x dark canvas and
  cream x bright canvas land in the same place — always raycast the pixel
  AND read the material mean before editing colors. (3) The scene.children
  index shifts between boots (pump state changes child count) — find meshes
  by predicate, never by index.

## Session 103 (this env) — the "toy pastel" root cause found: the noon light
## stack ran 5.7x albedo, blowing every wall to ACES ~0.9 regardless of texture
Fresh-eyes sweep (19 poses, s99_fresheyes) + boot-time (0.32, the DEFAULT a
player gets — earlier sweeps all judged ?time=0.5) + texture dumps +
pixel-crops. The facades WERE textured (brick, stains, shutters — good art),
but every wall rendered pale pastel and dark navy glass rendered MID-GREY.
Raycast ground-truth: the near walls carry the real facade maps — the wash is
not a missing-texture bug, it is arithmetic.
- [x] OWNERSHIP: sun.intensity noon 2.70 + hemi 3.00 + fill 0.45, exposure
      1.28 -> lit-face M ~ 5.7 x albedo. Albedo 0.5 renders ACES(2.5+) ~ 0.9;
      albedo 0.08 glass renders ACES(0.35) ~ 0.55 grey. NO facade palette can
      survive that — s88/s89's "noon cream cuts" were symptoms of this same
      disease. FIX (daynight/main/post): sun (0.12+daylight*1.20), hemi
      (0.32+daylight*0.62), fill 0.28, exposure 1.12, grade saturation 1.26 /
      contrast 1.12. Lit M ~ 2.2 (ACES ~0.72), shaded M ~ 1.2 (ACES ~0.5).
      Night hemi floor compensated (effNight adder 0.55 -> 0.73) — night
      re-shot, moody but not void, s71 lesson holds. The ridge field shader
      already ran its own ~2.1 noon curve, so city/mountain now AGREE instead
      of the city blowing 3x pastel.
- [x] FACADES REBAKED (makeFacadeTexture): walls dusty+saturated (terracotta/
      ochre/teal/olive/tan brick, albedo 0.35-0.55; was cream/pale pink/pale
      blue 0.6-0.75), trim frames wood-tone (near-white frames washed to
      stickers), glass #0e1218 with baked sky wedge + reflection band +
      30% warm interior hint + 35% curtain-on-one-side (glass reads as a
      surface, not a painted rect), windows 30x66 -> 34x72, weathering
      contrast up (patches 0.13->0.20 dark, damp band 0.24, streaks 0.17).
- [x] LOT_TINTS: whitewash/cream/pale-blue family -> dusty washes
      (f2e9d8/d8b98a/cf9e86/9fb9be/cbbd96) and the per-lot roll
      1.1-1.45 -> 0.85-1.15 — it was BRIGHTENING the pale kit colormap.
- Gates: build passes; s99 fresheyes re-judged (boot/noon/day/night/monsoon/
  stupa/aerial deeper + denser, real lit/shade contrast; aerial roofs now
  terracotta on olive); story end-to-end 7/7 Rs 3350 posOk; bughunt bad:[]
  ERRORS none, all finite, 126 vehicles; perf2 desktop 9085/8.95M, phone
  2322/3.81M — inside the historical band.
- Carries: (1) mountains read flat low-poly with a straight-line snowcap
  "hat" (own shader, untouched this session); (2) golden pose in the sweep
  rig is inside a block (known probe defect) — golden band needs a fair
  re-judge after the rebalance; (3) street emptiness is the recycle-near-
  player probe artifact (s100) but boot streets still LOOK empty in detached
  frames — needs a player-teleported census shot.

## Session 103 (cont) — carry 3 closed: the gameplay census; the emptiness was
## the probe, and the harness learned a screenshot lesson
- [x] GAMEPLAY CAMERA CENSUS (tools/s103_census.mjs): teleport the player to
      three streets at DEFAULT boot time, pump 480 sim frames with the
      renderer noop'd, restore render, screenshot the game's own chase cam.
      centre main road: 305 peds / 28 vehicles / bus+car crossing / shops;
      stupa square: 345 peds / 22 vehicles; Thamel corridor (-46,-110): 16
      peds / 13 vehicles / banner / market stalls / signboards. Streets are
      NOT empty in gameplay — the s100 recycle-artifact verdict re-confirmed
      with the real camera. Remaining minor carry: the Thamel corridor run
      (centre square excluded) holds fewer peds than the square — density
      tuning only if perf2 stays in band (peds are skinned meshes; 324 live
      at the square already).
- Harness lessons: (1) under the pump harness the RAF loop is frozen — after
  noop-pumping, the canvas still shows the pre-boot CLEAR COLOUR (uniform
  navy looks exactly like a broken teleport). Call
  g.renderer.render(scene, camera) explicitly after restoring render before
  page.screenshot. (2) player model is g.player.model, not .mesh — teleports
  must copy BOTH pos and model.position. (3) peds/vehicles/cows expose
  .model/.mesh/.group/.pos variably — census accessors must try all four.
- Golden-hour carry (2) also closed: open-corridor poses at 0.70-0.72 +
  dusk 0.82 re-judged PASS (tools/s103_golden.mjs) — the s81c dimness worry
  did not materialise after the noon rebalance.
- Open carries now: mountains' flat low-poly read + straight-ish snowline at
  distance (heavily calibrated s45-s91 shader — do not touch without
  term probes); Thamel corridor ped density (perf-gated).
- s103 CENSUS follow-up: the Thamel-corridor (z -110..-130) thinness was
  traced to the core anchor along-range (-85..85, src/peds.js:148) — but
  that range and the tile spans are the MEASURED s44/s56 verdicts (two
  sessions of street-view census tuning). Widening trades centre density
  down for corridor density up with no net gain and +0 perf cost accepted.
  CLOSED as calibrated tradeoff, not a defect. Re-open only with a
  street-view census sweep, not a single-frame judgment.

## Session 105 (this env) — the satin-giant carry closed at term level: the
## bands were the s64 rock-through product half-melted at the near giants'
## distance, and the "gully system" that was supposed to carry the caps does
## not exist on the s91 faces at all
Continued the first unfinished phase per the boss rule: all six boxes are
checked, so the committed state got a fresh harsh sweep (tools/s104_sweep.mjs,
18 poses incl. boot-default live cam). Verdict: streets/night/crowds/aerial
hold; the weakest element is the open s103 carry — the giants read as a smooth
white shroud over a flat slate cone, and the green rim silhouettes step.
- Method note: every probe this session renders the RAW renderer (no composer)
  at the s99 mountain pose (0,1.7,-238 -> 0,90,-800, haze anchor 235) with
  __setPaused(true) — re-use tools/s105_probe.mjs (kill/A-B crops + pixel
  stats) and tools/s105_mask.mjs (gate-field grayscale census) before touching
  ridgefield again.
- [x] ROOT CAUSE 1 — gate placement: giantBand ramped 600-720 while the giants
      sit at r 540-880 (s45's own placement). The NEAREST, most-visible massif
      took giantBand ~0 and the foothill vFlute gates s84 proved dead. Kills of
      couloir/gully/buttress moved ZERO pixels (measured, not eyeballed).
      Fix: ramp 540-660.
- [x] ROOT CAUSE 2 — the faces have no gullies: mask census (vFlute*4) shows
      the giant rendering SOLID BLACK — vFlute = 0 across the entire visible
      face, because the s91 authored planes own it. s80's "front-lit giants
      are carried by their gully system" is vacuous there; couloir/gullyShade/
      buttress were structurally dead no matter the gates. Fix: faceCouloir —
      a warped ribbon field (fw = t2 + y2*0.00006 meander = ~15 deg slant; the
      first cut's 0.0009 = 76 deg rendered horizontal streaks) with a hard
      70 m course dropout (smoothstep 0.22-0.50), painting cold-shadow
      couloirs on the giant band. The first cut also reused the broad 240 m
      gCourse, which left every ribbon one strength top-to-bottom = the s90
      parallel-drip read; the finer dropout fixes it.
- [x] ROOT CAUSE 3 — the terrace bands: a LONG bisect (term kills x12, colour
      stages A-D, constant-lighting-normal, constant mix factor, flat-grey
      shader, clouds off — do NOT repeat this ladder) pinned them to
      snowK * rockThrough: the s64 rib/wind-scour breaks, kept at 50-0%
      strength by the s70 250-450 m melt ramp exactly where the near giant's
      cap sits (300-450 m), rendering as contour-parallel terraced stripes.
      The s70 melt rationale (few-px aliasing) was right about 450+ and wrong
      below it — the field terraces long before it aliases. Fix: melt
      completes at 300 m; intentional rock structure = faceCouloir cores
      (smoothstep 0.55-0.85) opened as dark gneiss through the snow.
- [x] Supporting edits: rockRib rides the warped ribbon field (0.26-0.40
      threshold, strength 0.50-0.95 on the band) so snow and rock read as ONE
      carved system; strata's 15% face ghost retired (s91d's "sterile slabs"
      is answered by the couloirs now — the ghost resolved as contour rows at
      street range); snowCalm/farCalm burial completed by r 620/640 (the
      partial band left fine det lit as terraces on the near giant).
- Verdict (re-shot sweep): s104_mtn giants read as real massifs — smooth snow
  with carved couloirs, ragged hems, faceted shoulders; drive/boot/centre
  street views show structured peaks behind the skyline; aerial/dusk/night/
  monsoon unchanged or better. Known-left: the ring-aerial radial-ray carry
  (s101(b)) is still visible from high cams; rock body could take more
  ravine contrast (the ribbon field now exists — retune thresholds before
  adding new families).
- Gates: build passes; bughunt 40s bad:[] ERRORS none, all finite, 129
  vehicles; story end-to-end 7/7, Rs 3350, posOk; perf2 desktop 9089/9.88M,
  phone 2465/4.21M — inside the band (phone tris a hair above the s103 low,
  inside the spawn-variance monitor).
- Harness lessons: (1) killfield kills apply String.replace SILENTLY — a
  non-matching pattern is an invisible no-op; always confirm a "dead term"
  with the mask of its gate field before concluding it never fires. (2) A
  grayscale mask of a 0.85-1.0 field is indistinguishable from 1.0 — scale
  masks ((snowK-0.8)*5) when the interesting range is narrow. (3) Early-
  return probes of HDR intermediates (snowCol ~1.85) saturate and HIDE the
  structure under judgment — bisect through the post-knee values, or scale
  before returning. (4) RenderPass keeps its own camera; swapping g.camera
  does nothing — set passes.find(p => p.isRenderPass).camera.

## Session 106 (this env) — the ring-aerial radial-ray carry (s101(b)) closed:
## the "god-ray fan" is the frib ribbon family seen end-on — rock side AND
## snow side — melted with one camera-height key (hbK)
Fresh s104_sweep (18 poses) on the committed s105 state: streets/night/boot
stupa square hold; the aerial carries condemned again (s104_ring_aerial: broad
light wedges across the haze ring + comb fringe). Owned it layer by layer —
recorded so the dead ends aren't retraced:
- DEAD ENDS (each measured, not eyeballed): painted-albedo killfields moved
  nothing (and paintmax's frontBody replace has gone STALE — pattern lacks the
  s101 `(1.0 - plainAir)` tail — silent no-op, the s105 lesson bites again);
  the s48b apron gully carve (?aprongully=0, new knob) is NOT the owner;
  detGate relief + normtest=horiz + azmute=full all no-ops; scene.override
  Material never takes (the game resets it — don't use that arm here).
- GROUND TRUTH: raycast through ray pixels (tools/s106_gt) — every one hits
  ridgeField. Gate-field masks (tools/s106g, s105_mask pattern with MISS
  reporting): m_rockrib paints the exact ray fan.
- ROOT CAUSE: the s105 frib warped-ribbon field elongates RADIALLY (fw*1.5
  az cells ~20 m x y2/120 r cells 120 m). Street cams see the giants side-on
  at 600-900 m where azFade ~ 0 (rockRib nearly dead) — but a high cam sits
  300-400 m from the band where azFade ~ 1, so the whole ribbon system
  projects END-ON as a fan of god-rays converging at the city. The snow-side
  twins (faceCouloir/couloirTot/gullyShade/rockThrough cores) share frib —
  the s106i proof: rockRib masked ~0 post-melt and the rays were UNCHANGED.
- FIX: one camera-height key, hbK = clamp(uHazeBase/235) (1 street, ~0 from
  any high cam; hoisted above the couloir block), melting the whole
  frib-anchored family to a texture residual: rockRib 0.15, rockGully 0.35,
  pat 0.35, couloirTot 0.15, gullyShade 0.15, faceCouloir rock-through 0.15.
  Street giants byte-identical (hbK=1 → all melts = x1); the s105 "aerial
  keeps accepted smooth caps" precedent extended to bodies.
- Verdict (s106j shots): ring aerial's ray fan GONE — outer band reads as
  soft hazed plain; mtn street unchanged (couloirs live). Known-left, new:
  the stepped "ziggurat" notch on the mid-ridge silhouette (s106j_notch_crop,
  3x) survived the s104 AZ-2048 fix — reads as an s91 authored face-plane
  boundary crossing the bake lattice (uniform risers + flat top = straight
  arête aliased by the grid), not mesh aliasing. Also carried: rim stubble
  ring (scrub specks, accepted s102 margin read), rock-body ravine contrast
  retune (s105 low).
- Gates: build passes; bughunt/story/perf below.
- Harness lessons: (1) runtime shader PATCH probes (s105_mask pattern) beat
  killfield replaces — they report MISS instead of silently no-oping, and
  one boot serves many arms; the URL killfields have rotted in two places
  (aerialfloor constants, paintmax frontBody). (2) A term's mask matching a
  visual pattern is NOT ownership — faceCouloir and rockRib share the frib
  field, so the rock-side kill alone fixed nothing; mask the SURVIVING
  render, not just the candidate. (3) scene.overrideMaterial is reset by
  the game loop — geometry-only arms must pick another route.

## Session 107 (this env) — three s106 carries closed: foothill curtains,
## ziggurat notch, aerial sky floaters
Fresh s104_sweep on the committed s106 state re-condemned the mtn street pose
(regular vertical curtain stripes down the whole foothill band), the aerial
(dark clods + red-roof quads floating in the sky past the dome rim, hairy rim
fringe), and confirmed the ziggurat notch carry. All three owned and fixed:
- CURTAINS (tools/s107_mask census, mtn pose, patch arms with MISS reporting +
  a per-column high-pass luminance metric): rockrib0 kill removes the stripes
  (metric 1.27 -> 0.90, visually gone); pat/rockGully/det/rocktex/butt/sun
  kills move nothing. GEOMETRY of the gate stack explains why: azFade dies at
  560 m cam distance, so rockRib's s84 0.50 strength floor — the only part of
  the paint alive below giantBand — is the ONLY rockRib output any street cam
  can ever see, and it paints the sub-540 m foothill front as regular frib
  columns. Fix: floor re-keyed mix(0.0, 0.95, giantBand). Giants (their
  ravines at giantBand ~1 inside 560 m) byte-similar old/new.
- ZIGGURAT NOTCH: s106's own diagnosis (s91 face-plane arete crossing the bake
  lattice) is the whole story — a straight diagonal max() junction at constant
  slope sampled per grid column yields UNIFORM risers+treads; s104's AZ-2048
  shrank them to ~2 px but kept them perfectly regular, and haze suppresses
  every competing cue. Fix: two wrap-safe 1-2-1 azimuth passes on the baked
  height grid (chamfer every 1-cell stair), BEFORE the detailed-normal bake so
  shading stays consistent. Flutes span 12-60 az cells (s94 kernel math), so
  they survive. ?hrelax=0 reverts. Verdict: stepped pyramid gone, crest reads
  as eroded rock; other silhouettes a touch more natural, giants crisp.
- SKY FLOATERS: NOT paint, NOT the ridge shader — the OUTSKIRT PROPS (scrub
  ring + farm huts, r 258-423). From a high cam the far-side props (670 m out,
  21 deg down) project ABOVE the full-haze rim band (29+ deg down); no prop
  placement can fix it (at 260 m up every outskirt distance is above the rim).
  Fade the whole band above 60 m render-camera height, keyed on the camera
  ACTUALLY BEING RENDERED: a renderer.render wrap at startup (cullStatic never
  fired for the sweep's detached cams). EffectComposer reaches renderer.render
  through the same own-property; harness render-disable captures/restores the
  wrap, so it composes with both. Verdict (s107_aerial): sky clean; the
  remaining rim fringe is foothill-cone tips in the haze band — terrain, reads
  as distant hills, accepted.
- Gates: build passes; bughunt clean; story 7/7 Rs 3350 posOk; perf desktop
  9223/9.71M, phone 2897/4.34M — inside the spawn-variance band.
- Harness lessons: (1) visibility keyed on the game camera is invisible to
  every detached-camera tool — key render-affecting state on the camera being
  rendered. (2) TDZ: pushing to a const declared later in the module is a
  boot crash; declare shared arrays before their first push site.
- Final sweep verdict: mtn street (the session's condemned pose) now reads as
  real massifs over clean rounded foothills — curtains, notch, specks all
  gone; boot/stupa, night, night_far hold; aerial sky clean. Known-left for
  the next session, ranked: (1) the aerial's "diorama dome" read — pastel
  faceted sky-dome polygons fill the upper half from high cams, and the tan
  field-belt rectangles on the plain are flat; both are the s101/s106
  accepted aerial state, untouched this session. (2) thamel_v sweep pose is
  an EMPTY block (no traffic/peds/signs visible) — either the pose or a real
  thin block; needs a census before rebuilding anything. (3) the s104_golden
  sweep pose spawns the camera inside a building (solid-brown frame) — a
  test-harness bug, not a game bug; move the pose to the street centreline.
