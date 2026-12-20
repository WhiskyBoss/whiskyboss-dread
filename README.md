# WHISKYBOSS DREAD — Site #1008

A very scary, hard-to-pass first-person horror game built for phones.
Live: https://whiskyboss.github.io/whiskyboss-dread/

You wake in St. Mercy Hospital, abandoned after the fire. Something in the
dark hunts by sound and light, learns where you hide, and gets faster and
angrier with every objective you complete.

## How to play
- **Phone:** left thumb joystick to move, drag right side to look, USE to
  interact (hold USE at the altar). LIGHT / RUN / CROUCH toggles on screen.
- **Desktop:** WASD + mouse drag, Shift run, C crouch, F flashlight, E use.

## Objective chain
1. Find 3 fuses → 2. Restore power at the generator → 3. Take the brass key →
4. Collect 3 ritual dolls → 5. Burn them at the altar (hold USE, it will come) →
6. Run to the exit.

Item, locker, altar, exit and entity spawns are randomized per seed; every
generated run is verified completable by BFS reachability. Seeds are shareable.

## Difficulty
- **Story** — slower entity, more supplies, checkpoints.
- **Nightmare** (default) — the intended experience. Hard.
- **One Life** — no checkpoints, scarce supplies, fastest entity. Good luck.

## Systems
- Raycast first-person renderer with dynamic resolution scaling for phones.
- Entity AI: lurk → stalk → hunt → search; detects light, noise, crouching,
  hiding; remembers your locker habits and checks them first.
- Sanity: darkness and proximity drain it; low sanity brings hallucinations,
  whispers and inverted controls.
- Flashlight with a dying battery; scarce batteries and sedatives.
- Fully procedural WebAudio: heartbeat, binaural-ish whispers, footsteps
  (yours and its), drone, stings. Headphones strongly recommended.
- Photosensitivity warning + Reduce Flash setting; volume control;
  pause on tab hide; best time / escapes in localStorage.

## Tests
`node tests/test-dread.js` — 4,489 assertions: solvability across 180
seed/difficulty combinations, entity AI, detection, objective chain,
checkpoints, sanity, collision.

## Copyright
Copyright © 2026 WhiskyBoss. All Rights Reserved. No copying, modification
or redistribution without permission. Licensing inquiries via GitHub issue:
https://github.com/WhiskyBoss/whiskyboss-dread/issues
Fingerprint: WHISKYBOSS-DREAD-1008-3C5C22A6D812402C
