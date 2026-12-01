# Emberwild — Survive the Hollow Wood

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/TINYIUS/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/TINYIUS/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original 2D survival game that runs offline in a desktop browser from
static files. No build step, no network requests, no libraries — just a canvas, a
wanderer, and a wood that gets very dark at night.

## The game

You are a lone wanderer in the Hollow Wood. Gather by day, keep a fire lit by night,
and see how many dawns you survive.

- **A living world** — pines, rocks, berry bushes and mushroom rings scattered
  around a still pond, grass that sways, flowers, rain showers that roll in and
  pass. At night the stars come out and fireflies drift over the grass.
- **Day and night** — each day lasts 100 seconds of light and 50 of dark. Dusk warms
  the light; night swallows it except around you and your campfire. At dawn the
  wolves melt away.
- **Health and hunger** — hunger drains over about four minutes (faster in the rain);
  an empty belly eats your health. Eat berries and mushrooms, cook wolf meat at the
  fire, rest by a shelter to mend.
- **Gathering and building** — chop pines for wood, break rocks for stone, pick
  berries and mushrooms. Spend them on a **campfire** (5 wood, 3 stone — its light
  holds the wolves back), a **shelter** (8 wood, 2 stone — rest beside it to heal)
  and a **spike trap** (4 wood, 2 stone — wolves that cross it bleed).
- **The threat** — wolves prowl at night, circling your firelight and rushing you
  when they can. Swing the axe to drive them off; a fallen wolf leaves raw meat.
  Cook it — raw meat is a poor meal, cooked meat a good one. Bind a poultice
  (2 mushrooms, 1 berry) to mend a wound when the pack has already bitten.
- **Score** — days survived, wolves driven off, resources gathered.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Mouse | Aim |
| Click | Swing the axe |
| E (hold) | Gather beside a tree, rock, berry bush or mushroom ring |
| 1 | Build a campfire (5 wood, 3 stone) |
| 2 | Build a shelter (8 wood, 2 stone) |
| 3 | Eat berries |
| 4 | Cook raw meat at a campfire |
| 5 | Eat cooked meat |
| 6 | Eat mushrooms |
| 7 | Build a spike trap (4 wood, 2 stone) |
| 8 | Light a torch (2 wood, 1 mushroom) |
| 9 | Bind a poultice (2 mushrooms, 1 berry, heals 25) |
| P / Esc | Pause |
| M | Mute |
| Space / click | Start, restart |

## How to run

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser. The game plays with no
network request: every file it loads sits under `game/`, and all sounds are
synthesised in the browser with the Web Audio API.

## Layout

- `game/index.html` — the page and its canvas
- `game/src/config.js` — tuning: day length, costs, speeds, damage
- `game/src/random.js` — the seeded random source behind the world
- `game/src/audio.js` — synthesised sounds (chop, growl, fire, chimes)
- `game/src/world.js` — the rules: gathering, building, wolves, weather, hunger
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — everything drawn: the wood, the night, the HUD
- `game/src/shots.js` — the screenshot scenes (the game played forward by an autopilot)
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — hands the game in with the kit's `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game running in a browser

## License

MIT — see `LICENSE`.
