# Gobble Run — The Great Thanksgiving Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/yorstann/gobble-run/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/yorstann/gobble-run/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Entry for make.fun's **Make the best turkey escape game**
(`turkey-run-game-01`, $250 shared by the top 20).

Tom the turkey has heard the farmer sharpening the carving knife. Run.

## The game

A side-scrolling runner through a golden-hour farm, in three zones —
**Barnyard**, **Cornfield** and **Forest Edge** — ending at the **Freedom**
gate at 1,400 m. The farmer chases from behind: every stumble brings him
closer, and if he catches up, dinner is served.

- **Jump** (Space / ↑ / W / tap) — variable height, plus a double jump in
  the air. **Slide** (↓ / S) under low branches.
- **Obstacles:** fences, hay bales, pumpkins, scarecrows, rolling pins, the
  glowing **oven** and the swinging **carving knife**.
- **Pickups:** corn (+50), golden feathers (+150, refresh the double jump),
  rare pie slices (+1 life).
- **Lives and danger:** 3 hearts, and a farmer-danger bar — hits cost a
  heart and pull the farmer closer; corn pushes him back.
- **Juice:** squash-and-stretch turkey, feather bursts, dust, floating
  score popups, screen shake, parallax dusk scenery, synthesized WebAudio
  (gobbles, coin pops, a victory fanfare) — no audio or image files, so the
  game plays fully offline from its own files.

## Play it

```sh
node serve.ts        # or: python3 -m http.server
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are deterministic renders of the game's own code:
`?shot=start`, `?shot=play`, `?shot=oven`, `?shot=end` (with `&seed=1`).
Headless playtests run with `?test=1` — an auto-player jumps, slides and
times the knife, and reports the run in `#test-results`.
