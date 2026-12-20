# WHISKYBOSS DREAD — Site #1008

A very scary, hard-to-pass first-person horror game built for phones.
Live: https://whiskyboss.github.io/whiskyboss-dread/

You wake in St. Mercy Hospital — basement, ground, second, third floor and
chapel. Something in the dark hunts by sound and light, learns your hiding
spots, your routes and your item habits, fakes footsteps, cuts the power,
locks doors and sets traps. Later, the Child giggles — and tells it where
you are. Four endings. Most people do not escape.

## Graphics & control
- **Real 3D (Three.js)** with dynamic flashlight spotlight + shadows,
  procedural canvas textures (peeling paint, blood, rust, wet reflective
  tiles), exponential fog, dust motes in the beam, animated entity/child
  models with particle trails, storm lightning through windows, film grain,
  lens dirt, chromatic aberration on sanity loss, head-bob/breathing sway,
  sprint FOV kick. Graceful fallback to the built-in raycaster if the CDN
  or WebGL is unavailable (or pick "Retro Raycaster" in settings).
- **Quality presets** Ultra/High/Medium/Low with auto-detect, dynamic
  resolution scaling to hold 60fps, FOV slider.
- **Touch:** analog joystick with deadzone, look-drag with inertia +
  sensitivity slider, contextual action button, quick-use item wheel,
  gyro look option (permission-gated), haptic heartbeat/jumpscare feedback,
  left-handed mode, button-size slider, auto-run toggle.
- **Desktop:** WASD + mouse drag, Shift run, C crouch, F flashlight, E use,
  I bag, M map, R quick wheel, T throw, Q peek, U UV.
- **Audio:** fully procedural WebAudio with generated-impulse reverb,
  spatial panning, rain, thunder, drips, heartbeat, whispers, giggles.
  Headphones strongly recommended.

## The hospital
- 4 floors connected by stairwells, a power-dependent elevator (it breaks
  down; it can ride it after you) and vents (slow, loud, it can follow).
- Locked wings (keypad / keycard / brass key), security office with camera
  monitors (cameras can be knocked out), map pieces to find per floor.
- Randomized quest graph per seed: fuses + fuel → rewire the generator →
  keycard → pharmacy recipe → safe → morgue dolls → chapel bell → altar
  ritual → escape. Parallel chains interleave differently every run.
- Puzzles: fuse-box wiring order, keypad code, safe combination, chapel
  symbol sequence, generator fuel management. Codes hide in notes.
- 8-slot inventory, crafting (sedatives, flares, charged fuses, bandages),
  stamina (panting is loud), injuries/limping, thrown-bottle distractions,
  door barricades it breaks through, hiding in lockers / under beds & desks,
  peeking, noise + light meters.
- 8 lore notes telling the St. Mercy story; endings: escape, banish,
  become the entity (wear the mask), and a secret ending.
- Meta: achievements, unlockable UV light / motion sensor / quiet shoes,
  daily seed challenge, best time per seed, New Game+ modifiers
  (permadeath, candle mode, it always knows your floor).
- Every generated run is verified completable: multi-floor BFS reachability
  plus quest-graph dependency check. Seeds are shareable.

## Difficulty
- **Story** — slower entity, more supplies, checkpoints.
- **Nightmare** (default) — the intended experience. Hard.
- **One Life** — no checkpoints, scarce supplies, fastest entity. Good luck.

Photosensitivity warning + Reduce Flash setting; volume control;
pause on tab hide; settings/stats in localStorage.

## Tests
`node tests/test-dread.js` — 12,416 assertions: multi-floor solvability
across 120 seed/difficulty combinations, quest graph, inventory/crafting,
entity + Child AI, tricks/traps/barricades/vents/elevator/cameras, puzzles,
all four endings, NG+ modifiers, meta unlocks, quality/control helpers.

## Copyright
Copyright © 2026 WhiskyBoss. All Rights Reserved. No copying, modification
or redistribution without permission. Licensing inquiries via GitHub issue:
https://github.com/WhiskyBoss/whiskyboss-dread/issues
Fingerprint: WHISKYBOSS-DREAD-1008-3C5C22A6D812402C
