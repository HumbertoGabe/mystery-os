# Technical Documentation

Describes what exists today. The full design is in
[`Mystery_OS_Blueprint_v2.1.md`](Mystery_OS_Blueprint_v2.1.md).

**Updated at:** M4

## Layout

| Path | Purpose |
|---|---|
| `index.html`, `src/main.tsx` | Entry point: restores the session, then renders the desktop |
| `src/desktop/window-manager.ts` | Window rules as pure functions, without React or storage |
| `src/desktop/session.ts` | Validation and repair of the saved session |
| `src/desktop/store.ts` | Desktop state, saving and browser resize |
| `src/desktop/*.tsx` | Shell, windows, taskbar, menus, clock, wallpaper, notifications |
| `src/applications/registry.ts` | Every application the desktop can open |
| `src/desktop/associations.ts` | Which application opens each extension |
| `src/services/vfs/` | Virtual file system |
| `src/services/crypto/` | AES-GCM, key derivation, canonical answers, protected files |
| `src/services/forensics/` | ZIP extraction and embedded metadata |
| `src/services/evidence/` | Evidence, custody log, extraction, protected files |
| `src/services/clock/` | Investigation time |
| `src/case-engine/` | Package format, validation, installed cases, grading, reports |
| `tools/case-builder/` | Turns a case source into a `.mystery` file |
| `fixtures/smoke-case/` | The public test case: source and built package |
| `src/storage/database.ts` | Database schema, versions and the initial workstation |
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

**Opening files.** `openEntry` in `src/desktop/entries.tsx` is the single way in. The extension
decides the application, through the `opens` list each one declares in `registry.ts`. A window keeps
its file ID in `params.fileId`, so opening the same file again focuses that window.

## Files

`createVfs` in `src/services/vfs/vfs.ts` holds every rule. It extends blueprint 10.3 with
`volumes`, `ancestors`, `listTrash` and an optional name for `copy`. Applications use the shared
instance from `workspace.ts`, through `useLive`, which repeats a query when its data changes.

- An item in the trash has a null parent and a `TrashRecord`. Its children stay attached to it.
- Copies share bytes. Writing creates new bytes, and bytes without references are deleted. The bytes
  a copy started from (`origin.initialBlobId`) count as a reference.
- Names are compared exactly, after Unicode normalization. Search ignores case and accents.
- The root, Área de trabalho, Documentos, Casos and case folders cannot be renamed, moved or deleted.
- Restoring uses a numbered name if the old one was taken.

**Notes** save 600 ms after typing stops and when the window closes. A new note becomes a file in
Documentos on its first save. If its file was deleted, the text goes to a new file.

## Cases

**Reading.** `readPackage` checks limits, structure, schemas and references in memory, and returns
either the whole case or an error whose detail has only IDs and field paths. `createCases` then
stores everything in one transaction.

**IDs.** Item IDs are unique only inside a case, so the database stores `<case>:<item>`. Use
`storedId` and `splitStoredId` from `src/case-engine/ids.ts` at the border. Bytes also carry a batch
ID per import, so updating a case cannot change the bytes under an existing copy.

**Mounting.** Importing stores every device unmounted. Opening a case mounts the devices the player
has received, and only for that case. `vfs.volumes()` lists mounted volumes only.

**Case folder.** Opening a case for the first time creates its folder inside Casos, with the fixed ID
`case-folder:<case>`. Resetting deletes it, what was deleted from it, and the progress.

**Clock.** While a case is open, the taskbar shows its fixed date and time.

**Building.** `node tools/case-builder/cli.ts <folder> <output.mystery>` reads `source.ts` from the
folder and ends by running the game's own reader on the result. The fixture uses predictable random
bytes to be reproducible; real cases never do. A test fails if the fixture is out of date.

**Database versions.** Never edit a released version in `database.ts`. Add the next one, with an
upgrade and a test that starts from the old version.

## Investigation

**Services.** `src/case-engine/workspace.ts` creates the ones the game uses: `cases`,
`investigation` and `reports`. Slow work (hash, key derivation, extraction) always finishes before
the transaction that saves it.

**Identity.** A device file is its own item. A copy carries the item in `origin`. An extracted or
decrypted file has a derived ID and a row in `derived`, which survives deleting the file. What comes
out of a changed copy gets no origin, because it is not what the device holds.

**Custody.** `actions` logs what the player does to any item, evidence or not. The custody log of a
piece of evidence is the part of that log about its item and the items it came from. The first use of
a tool on an item is recorded; repeated uses are not.

**Closed cases.** Evidence and answers cannot change. A report is a complete copy of what it shows, so
it survives a reset or an update of the case.

**Grading.** `report.ts` derives one digest per answered question and tries the endings in declared
order. Answers become text only in `src/services/crypto/canonical.ts`, shared with the builder.
`reports.draft` leaves out salts, digests and accepted evidence, so no screen can show them.

**Investigation time** counts while the page is visible and used in the last five minutes. It is
saved every 10 seconds and with each recorded action.

**No hints about content.** "Extrair" and "Abrir com Cofre" are offered for every file. Showing them
only where they work would reveal a disguised file.

**Case source.** File content can be text, bytes, a ZIP or a protected file, nested. Questions list
every accepted answer, and endings list the accepted answers per question. See
`tools/case-builder/source.ts` and the fixture.

## Decisions

- **Windows render in opening order and are layered with `z-index` from `stack`.** Reordering the
  DOM would drop focus and scroll position.
- **The whole title bar stays inside the usable area,** so its buttons are always reachable. The
  bottom of a window may go behind the taskbar.
- **Editable text keeps the browser's right-click menu,** which provides copy, paste and spelling.
  Everything else uses the system menu.
- **Resize handles sit outside the window frame.** Its rounded corners also clip mouse input.
- **Functions given to Dexie are declared `async`.** Dexie checks the declaration to follow native
  awaits. Without it, queries fail now and then with `PrematureCommitError`.
- **Notes refuse files that are not valid UTF-8,** because saving would damage them. The viewer shows
  them using the old Windows encoding.

- **TypeScript runs directly in Node.js.** Scripts in `tools/` have no build step. This needs
  Node.js 22.18 and only erasable syntax, which `erasableSyntaxOnly` enforces.
- **Two TypeScript projects.** `tsconfig.app.json` covers `src`, without Node.js types.
  `tsconfig.node.json` covers tools, tests and configuration files.
- **Browser tests use the installed Edge** and the real ports, against both the development
  server and the production build.
- **The strict port test passes `--bypass-lock`.** Vite has its own lock against a second Vite
  process, which would otherwise hide whether `strictPort` works.
