# Mystery OS

Personal, single-player digital forensics game that runs in a desktop browser.
The specification is [`docs/Mystery_OS_Blueprint_v2.1.md`](docs/Mystery_OS_Blueprint_v2.1.md).

**Status:** M8, the first improvements (N1) and the "Sala de perícia" look are done. The plan is in `docs/PLANO.md`.

## Play

The player's guide, in Portuguese, is [`docs/GUIA_DO_USUARIO.md`](docs/GUIA_DO_USUARIO.md).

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

The player puts `.mystery` files in `casos/`, and the game installs them. Git ignores everything there and
every `.mystery` and `.mystery-author` file, except the public `smoke-case` fixture. Keep author files outside
this folder.
