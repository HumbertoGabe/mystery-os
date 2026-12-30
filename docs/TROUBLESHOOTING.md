# Troubleshooting

**Updated at:** N1, the first round of improvements after M8

## "A porta 4190 já está em uso" (or 5190)

Another program holds the port, usually the game itself in another window. Open
`http://localhost:4190` to check. Otherwise, find the program in PowerShell and close it:

```powershell
Get-Process -Id (Get-NetTCPConnection -LocalPort 4190 -State Listen).OwningProcess
```

Do not change the port: saves belong to the address, port included.

## "Found another Vite ... process for this project"

Vite is already running for this project. The message gives its address and process number (PID).
Close that window, or end that process.

## The page does not load

The launcher or `npm run play` window was closed. Start it again and keep it open.

## The desktop opens without the previous windows

- Wrong address: use exactly `http://localhost:4190` (5190 in development).
- The saved session was damaged or cleared by the browser. The desktop starts empty on purpose.

## The desktop opens, but a window makes it unusable

Clear only the saved windows and unsaved text. In the browser console (F12), on the game page:

```js
addEventListener("pagehide", () => localStorage.removeItem("mystery-os.desktop"));
location.reload();
```

## "Não foi possível salvar"

The browser refused to write, usually because its storage is full or blocked for this address. Copy
any unsaved text elsewhere before reloading.

## "Não foi possível acessar os arquivos"

The database could not be read. Reload the page. If it persists, open the browser console (F12): the
line that starts with `storage` names the error.

- `PrematureCommitError`: a programming error. A function given to Dexie is not declared `async`.

## The game has a problem and the cause is not clear

In Configurações, "Exportar diagnóstico" saves a file with versions, IDs, events and the last 50 errors. It has no
case content, so it can be read and shared.

| Code | Meaning |
|---|---|
| `APP_CRASH` | A window failed. The detail has the application, the error type and the place in the code |
| `UNCAUGHT`, `UNHANDLED` | An error outside a window |
| `STORAGE` | The database refused a read or a write |
| Others | The same codes as the notifications, listed in `src/shared/errors.ts` |

## "Este aplicativo parou de funcionar"

"Abrir de novo" starts that window again. If it fails again, export the diagnostics and look for `APP_CRASH`.

## The search does not find something

It leaves out, on purpose, hidden items, protected or compressed content, files whose name says they are not
text, and text files over 2 MB. It shows up to 100 results of each kind.

## A backup cannot be restored

Nothing changes in the game when a backup is refused.

| Code | Meaning |
|---|---|
| `NOT_A_BACKUP` | Another kind of file, or an incomplete copy |
| `NEWER_BACKUP` | Made by a newer version. Update the game |
| `DAMAGED_BACKUP` | The content was changed, or something it refers to is missing |

## A restored case does not appear

The backup was made without the installed cases. Import the same `.mystery` file: the progress is waiting.

## The progress is gone

- Check the address: `http://localhost:4190`.
- The browser may have cleared its data. Restore the last backup in Configurações.

## No "Pedir uma dica" in the report

The mode is Realista, or the case was built without hints.

## A case cannot be imported

The notification explains the reason to the player. The browser console (F12) has a line that starts
with `case import`, with the error code and an ID or field path, never case content.

| Code | Meaning |
|---|---|
| `NOT_A_PACKAGE` | Not a case, or an incomplete download |
| `TOO_LARGE` | Over 60 MB packed, 150 MB unpacked or 2,000 files |
| `NEWER_FORMAT` | Built for a newer version of the game |
| `INVALID_CONTENT` | Damaged, or built incorrectly. The detail names the field or ID |
| `QUOTA_EXCEEDED` | The browser ran out of space |

## A case in the `casos` folder does not appear

- The game looks when it opens and when its window gets focus. Click on another window and come back.
- The name must end in `.mystery`, directly in the folder and not in a subfolder.
- A game started before this folder existed must be closed and opened again.
- An older version than the installed one is ignored. A new version that needs a reset is not installed by
  itself: use **Importar caso**, which asks first.
- A case that was deleted in the Case center does not come back by itself while its file stays in the folder. Use
  **Importar caso**, or take the file out, go to the game, and put it back.
- A notification explains any other problem, once each time the game opens. The codes are above.

## A test says the fixture is out of date

Run `npm run build:fixture` after changing `fixtures/smoke-case/source.ts` or the package format.

## A protected file does not open with the right password

The game shows the same message for a wrong password and for damaged data, on purpose. To tell them
apart, use the fixture: `segredo.cofre` opens with `Águia 7`, in any case, with or without the
accent. If that fails too, the problem is in the platform: run `npm test`.

## A right answer is not confirmed

Builder and game must turn an answer into the same text. After changing
`src/services/crypto/canonical.ts`, every case built before the change must be built again.

## `renderImage` does not start

It needs Microsoft Edge, like the browser tests. A picture that comes out blank usually points to an
address on the internet: the network is blocked, so pass it with `dataUrl`.

## The builder says "Nothing was written"

Each `failure:` line names the ID and the problem.

| Failure | Usual cause |
|---|---|
| `does not show in the file` | The clue was declared but the file does not contain it exactly |
| `has a source that does not exist` | Wrong ID, or wrong path inside a ZIP |
| `cannot be reached` | Facts that depend on each other, or a device the player never receives |
| `too little happens`, `too little variety`, `plain reading` | The case would be boring. See `CASE_DESIGN.md` |
| `can never fire`, `can never be revealed` | The rule waits for something out of reach, or that only it gives |
| `source N does not show in the file` with `decodes` | The steps are in decoding order, a key is wrong, or `input` is not written in the item. Use `encodeSteps` |
| `can never fire` with `analyzed` | The rule waits for a message, and tools only open files |
| `has no hints`, `has an empty hint` | Every fact of a question needs three texts in `hints` |
| `never counts as reached` | `reachedWhen` waits for something the player can never do |
| `counts as reached from the start` | `reachedWhen` holds before the player does anything, so the hint is never given |
| `has hints that q-… never gets to` | Facts that wait for each other in `needsFacts` |
| `has a hint for q-…` | The hint names a question that its fact is not in `requiredFor` of |
| `is never delivered` | No rule has `deliverToInbox` for the message |
| `has an attachment on a device that never arrives` | The rule that delivers the message lacks `addDevice` |
| `cannot be proven` | Fewer reachable accepted items than `minimumEvidence` |
| `does not open` | An earlier ending already accepts the same answers |
| `never shows its proven version` | `whenProven` on a wrong answer |
| `never shows its not proven version` | No selecting question asks for evidence |

## Missing packages or strange errors after an interrupted install

Close the game and reinstall exactly what the lock file lists:

```powershell
npm ci
```

## Browser tests fail before running

- Port taken: close the game and the development server. The tests use the same ports.
- Edge not found: the tests use the installed Microsoft Edge.

## A PDF does not open

"Não foi possível mostrar como PDF" is expected when the file is something else with that name, is damaged or asks for a
password. If no PDF opens, not even the one of the test case, the library is missing: run `npm install` and build again.

## The room does not move, or there are no animations

The room stands still while a window is open or with the plain wallpaper. Nothing at all moves when Windows has the animation effects off
(Settings, Accessibility, Visual effects). The browser tests also run with reduced motion.

## A mini-game does not come up

Expected when that content was already solved in the case, when "Mini jogos ao extrair e decodificar" is off in
Configurações, or when the file cannot be extracted. The lock never comes up while the system asks for reduced
motion. Resetting the case makes every game come up again.

## The case does not answer to a contradiction on the Quadro

Expected for a pair that the case does not care about. It also stays silent when the same pair was already marked
before, when one of the cards is not evidence, and in a case written before this feature. If the case is meant to
react, look for its rule with `node tools/case-play/cli.ts` on a public case only.

## A card disappeared from the Quadro

Its evidence was removed in Evidências. Saving it again makes new evidence, which must be put on the board again.

## A file only gets selected, or opens when it should be selected

The preference is in Configurações, "Uso". With one click, Ctrl and a click selects. With two, a click selects.

## A tool disappeared from the desktop

It is in a drawer, or in the start menu. The pin beside it, inside the drawer, leaves it on the desktop. Tools such as Mapa
and Fichas exist only in the cases that use them.

## The tool search does not find a tool by some word

Add the word to `words` of that tool in `src/applications/registry.ts`, and a line to `src/desktop/tool-finder.test.ts`.

## The card on the wall shows no questions

The case is closed, or no case is open. "O que faço agora?" is also hidden in the realistic mode, and "Primeiros passos"
by the option in Configurações, Investigação.

## Dragging a window is slow

Something draws every window again on each move. Check that the props of `Window` and `Contents` in
`src/desktop/Window.tsx` keep the same identity, and run `npx playwright test comfort`.

## The soundtrack does not play

It needs an open case, a click on the page, "Trilha sonora durante a investigação" on, and the music volume above zero. It
stops during the key pieces and the audio of the case, and rests for a while on purpose.

## The game still has the old look

The game open in the browser was started before the change. Close the window of `Jogar Mystery OS.cmd`,
open it again and reload the page. The progress stays.

## Browser tests fail only because the game is open

`npm run check` needs the ports 4190 and 5190. Close the window of `Jogar Mystery OS.cmd` first.

## Finding the cause of any other failure

Run `npm run check`. It stops at the first step that fails: lint, types, unit tests, build or
browser tests. For a failed browser test, the output includes the command that opens its trace.
