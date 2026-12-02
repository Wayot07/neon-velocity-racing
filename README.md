# NEON VELOCITY — Night Racing

[![competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Wayot07/neon-velocity-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Wayot07/neon-velocity-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original pseudo-3D night racer for the [best racing game competition](https://make.fun/bounty/best-racing-game-20261202-2000): pick one of three tracks, beat five AI rivals over three laps, and grab the glowing nitro canisters on the road — brake late, win big.

## How to play

- **1 / 2 / 3 or click a card** — pick a track on the title screen
- **Space / click** — start the race, restart after the finish
- **← → or A D** — steer
- **Auto-accelerate** — the car always drives; **↓ / S** brakes for the corners
- **Shift** — spend a nitro charge for a boost
- **P** — pause, **R** — restart, **M** — mute

Three tracks play differently: Sunset Strip (gentle sweepers), Neon City (tight S-curves) and Volcano Pass (hairpins and hills). Five rivals — VEX, NOVA, ORION, LYRA, JOLT — each with their own colour, pace and racing line, and a rubber band that keeps the field close for a whole race. Off the road the car crawls at 45% speed, so the dirt is slow but never a trap. Contact with a rival costs speed; nitro canisters on the racing line are worth fighting for.

## Tech

Vanilla canvas + WebAudio, no engine, no network, no external assets. All art is drawn in code, all sounds and the bass-pulse music are synthesised. Play it with `node serve.ts` and open http://localhost:8080.

Source layout: `game/src/config.js` (tuning + tracks + rivals), `random.js` (seeded RNG), `input.js` (keyboard + mouse), `audio.js` (synth sounds + music), `track.js` (segment road builder), `world.js` (race simulation, laps, rivals, nitro), `render.js` (pseudo-3D road + HUD + screens), `shots.js` (screenshot scenes + autopilot), `main.js` (loop + screens).
