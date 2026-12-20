# SWARMWARD: 9 sorties, 18 stages, 3 locust fronts, 16 refits, 20 feats — spraying the Auric Steppe's wheat towns ahead of the swarm

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![live rank](https://make.fun/badge/best-flight-game-20261220-1200/AstraNex325/swarmward-flight-game/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![live reward](https://make.fun/badge/best-flight-game-20261220-1200/AstraNex325/swarmward-flight-game/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

You fly the Amberwing Duster, a crop-spraying aircraft working the wheat
towns of the Auric Steppe in locust season. Three swarm fronts roll north
across the steppe during the season, and every strip the wall passes
closes behind it. Each of the 9 sorties has 2 stages: spray a marked
wheat block low with the boom on, then put the aircraft down at the
destination strip — if the front closes it while you are airborne, you
choose on the spot: push through the swarm and pay in airframe, or
divert around the wall and pay in fuel.

## Systems

- **Weather front** (`game/src/weather-front.js`): each front advances,
  closes strips, marks others at risk with minutes-to-closure, and prices
  the divert-vs-push decision before you commit.
- **Per-part damage** (`game/src/damage-model.js`): 7 parts — engine,
  left/right wing, gear, flaps, spray boom, windscreen. A chewed wing
  rolls you, a clogged intake starves power, bent gear makes the next
  arrival a gamble. The swarm, firm arrivals and drift all write here.
- **Fuel planning** (`game/src/fuel-plan.js`): burn by throttle, a 15%
  reserve, range and divert arithmetic, and a pre-flight fuel plan on the
  briefing card.
- **Refit catalog** (`game/src/refit-catalog.js`): 16 refits bought with
  harvest scrip between sorties — intake screens, armoured leading edge,
  fine-mist nozzles, long-range tank, GPS spray guide and more. Every
  effect key is read by the flight, damage or fuel systems.
- **Landing grade** (`game/src/landing-grade.js`): sink rate, centreline,
  touchdown point, speed discipline, drift and bounces scored A–F with
  check-pilot notes; the grade scales your pay.
- **Flight recorder** (`game/src/flight-recorder.js`): altitude, speed,
  fuel and swarm-density trace with events pinned where they happened,
  drawn on the debrief screen.
- **Career log** (`game/src/career-log.js`): every sortie writes a season
  line; 20 feats remember how you flew. The season persists locally.

The steppe itself is procedural: a patchwork of wheat and pivot-irrigated
circles, the River Sarn, grain towns with silos around 9 strips, and the
amber wall of the swarm with individual locusts when you are close.

## Controls

- Arrow keys: roll and pitch (A/D also roll)
- W / S: throttle up / down
- F: flaps (up / half / full)
- Space: spray boom on
- B: brake on the ground
- Mouse drag: steer
- 1 / 2: push through / divert when the front closes your strip
- Enter: fly the next sortie; 1–6 in the debrief buy refits

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored
make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are deterministic renders via `?shot=map|flight|decision|report`
(see `shots.json`).
