# Technical Documentation

Describes what exists today. The full design is in
[`Mystery_OS_Blueprint_v2.1.md`](Mystery_OS_Blueprint_v2.1.md).

**Updated at:** D4, knowing what to do

## Layout

| Path | Purpose |
|---|---|
| `index.html`, `src/main.tsx` | Entry point: restores the session, then renders the desktop |
| `src/desktop/window-manager.ts` | Window rules as pure functions, without React or storage |
| `src/desktop/session.ts` | Validation and repair of the saved session |
| `src/desktop/store.ts` | Desktop state, saving and browser resize |
| `src/desktop/*.tsx` | Shell, windows, taskbar, menus, clock, wallpaper, notifications |
| `src/desktop/room/` | The room behind the desktop, at night and in the morning |
| `src/applications/registry.ts` | Every application the desktop can open |
| `src/desktop/associations.ts` | Which application opens each extension |
| `src/services/vfs/` | Virtual file system |
| `src/services/crypto/` | AES-GCM, key derivation, canonical answers, protected files |
| `src/services/forensics/` | ZIP extraction and embedded metadata |
| `src/services/evidence/` | Evidence, custody log, extraction, protected files |
| `src/services/minigames/` | Rules of the mini-games, without React |
| `src/desktop/minigames/` | Their screens, and `earn`, which asks for one |
| `src/services/clock/` | Investigation time, and local times in a time zone |
| `src/services/board/` | Investigation board: cards, links, places, timeline, without React |
| `src/services/search/` | One search over files, e-mails, conversations and notes |
| `src/services/settings/` | Player preferences and the backup reminder |
| `src/services/diagnostics/` | Error log and the diagnostics file |
| `src/case-engine/` | Package format, validation, installed cases, grading, reports |
| `tools/case-builder/` | Turns a case source into a `.mystery` file, and packs the author archive |
| `tools/case-verifier/` | Checks that a case can be solved |
| `tools/case-play/` | Text-only player for blind playthroughs |
| `fixtures/smoke-case/` | The public test case: source and built package |
| `src/storage/database.ts` | Database schema, versions and the initial workstation |
| `src/storage/backup.ts` | Backup file: write, check and restore |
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
several windows. The start menu, the drawers and the taskbar come from that entry. It also needs `purpose` and
`words`, which the tool search reads. Put its ID in a drawer in `src/desktop/drawers.ts`: without one it stays on the desk.

**Desk and drawers.** `arrangeDesk` decides what is on the shelves: what every case needs, the drawers, what the player
pinned (`pinnedApps`) and the files of the desktop folder. An open drawer is drawn above the windows, by `Desktop`, while
its icon is below them, so `data-drawer` tells a click on the icon from a click outside.

**Start menu and tool search.** `findTools` ranks by how many of the typed words match, then by where: title, `words`,
`purpose`. It ignores accents, common words and endings. It only knows the tools that the open case lists, so it never
reveals that a case has something. The last item looks for the same text in the case.

**Menus of files.** `tasks.ts` has what each tool does for each kind of file, and the order. It looks only at the
extension and always offers every tool, because the menu must not give away a disguised file nor suggest that one matters.

**Clicks.** `useOpening` in `opening.ts` gives an icon or a list item its clicks, by the preference `opensWith`. With one
click, `guardSecondClicks` swallows the second click of a habitual double click, which would hit what has just opened.
It watches only the first press after an opening, in the same place, and never the keyboard.

**Taskbar.** `taskbarSlots` puts the `PINNED` applications first, open or not, then the other windows. The taskbar and Alt
with a number share it. A pinned application must allow a single window.

**Drawing.** `Window` and its `Contents` are memoized, so moving a window draws neither the other windows nor what is
inside it. Pass them only values that stay the same. A browser test counts the changes during a drag.

**Files around.** `neighboursOf` gives `Examination` the previous and next files of the folder. It never offers a hidden
file.

**Coordinates** are relative to the usable area, which is the viewport without the taskbar.
`bounds` always holds what is on screen. `restoreBounds` exists only while a window is maximized or on
one side of the screen, and is not changed by a browser resize; it is adjusted on restore, only if it no longer fits.

**Split screen.** Windows in the modes `left` and `right` get their bounds from `split`, one position for the
whole desktop. `arrange` is the only function that sets them. The windows in sight limit how far the line goes, by
their minimum width. When both do not fit, the right one overlaps the left one instead of leaving the screen.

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

**Notes** save 600 ms after typing stops and when the window closes. A new note becomes a file on its
first save. See Notes below. If its file was deleted, the text goes to a new file.

## Cases

**Reading.** `readPackage` checks limits, structure, schemas and references in memory, and returns
either the whole case or an error whose detail has only IDs and field paths. `createCases` then
stores everything in one transaction.

**Folder.** `tools/case-folder.ts` is a Vite plugin that lets the page list and read `casos/*.mystery`, in both
servers. `src/applications/cases/case-folder.ts` installs them when the game opens or gets focus. It remembers
each file by name, size and date in `localStorage`, reads it again only if it changed or its case is gone, never
goes back to an older version, and never resets a case. `MYSTERY_CASES_FOLDER` changes the folder: the tests use
an empty one.

**IDs.** Item IDs are unique only inside a case, so the database stores `<case>:<item>`. Use
`storedId` and `splitStoredId` from `src/case-engine/ids.ts` at the border. Bytes also carry a batch
ID per import, so updating a case cannot change the bytes under an existing copy.

**Mounting.** Importing stores every device unmounted. Opening a case mounts the devices the player
has received, and only for that case. `vfs.volumes()` lists mounted volumes only.

**Case folder.** Opening a case for the first time creates its folder inside Casos, with the fixed ID
`case-folder:<case>`. Resetting deletes it, what was deleted from it, and the progress.

**Deleting.** `cases.remove` does what a reset does and also takes out the case and its devices. Delivered reports
and copies outside the case folder stay. The page cannot delete files, so the `.mystery` file stays in `casos`:
`ignoreFilesOf` marks it in the remembered list and it is not installed again until it changes or leaves the folder
and returns. **Importar caso** ignores the mark, and restoring a backup clears all of them.

**Desktop icon.** `assets/mystery-os.ico` is for a Windows shortcut to `Jogar Mystery OS.cmd`. It was drawn from
`mystery-os.svg`, with a simpler fingerprint up to 32 px. The shortcut itself is not in the repository.

**Clock.** While a case is open, the taskbar shows its fixed date and time.

**Building.** `buildCase` ends by running the game's own reader on the result. The fixture uses predictable random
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

## Authoring a case

`docs/CASE_DESIGN.md` is the only document that an author needs: method, commands, source format and rules.
What follows is for who changes the tools.

- **Output.** `build` and `archive` print counts and IDs only, so the player may see them. `restore` and
  `case-play` handle case content.
- **Verifier.** It plays the rules with the game's own `fireRules` and asks for every hint with `chooseHint`, so
  that it cannot accept a case that the game would not finish.
- **Sessions of `case-play`** store the actions, not the state, and repeat them on every run.
- **PDFs.** `renderPdf` prints HTML with Edge. Edge writes its own name and the real date in the file, so that object is
  replaced and the positions of the others are corrected.
- **Pictures.** `renderImage` draws HTML in Edge through Playwright, with the network blocked, and adds a finish.
  The grain comes from a seed, so the same source gives the same file on the same computer. `templates.ts` has
  pages ready to fill, whose text is always escaped.
- **Rules** came earlier than the blueprint planned (M8), because the player found the first case boring.

`tools/case-verifier/world.ts` has the checks of believability: everyday things, consistency and locks. A clue may break
the consistency on purpose, so items used by a puzzle are left out of the checks of single items. The `story` of a lock
exists only in the source, and a test proves that it is not in the package.

## Reactions

`react` in `src/services/evidence/log.ts` runs after each player action, in the same transaction, and
applies what `fireRules` returns. What the case says is kept in `progress.notices`: Central de casos
lists it, and `CaseNotices` shows only what arrives while the game is open. A closed case does not react.

## One case at a time

- `mountDevices` runs on every change of case and at startup. It mounts the devices of the open case and sets
  `isHidden` on the folders of the others. With no case open, every folder is visible.
- `isPutAway` recognizes those folders. Names, texts, notes and the trash skip what is inside them, and nothing is
  moved or deleted.
- New notes go to the folder of the open case, or to Documentos without one. Notes from before this rule stay in
  Documentos, because nothing says which case they are about.
- `session.parked` keeps the windows of each case that is not open. Central de casos and Configurações belong to no
  case. `settleNotes` must run before windows are put away or a case is reset: a later save would create the note
  again, in the wrong place. The history of a Terminal is lost with its window.

## Notes

- The state of the autosave is by window and note, since a window goes from one note to another. The key of a new
  note is a random ID in `params.key`, which stays when the note gets its file.
- Leaving a note waits for its save. If it fails, the window stays where it is, with the text.
- `reusesWindow` makes the icon return to the last window of the application.

- Deleting a note first runs `settleNotes`: a save that is still waiting would create the file again.

## Mini-games

The player asked for them. They are not in the blueprint.

- `earn(kind, bytes)` is the only way in. It answers true at once if the games are off or this content was solved,
  and otherwise when the player wins or skips. The Explorer, the Decodificador and the Terminal call it. The
  Terminal gets it as `challenge`, so its service still knows nothing about the screen.
- `investigation.extract` and `decodeSteps` do not ask for a game. The author tools use them as before.
- `progress.solvedGames` keeps the kind and part of the hash of each solved content, so a copy does not ask again. It
  is optional, so older progress and backups need no upgrade. Without an open case nothing is kept.
- A file that cannot be extracted gives its error without a game. In the Decodificador, errors in the steps show
  before the game, and the game does not say whether the result makes sense.
- The use of the decoder is recorded only after the game, since rules may react to it.
- The games of each kind take turns. The lock is left out for players who asked for reduced motion.
- To add a game: its rules in `services/minigames`, with a property test that it can always be solved, a component
  with `GameProps`, and its entries in `earn.ts` and `MiniGameDialog.tsx`.
- Browser tests about something else turn the games off with `turnOffMiniGames`.

## Investigation board

The player asked for it. The blueprint had left it for phase 2.

- The board is `progress.board`, an optional field, so older progress and backups need no upgrade, and resetting the
  case removes it. `case-engine/boards.ts` is the only one that reads or writes it. A closed case can be looked at but
  not changed, and the board says so. The exception is a case that `reports.reopen` would accept: its board stays
  free, and the first change reopens the case.
- `change` takes a function of the current board, not a new board, since two windows may change it. `useBoard` shows
  the change at once and saves after it. Changes with the same tag in a row are undone together.
- Evidence that was removed is pruned on every read: its cards, and where it was a photo or a proof.
- **Places are in rem.** `sizeOf` gives the size of each kind of card, and the drawing must have it, because the
  threads end at the edge of the card. `drawLinks` bends a thread whose label would cover another card.
- **Contradictions.** A link of this kind between two pieces of evidence adds the pair to
  `progress.contradictions`, which stays after the link is cut, and runs the rules. The game says nothing about pairs
  that do not matter.
- **Timeline.** An event keeps the date as the clock showed it and the zone of that clock. The order is by the real
  moment. A time that a change of the clocks skipped or repeated is refused.
- **Smoothness.** `useView` moves the element directly, so that panning draws no card again. `useGliding` moves cards
  in JavaScript when many change place, so that the threads travel with them. With 50 cards, measured movements ran at
  60 frames per second, except for one frame of about 175 ms at the first pan after opening. It does not depend on the
  number of cards, no script runs in it, and its cause is not known.
- The diagnostics file does not include the board.

## Notices and what is new

- A notice in `progress.notices` may have a `target`: a device, a question or an e-mail. `desktop/open-target.ts`
  opens it, from the notification and from Novidades. Notices saved before the field existed have no click.
- `progress.unseenIds` holds the devices and questions that arrived by a reaction and were not looked at. It is
  optional, so progress and backups from before it need no upgrade. Showing them calls `cases.markSeen`.
- Messages do not use it: they are new until a `message.opened` action exists for them.
- `desktop/badges.ts` is the only place that counts. The desktop icons, taskbar and start menu receive the result.
- `shared/device-kinds.ts` defines the name, order and pictures of each kind of device for every screen.
- Dispositivos and Mensagens never mention a linked conversation until its device was received.

## Guidance for a stuck player

`src/case-engine/guidance.ts` feeds the application "Dicas". It adds nothing to the case format.

- `suggestQuestion` picks the vaguest hint left, in the order of the report. It never returns a third hint, so the
  button "Me dê uma direção" cannot give an answer away.
- `places` counts what was not opened in each device. It is a count and not a list, and it says so on the screen,
  because the game must not suggest that an item matters. Hidden items are left out: finding them is the player's work.
- An item counts as examined when it is in `openedIds` or in the custody log. The marks in the lists use the same rule.
- `pace` adds up what only grows with discoveries. `followPace` offers help once when it stands still for `STALL_MS`
  of investigation time. Opening the same file again does not count as progress.

## Objectives on the wall

`src/case-engine/objectives.ts` feeds the card on the wall. It adds nothing to the case format.

- The state of a question says what is missing: an answer or evidence. It never tells whether the answer is right, and
  "Conferido" appears only after the player checked the group in the report.
- `nextSteps` orders what could be done now, from what the screen already shows. It never uses hints, so it costs none.
  The realistic mode hides it and keeps the questions.
- The first steps come from the progress. `progress.hasReadBriefing` is optional and is set when the end of the summary
  shows up in Central de casos. Whoever had already opened something counts as having read it.

## Hints and difficulty

`chooseHint` in `src/case-engine/hints.ts` picks the first fact, in the author's order, that the player lacks
and can already find. It follows `needsFacts` into other questions. A fact counts as reached when its
`reachedWhen` holds, with the same evaluator as the rules, or after its third hint. `progress.hintsGiven`
keeps what was given.

`hints.list` returns null in the realistic mode and for cases without hints, and the report form then shows
none. A closed report keeps the number of hints and the mode.

## Trying again and the resolution

This differs from the blueprint, where a delivery always closes the case: the player asked for it.

- `reports.submit` closes the case only when every question is proven. Otherwise it answers `NOT_CONFIRMED`, counts
  `progress.failedAttempts` and leaves the case open. Only the relaxed mode adds how many questions are missing.
- With `isFinal` the player gives up: the case closes with whatever the answers are.
- `report.json` may have `resolution`, which a closed report copies. Nothing else gives it to a screen. It is not
  encrypted on its own: like the third hint, someone who opens the browser's storage can read it.
- A wrong delivery counts for the condition `reportFailed` and runs the rules. The verifier computes what is reachable
  twice: without failing, for everything that solves the case, and after failing, for what may happen.
- `report.revelations` are copied to the closed report with the device and the number of the player's evidence. The
  package names the item of the device too, since the player may never have extracted the file.
- `reports.reopen` works only for a case that closed unproven and showed no resolution, which are the ones from
  before it existed.

## Groups, decisions and what changes the ending

- `reports.checkGroup` grades two or three questions and tells one thing: all proven or not. `progress.groupChecks` keeps
  the last answers and the items of every evidence ever used. A retry needs a different answer and an item that is not
  there. Items and not evidence IDs, or deleting and saving the same file would count as new.
- `saveAnswer` ignores changes to a confirmed group.
- A decision is stored as an answer under its own ID, which is why question and decision IDs may not repeat.
- `gradeReport` takes a `Way`: what was done and what was chosen. The conditions of an ending are readable in the package,
  like the rules. The passages are encrypted with the ending.

## Interviews

- `progress.interviews` keeps, for each person, only the steps of the player. `linesOf` rebuilds the conversation from
  them and from the case, and patience is counted from the steps too, so the two can never disagree.
- A heard statement goes to `openedIds`. That is what lets rules, topics and evidence use it like any other item.
- Evidence of kind `statement` has the ID of the person in `source.deviceId`. `placeName` gives the text for both cases.
- Accepted proofs are plain IDs in the stored case, like the accepted evidence of the questions.

## Requests

- `progress.requests` keeps every attempt with the numbers and titles of its evidence, since the evidence may be removed.
- A request only answers. What it brings is a rule with `requestGranted`, and the verifier refuses one that brings nothing.
- `list` never says what is accepted, nor how many pieces are needed.
- Tests that remove items of the fixture start from `plain(source)`, in `fixtures/smoke-case/plain.ts`.

## Browser

- `case-engine/web.ts` searches `content.pages` in memory. There is no request to any network.
- `normalizeAddress` decides that two addresses are the same, in the game, in the reader of packages and in the verifier.
- `MarkdownView` makes links only when it receives `onFollow`. They are buttons that call it, never real anchors.
- The visited pages are the ones in `openedIds`. Back and forward belong to the window and are lost on reload.

## Sounds

- `services/forensics/spectrum.ts` has the transform, without a dependency. The viewer decodes with the browser, at the rate
  that the WAV states.
- What plays is a new WAV made from the samples, so that backwards is only the same samples in another order.
- `content.transcripts` uses item IDs, so a sound that comes out of a ZIP also has one.

## Comparison

- `services/forensics/compare.ts` finds the longest common part of the lines, and again of the words in a changed line. It
  gives up over four million cells, after leaving out the equal start and end.
- The window keeps the two files as `a` and `b`. `openWith` puts the next file in the free place.

## Map

- `content.map` is vector data in meters. `services/geo` converts it to coordinates with a flat projection.
- `MapView` is one SVG. Moving and zooming change only its `viewBox`, so nothing is drawn again by the game.
- The pins of the player are in `progress.mapPins`. The measured path is not saved.

## Recordings

- `services/forensics/recording.ts` reads a `.cam`, which is a ZIP with frames and `gravacao.json`. There is no video codec.
- `RecordingView` gives each frame to `ImageView`, so zoom, light and turns stay when the frame changes.

## Deleted files

- They are in `content.deleted`, not in the file system, so listing, search and the terminal cannot show them.
- The package has the pieces and the hash of the whole file, never the right order. `investigation.recover` joins the
  pieces and compares the hash.
- The recovered file has the ID of the deleted one as its origin, with the method `recover`. The custody log says so.
- That it was recovered is read from the action log.

## Devices

- `profile` of a device is optional. Without it the page shows only the kind and the time zone, as in older cases.
- `describe` in `cases.ts` resolves the wallpaper to a file of the file system. `references.ts` refuses one that is
  not on the same device.
- Calls and contacts are tables with `app`. They keep the evidence and custody of any other table, and also
  show in Vestígios.
- `PhonePage.tsx` always shows the same applications, empty or not, so that a missing icon says nothing. The gallery
  and the notes are the visible pictures and text files of the phone, from any folder.
- `ChatView` is shared with Mensagens. `isInPhone` only hides its header and the avatars.

## Tables

- One format serves the police archive and the records of devices. `deviceId` is the only difference, and `tables.ts`
  never gives rows of the archive without a search.
- `findRows` compares with the text that is shown, so a date is searched as the player reads it.
- Evidence of kind `record` is titled by `rowTitle`, which the builder also uses for the revelations.
- Evidence that is not a file needs its device, or its ID in `openedIds` when it is not on a device.

## Sheets

- `sheets.json` is one of the `optionalSchemas`: files that a package may lack, since older cases do not have them.
- `case-engine/sheets.ts` keeps `progress.sheetChoices` and `confirmedSheetIds`. A sheet holds a digest of its answers,
  derived like the ones of the report. `list` never gives it to a screen.
- `groupSize` counts hidden sheets too. Otherwise one that arrives later would be confirmed alone, by trying.
- `CaseDetails.features` says what the case has. An application with `needs` is listed only while its feature is there.
  `useListedApplications` is the only list for icons and menus.

## Look

The design is in `docs/design/sala-de-pericia/`, with the reason for each choice. It replaces section 11.3 of
the blueprint. The timeline in its third picture became the one of the Quadro.

- **Colors.** `src/index.css` defines them as Tailwind tokens. A component never asks for the time of the day or
  for where it is: `[data-theme="morning"]`, `.in-use`, `.tech`, `.paper` and `.bubble` change the same names
  for what is inside them. Text needs a contrast of 4.5:1 with its background.
- **Objects.** `objects.tsx` has the drawings on the shelves, also used for file types and empty screens.
  `icons.tsx` has the plain line icons for buttons. A new application needs an object of 84 × 84 that stands on
  the bottom edge.
- **Shelves.** `shelves.ts` chooses the columns so that every icon fits the height. Windows open beside the
  shelves when there is room.
- **Motion.** The room moves only with `.alive`, while no window is visible. All animations are CSS in
  `src/index.css`, inside the media query for players who did not ask for reduced motion. They never delay an
  action: a closed window or notice is gone at once, and `leave.ts` animates an inert copy of it.
  `data-dragging` on the root turns off the transitions of windows, so that they stay under the pointer.
  Things settle with `--settle` or land with `--land`. `.arrive` is for new content in the same place, `.cascade` for
  the items of a list, and `.side-in` for a sheet beside the content.
- **Counters and marks.** `badges.ts` and `collected.tsx` read only what the player already received. A new case
  shows no devices, since how many there are would be a spoiler.
- **Icons of files** follow the extension and never the content, so a disguised file stays disguised.

## Preferences

One JSON record in the `settings` table. Each field that is missing or invalid falls back to its default.
That is also how the colors and wallpapers of older versions become the current ones.
They load before the first render. The scale changes the font size of the page, so sizes in the interface must
be in `rem` and not in pixels. The minimum and initial sizes of the windows grow with it.

An application with `help` in `registry.ts` shows it the first time it opens, and again from the "?" button.
That text must never refer to a case.

## Game sound

`src/desktop/sound` makes every sound with the Web Audio API. There is no sound file.

- `mixer.ts` has the only `AudioContext`, with one input for each of ambience, effects and music. The volume of the
  player comes after the input, so fades and volumes never interfere.
- Nothing plays before the player touches the page, because browsers refuse it. `getMixer` then returns undefined.
- The room plays while a case is open and the tab is visible. Its noise is made once, when it starts, with
  the end mixed into the beginning.
- The device is opened when the page is idle, and the noise is mono at 16 kHz, with the right ear further ahead in it.
  Both used to happen inside the first click and stopped the page for up to two seconds.
- `score.ts` has the pieces as data. A piece, like the chime, is the same for every case, answer and ending: sound must
  never say whether something is important or right.
- `soundtrack.ts` writes the music of the investigation, one bar at a time, from chords, layers and chance. It is pure and
  returns notes. `track-player.ts` schedules them three seconds ahead, and `instruments.ts` turns them into sound. Every
  sixth section is silent on purpose. It has the volume of the music, its own input, and stops during the pieces.
- `moments.ts` has the sounds of the room that come by chance: thunder, drops, birds and the cat.
- `effects.ts` has the effects as data. `interface-sounds.ts` gives a sound to buttons and windows from two places, the
  document and the store of windows, so an application never asks for those. Only the sound of the safe answers to
  what the player tried, as the text on the screen already does.
- Measured on 2026-12-29 with an offline render: the soundtrack takes about 5% of one core, in the audio thread.
- `listenToEvidence` silences the room and the music while a sound of the case plays.
- Preferences from before the volumes had `hasSound`. When it was off, the game starts muted.

## Backup

A `.mystery-backup` file is a ZIP with `manifest.json` and `content.bin`. The content is encrypted with a key in
the manifest, only so that nobody reads a case by opening the file.

- Without the installed cases, it leaves out their devices and bytes but keeps progress, copies and evidence.
  Restoring it keeps the cases that are installed. The progress of a case that is not installed waits for it to
  be imported, and `importPackage` checks that they fit.
- `readBackup` checks everything before anything changes. `restoreBackup` replaces everything in one
  transaction, and the page reloads.
- Version 6 of the database is the first with backups. A later version that changes stored rows must also
  upgrade the rows of older backups in `readBackup`.
- Open windows are not part of it.
- The reminder comes when the game opens, a week after the last backup or reminder, if some case was started.

## Errors and diagnostics

`logError` keeps the last 50 errors in `localStorage`, with a code and IDs, types or code positions. Never pass it
the message of an error, which could quote a file. "Exportar diagnóstico" adds versions, counts, case IDs and
recorded events. A test checks that names, texts, passwords and answers stay out.

`AppBoundary` keeps a failure inside its window.

## Communications

`createCommunications` in `src/case-engine/communications.ts` reads the open case and leaves out devices
that did not arrive. A thread shows only one folder and names the others, so that a message in the trash is
found but not handed over. Attachments open through `openEntry`, like any file.

## Search

`createSearch` reads only what the player can already reach. It skips hidden items and files whose extension is not
text, so that it never gives away a hidden or disguised file. Showing an excerpt does not count as `opened`;
opening the result does.

Results are one list, ordered by date or name and never grouped by how good the match is. The days of a filter are in
the time zone of each device. `choices` offers only devices that arrived and people whose names the player can already
read. A file belongs to a person when it cites the name, a message when the person takes part in it.

`useDesktop.showIn` opens an application that has a single window at a place inside it, even if it was open.

## Pictures in evidence

### PDFs

- `services/forensics/pdf.ts` is the only place that loads the library, always its `legacy` build, because the case
  tools read PDFs in Node.js. It judges by the bytes, and gives null for anything that it cannot open.
- The text of a page is what selecting it would give. A black bar drawn over a word does not remove the word, on purpose.
- Links and forms of a PDF do nothing: only the drawing and the text are shown.
- `search.ts` reads the PDFs with `Dexie.waitFor`, and starts each reading in a `setTimeout`. Without both, the browser
  gives `PrematureCommitError`, and the unit tests do not show it. The texts are kept by content. A file is searched as a PDF only when both its name and its bytes say so. Otherwise the search would reveal a disguise.
- Dates in the metadata keep the time zone that the file has. Nothing is converted.
- Fonts must be inside the PDF. The game does not carry the replacement fonts of the library, and uses those of Windows.

"Salvar recorte" in the viewer saves the part of the image that is on screen, turned and with the chosen light.
Zooming is how the player selects. The crop is a JPEG data address inside the evidence, up to 1600 pixels, so
backups and closed reports carry it without counting references to bytes. Turning re-encodes the picture only
for display; the file and its hash never change.

Evidence keeps the IDs of its notes. The notes are common files, so one that was deleted just disappears from
the list, and comes back if restored.

## Forensic tools

- `Examination.tsx` is the start of every tool that takes one file: the chooser without a file, and then the header with
  the file, its place and what can be done with it. `CompareApp.tsx` uses only the chooser, once for each side.
- The chooser lists `search.files()`, which is every visible file in the order of the paths. Hidden files stay out, and
  nothing in the list may tell one file from another beyond its name, icon and folder.
- Tools save what they did not find too, as a finding like any other.

The services are in `src/services/forensics/`, and `src/services/terminal/` interprets the commands with them.
The interface only shows the results, so the Terminal and the windows cannot disagree.

| Tool | Service | Recorded as |
|---|---|---|
| Calculadora de hash, `sha256sum` | `crypto/hash.ts` | `hash` |
| Visualizador hexadecimal, `xxd` | `hex.ts` | `hex` |
| Type line of the hex viewer, `file` | `signatures.ts` | `signature` |
| "Textos" in the hex viewer, `strings` | `strings.ts` | `strings` |
| Metadados, `exif` | `metadata.ts` | `metadata` |
| Decodificador, `base64 -d` | `codecs.ts` | `decoder` |

- The hex viewer shows the type at once, so opening it records `hex` and `signature`.
- `cat`, and `grep` when it shows lines, count as opening the file.
- The Decodificador records the file only if the input is the file or an excerpt of it. For a text that came from
  a message, the player chooses the evidence that receives the finding.
- `HexGrid` draws only the visible rows. Its scroll bar is a separate element with a limited height, because
  browsers cannot draw an element as tall as a 20 MB file needs.
- Caesar and Vigenère move only A to Z. Accented letters and the rest stay, and do not use up the key.
- The Terminal never evaluates code. `xxd` stops at 256 KB and the window shows 200,000 characters per
  command; `>` saves everything.
- The folder and the history of a Terminal window are lost when it closes or the page reloads.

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
