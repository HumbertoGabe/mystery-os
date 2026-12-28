# Mystery OS

Personal, single-player digital forensics game that runs in a desktop browser.
The specification is [`docs/Mystery_OS_Blueprint_v2.1.md`](docs/Mystery_OS_Blueprint_v2.1.md).

**Status:** M5. The first case did not pass the gate, so the game now reacts to discoveries and the verifier demands variety. A new case is written elsewhere.

## Play

Double-click `Jogar Mystery OS.cmd`. It installs dependencies on first use, builds the game,
starts it and opens the browser. Keep its window open while playing.

## Develop

Requires Node.js 22.18 or newer and Microsoft Edge (used by the browser tests).

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Development server at `http://localhost:5190` |
| `npm run play` | Production build and preview at `http://localhost:4190` |
| `npm run build:fixture` | Rebuild the public `smoke-case` after changing its source |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests; close the game and the development server first |
| `npm run check` | Lint, type check, unit tests, build and browser tests |

## Documentation

- [Technical documentation](docs/TECHNICAL.md)
- [Dependencies](docs/DEPENDENCIES.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

## Fixed addresses

The browser stores saves separately for each address, port included. Both ports are fixed, and
starting on a taken port fails instead of moving to another one. Always use `localhost`, never
`127.0.0.1`.

## Sealed cases

Keep `.mystery` and `.mystery-author` files outside this folder. Git ignores them, except the
public `smoke-case` fixture.
