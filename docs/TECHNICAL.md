# Technical Documentation

Describes what exists today. The full design is in
[`Mystery_OS_Blueprint_v2.1.md`](Mystery_OS_Blueprint_v2.1.md).

**Updated at:** M0

## Layout

| Path | Purpose |
|---|---|
| `index.html`, `src/main.tsx`, `src/App.tsx` | Entry point and placeholder screen |
| `src/index.css` | Tailwind and the color tokens from blueprint 11.3 |
| `tools/check-port.ts` | Port check that runs before `dev` and `play` |
| `tests/e2e/` | Browser tests |
| `Jogar Mystery OS.cmd` | Double-click launcher |

Unit tests sit beside the code they test, as `*.test.ts`.

## Startup

`npm run dev` and `npm run play` first run `tools/check-port.ts`, which prints a message in
Portuguese if the port is taken. `strictPort` in `vite.config.ts` is the actual guarantee.
`play` always rebuilds before serving, so it never shows an old build.

The launcher runs `npm ci` if Vite is not installed, then `npm run play -- --open`.

## Decisions

- **TypeScript runs directly in Node.js.** Scripts in `tools/` have no build step. This needs
  Node.js 22.18 and only erasable syntax, which `erasableSyntaxOnly` enforces.
- **Two TypeScript projects.** `tsconfig.app.json` covers `src`, without Node.js types.
  `tsconfig.node.json` covers tools, tests and configuration files.
- **Browser tests use the installed Edge** and the real ports, against both the development
  server and the production build.
- **The strict port test passes `--bypass-lock`.** Vite has its own lock against a second Vite
  process, which would otherwise hide whether `strictPort` works.
