# Troubleshooting

**Updated at:** M7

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

## Finding the cause of any other failure

Run `npm run check`. It stops at the first step that fails: lint, types, unit tests, build or
browser tests. For a failed browser test, the output includes the command that opens its trace.
