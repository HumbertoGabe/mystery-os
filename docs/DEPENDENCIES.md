# Dependencies

Installed versions. `package-lock.json` is authoritative. Requires Node.js 22.18 or newer.

**Updated at:** the PDF reader, which added `pdfjs-dist`

## Runtime

| Package | Version | Purpose |
|---|---|---|
| react, react-dom | 19.3.1 | Interface |
| @fontsource-variable/figtree | 6.0.0 | Interface font, bundled locally |
| @fontsource/averia-serif-libre | 6.0.0 | Font of titles, bundled locally |
| @fontsource-variable/jetbrains-mono | 6.0.1 | Font for technical data, bundled locally |
| exifr | 7.1.3 | Reads embedded image metadata |
| pdfjs-dist | 6.5.438 | Shows PDFs and reads their text and metadata. 37 MB installed, about 1.8 MB in the game, loaded with the first PDF |
| zustand | 5.1.1 | Window, context menu and notification state |
| dexie | 4.4.7 | IndexedDB access and live queries |
| fflate | 0.8.4 | Reads and writes ZIP files, including backups |
| zod | 4.6.7 | Validates case packages, backups, preferences and the saved desktop session |

## Development

| Package | Version | Purpose |
|---|---|---|
| vite | 8.4.6 | Development server and build |
| @vitejs/plugin-react | 6.4.0 | React support in Vite |
| tailwindcss, @tailwindcss/vite | 4.3.5 | Styling |
| typescript | 6.0.3 | Type checking |
| vitest | 5.1.2 | Unit tests |
| @playwright/test | 1.66.1 | Browser tests, and `renderImage` for case pictures |
| fake-indexeddb | 6.2.9 | IndexedDB for unit tests and `case-play` |
| fast-check | 5.0.1 | Randomized (property) tests |
| piexifjs | 1.0.6 | Writes photo metadata when building a case |
| eslint | 10.17.0 | Linting |
| @eslint/js | 10.0.1 | Base lint rules |
| typescript-eslint | 8.78.0 | TypeScript lint rules |
| eslint-plugin-react-hooks | 7.1.1 | React lint rules |
| jiti | 2.7.0 | Lets ESLint read `eslint.config.ts` |
| @types/react | 19.3.4 | React types |
| @types/react-dom | 19.3.0 | React DOM types |
| @types/node | 24.19.5 | Node.js types |

## Frozen by their authors

| Package | Note |
|---|---|
| exifr | Last release in 2021. Used only in `src/services/forensics/metadata.ts` |
| piexifjs | Has no types. The ones in `tools/case-builder/piexifjs.d.ts` cover what the builder uses |

## Held back

| Package | Limit | Reason |
|---|---|---|
| pdfjs-dist | exactly 6.5.438 | The style `.pdf-text` in `src/index.css` repeats rules of this version. Compare it with `.textLayer` in `web/pdf_viewer.css` when updating |
| typescript | 6.0.x | typescript-eslint 8.78.0 requires a version below 6.1 |
| @types/node | 24.x | Matches the Node.js version in use |
