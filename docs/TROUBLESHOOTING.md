# Troubleshooting

**Updated at:** M2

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
