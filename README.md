# speedcubing-algorithms

SpeedCubing Algorithms

Preview [Speed-Cubing App](https://nmatei.github.io/speedcubing-algoritms/)

## Features

- [x] Select pairs of algorithms to show (F2L/OLL/PLL)
- [x] Print current view
- [x] Show one algorithm in popup (+scramble)
- [x] Mark algorithm as Favorite
- [ ] Show algorithms for beginers
- [x] Mark algorithm as Known, show only Known or To learn
- [x] Timer inside each algorithm, the result can be added to its average
- [x] Simple timer with a random scramble, for 2x2 to 7x7, 3x3 OH, Megaminx, Pyraminx, Skewb, Square-1 and Clock, with the times kept for each cube, 5 on a row, and `+2` / `DNF` for a solve
- [x] Delete single times of the simple timer (the pencil button)
- [x] The open algorithm or timer stays after a refresh (`#OLL-22`, `#timer`, `#timer/OLL-22`)
- [x] Sort by algorithm average (to practice the slowest)
- [x] Report with the progress of each set, the slowest algorithms, the ones to learn and the ones without a time
- [x] Filters as chips, in a panel (a bottom sheet on phones); main buttons at the bottom on phones
- [ ] Add 4x4 algorithms
- [ ] Add 5x5 algorithms
- [x] Face: one face with random colors to copy on the cube (`#face`), from nmatei.github.io
- [x] Face and Report are pages (`#face`, `#report`), the buttons show the page that is open
- [ ] Login (the page only says it is coming soon)


## Development

```
npm install
npm start
```

`npm start` serves the app locally and reloads the browser when files change.

- [AGENTS.md](AGENTS.md) - instructions for AI coding agents
- [Code style](.docs/CODE-STYLE.md) - conventions used in this code
