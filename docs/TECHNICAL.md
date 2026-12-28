# Technical Documentation

Describes what exists today. The full design is in
[`Mystery_OS_Blueprint_v2.1.md`](Mystery_OS_Blueprint_v2.1.md).

**Updated at:** M1

## Layout

| Path | Purpose |
|---|---|
| `index.html`, `src/main.tsx` | Entry point: restores the session, then renders the desktop |
| `src/desktop/window-manager.ts` | Window rules as pure functions, without React or storage |
| `src/desktop/session.ts` | Validation and repair of the saved session |
| `src/desktop/store.ts` | Desktop state, saving and browser resize |
| `src/desktop/*.tsx` | Shell, windows, taskbar, menus, clock, wallpaper, notifications |
| `src/applications/registry.ts` | Every application the desktop can open |
| `src/shared/` | Icons and the player-facing error messages |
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

## Desktop

**Adding an application:** create its folder in `src/applications/` and add an entry to
`registry.ts` with ID, title, icon, component, default and minimum size, and whether it allows
several windows. The desktop icon, start menu and taskbar come from that entry.

**Coordinates** are relative to the usable area, which is the viewport without the taskbar.
`bounds` always holds what is on screen. `restoreBounds` exists only while a window is maximized
and is not changed by a browser resize; it is adjusted on restore, only if it no longer fits.

**Session.** Open windows and unsaved text are saved in `localStorage`, under
`mystery-os.desktop`, at most every 200 ms and when the page closes. Damaged data starts an empty
desktop. Windows of applications that no longer exist are dropped. An application keeps unsaved
text by reading `drafts[windowId]` and calling `setDraft`. Closing a window discards its text.

**The two test windows** (`text-test` and `window-test`) are temporary and leave when real
applications arrive.

## Decisions

- **Windows render in opening order and are layered with `z-index` from `stack`.** Reordering the
  DOM would drop focus and scroll position.
- **The whole title bar stays inside the usable area,** so its buttons are always reachable. The
  bottom of a window may go behind the taskbar.
- **Editable text keeps the browser's right-click menu,** which provides copy, paste and spelling.
  Everything else uses the system menu.
- **Resize handles sit outside the window frame.** Its rounded corners also clip mouse input.
- **The file association registry of blueprint 11.2 is not here yet.** It arrives with files, in M2.

- **TypeScript runs directly in Node.js.** Scripts in `tools/` have no build step. This needs
  Node.js 22.18 and only erasable syntax, which `erasableSyntaxOnly` enforces.
- **Two TypeScript projects.** `tsconfig.app.json` covers `src`, without Node.js types.
  `tsconfig.node.json` covers tools, tests and configuration files.
- **Browser tests use the installed Edge** and the real ports, against both the development
  server and the production build.
- **The strict port test passes `--bypass-lock`.** Vite has its own lock against a second Vite
  process, which would otherwise hide whether `strictPort` works.
