# Emberfield Cup

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/shania00123/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/shania00123/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
Bounty: https://make.fun/c/best-soccer-game-20261207-1600

An original five-a-side soccer game under the floodlights at Foxglade Park. It runs offline from static files with no network request.

## Play

Open `game/index.html` in a desktop browser, press Enter or click to kick off, and play the Emberfield Foxes against the Thornwick Badgers. Two 45-minute halves (one real second is one game minute); full time blows at 90:00 and the result screen follows.

- **Move** — WASD or arrow keys. **Sprint** — Shift (drains stamina; tired legs run slower and shoot softer).
- **Pass** — X, or click a teammate (or open grass) to pass there. Passes travel flat and are led ahead of the receiver's run.
- **Shoot** — hold C to charge, release to strike. A charged shot rises and bends toward the far corner.
- **Tackle** — Space lunges at the ball carrier.
- **Pause** — P. **Mute** — M.

The Foxes player nearest the ball is yours (white ring); teammates make support runs, press as a team when defending, and the keepers track the ball and dive at shots. The crowd sways in the stands and leaps when the ball crosses the line.

## Files

- `game/index.html` — page and controls
- `game/src/config.js` — every tuning number: pitch, teams, speeds, stamina, clock
- `game/src/random.js` — seeded generator, so a screenshot seed always stages the same frame
- `game/src/input.js` — keyboard and mouse, plus the scripted stand-in the screenshots steer through
- `game/src/audio.js` — all sounds made in code with WebAudio: kick, whistle, crowd, goal horn
- `game/src/crowd.js` — the stands: seats, shirts, sway, and the wave after a goal
- `game/src/pitch.js` — stripes, markings, and the two goals with nets
- `game/src/ball.js` — ball physics: roll, lift, bounce, and the motion trail
- `game/src/players.js` — the footballers: movement, stamina, AI, passing, shooting, tackling
- `game/src/match.js` — the match: clock, score, kickoff, goal, throw-in, half time, full time
- `game/src/render.js` — everything painted: players, ball, scoreboard, clock, banners, screens
- `game/src/shots.js` — the screenshot scenes, staged by playing the real match forward
- `game/src/main.js` — boot and the one loop
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `vendor/` — make.fun game dossier library copy
- `screenshots/` — browser renders of the game; the first by name is the cover
- `LICENSE` — MIT license

## Originality

Teams, names, art drawn in code and sounds generated in code are original to this entry.
