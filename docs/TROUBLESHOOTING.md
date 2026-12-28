# Troubleshooting

**Updated at:** M0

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
