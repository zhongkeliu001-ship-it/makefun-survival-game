# Castaway Isle — Island Survival

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![make.fun rank](https://make.fun/badge/best-survival-game-20261130-2200/zhongkeliu001-ship-it/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![make.fun reward](https://make.fun/badge/best-survival-game-20261130-2200/zhongkeliu001-ship-it/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

Washed ashore with nothing but an axe. Survive **5 nights** on a tropical island until the rescue boat comes at dawn on day 6.

## How to play

Serve the game locally and open it in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network requests at runtime — everything is static files under `game/`, and all sound is synthesised with WebAudio.

## The island

- **Day:** gather wood from palms, stone from rocks, berries from bushes, coconuts from palms, and fish from the shallows at the water's edge. Resources regrow over time.
- **Build:** a **campfire** (3 wood + 2 stone) lights the night and keeps wolves at bay, and lets you cook fish; a **shelter** (5 wood) lets you sleep through the night and heal; a **torch** (2 wood) carries light with you.
- **Night:** wolves hunt from the treeline. Stay by the fire, carry a torch, or swing your axe (2 hits drives one off — and leaves meat behind).
- **Hunger:** eat berries, coconuts, fish, cooked fish or meat (keys 1–5). An empty stomach drains your health.
- **Win:** survive until dawn on day 6 and the rescue boat spots your campfire smoke.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Click | Walk there, or gather a resource you click on |
| E | Gather / chop / pick / catch the nearest resource |
| Space | Swing the axe |
| Q | Choose what to build (campfire → shelter → torch) |
| B | Build the selected structure |
| C | Cook a fish at the campfire |
| R | Sleep in the shelter until dawn (night only) |
| 1–5 | Eat berry / coconut / fish / cooked fish / meat |
| P / Esc | Pause |

## License

MIT — see [LICENSE](LICENSE).
