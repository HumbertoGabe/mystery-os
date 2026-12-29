# Sala de perícia: interface design

Visual direction approved by Delicinha on 2026-12-28. Applied to the game on the same day, without the timeline of screen 3. Nothing here is imported by the app: the drawings
were converted into `src/shared/components/objects.tsx` and `src/desktop/room/`, which also have the ones made later.
All names, files and texts in the screens are neutral samples, not case content.

Canvas: https://claude.ai/artifact/HPE1n5DpwsGvpgue2fNNN1 (private to the owner, page "Sala de perícia (nova)")

## Contents

| Folder | What it holds |
|---|---|
| `imagens/` | The 9 screens as PNG, 1440 x 900 |
| `telas/` | The same screens as standalone HTML with their CSS. Open in a browser; fonts load from Google Fonts |
| `objetos/` | One SVG per app icon, file type and device, 84 x 84, standing on the bottom edge |
| `cenario/` | The room as SVG: night and morning |
| `outras-propostas/` | Earlier proposals, not chosen, kept as reference |

## Look

- Idea: the desktop is a room on a rainy night. The apps are objects on shelves. Documents are paper.
- Fonts: Averia Serif Libre (titles), Figtree (interface), JetBrains Mono (codes, technical tools).
- The room dims and the rain stops while a window is open. All motion respects `prefers-reduced-motion`.
- No pure white or pure black. Text contrast is at least 4.5:1; keep it when changing colours.

| Role | Night | Morning |
|---|---|---|
| Focused window | `#2A403E` | `#E9E7D8` |
| Unfocused window | `#243837` | same as focused |
| Text | `#E6E6DA` | `#2B3633` |
| Secondary text | `#B5C1B4` | `#55625B` |
| Lines | `#4A625F` | `#C2C5B1` |
| Main action | `#E0B878` on `#2C2318` text | `#2F5D54` on white text |
| Focused window border | `#C9A36A` | `#8B6A4E` |

Paper, in both: background `#E6DFC9`, text `#2B3230`, secondary `#565C52`, stamp ink `#9A3C48`.

## Before applying

- **Fonts:** the app bundles its fonts locally. Averia Serif Libre and Figtree would be new dependencies, outside the blueprint. Ask first, then record them in `docs/DEPENDENCIES.md`.
- **Screens not drawn:** Start menu, image viewer, Notepad, Metadata, Hash calculator, Properties, Settings, and empty and error states. Follow the same tokens.
- **Behaviour that did not exist when the mockups were made (M7):** counters on Mensagens and Evidências, the "already collected" marker, the stamp notification with the taskbar pulse, the case card with investigation time, device icons on case folders, and the morning theme. Check the current code first.
- **Timeline (screen 3) is Phase 2 in the blueprint.** Leave it out, with its toggle, unless Delicinha asks for it. Dates without a time zone must stay as written in the file.
- The seal says "SHA-256 registrado" and must depend on the recorded custody action. The game does not verify hashes by itself.
- A new case shows no devices on its folder, so nothing is given away.
- Screens 5 and 8 show two states side by side. The app opens one at a time.
- **Not tested:** smaller viewports, maximized windows, and the cost of the blur and the rain animation.

## Extras suggested, not approved

1. Each closed case leaves an object in the room, with no spoiler.
2. Quiet sounds (rain, stamp, paper) with a switch. The blueprint already plans sound in Settings.
3. The cat reacts to a click.
