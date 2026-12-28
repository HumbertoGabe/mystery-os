# Dependencies

Installed versions. `package-lock.json` is authoritative. Requires Node.js 22.18 or newer.

**Updated at:** M3

## Runtime

| Package | Version | Purpose |
|---|---|---|
| react, react-dom | 19.3.1 | Interface |
| @fontsource-variable/inter | 6.0.1 | Interface font, bundled locally |
| zustand | 5.1.1 | Window, context menu and notification state |
| dexie | 4.4.7 | IndexedDB access and live queries |
| fflate | 0.8.4 | Reads and writes ZIP files |
| zod | 4.6.7 | Validates case packages and the saved desktop session |

## Development

| Package | Version | Purpose |
|---|---|---|
| vite | 8.4.6 | Development server and build |
| @vitejs/plugin-react | 6.4.0 | React support in Vite |
| tailwindcss, @tailwindcss/vite | 4.3.5 | Styling |
| typescript | 6.0.3 | Type checking |
| vitest | 5.1.2 | Unit tests |
| @playwright/test | 1.66.1 | Browser tests |
| fake-indexeddb | 6.2.9 | IndexedDB for unit tests |
| fast-check | 5.0.1 | Randomized (property) tests |
| eslint | 10.17.0 | Linting |
| @eslint/js | 10.0.1 | Base lint rules |
| typescript-eslint | 8.78.0 | TypeScript lint rules |
| eslint-plugin-react-hooks | 7.1.1 | React lint rules |
| jiti | 2.7.0 | Lets ESLint read `eslint.config.ts` |
| @types/react | 19.3.4 | React types |
| @types/react-dom | 19.3.0 | React DOM types |
| @types/node | 24.19.5 | Node.js types |

## Held back

| Package | Limit | Reason |
|---|---|---|
| typescript | 6.0.x | typescript-eslint 8.78.0 requires a version below 6.1 |
| @types/node | 24.x | Matches the Node.js version in use |

## Not installed yet

exifr is in the blueprint stack. It is added when the first code that needs it is written.
