# MYSTERY OS

## Product and Technical Blueprint

- **Version:** 2.1 (replaces 2.0)
- **Type:** Browser-based digital forensics investigation game
- **Audience:** Personal, single-player, non-commercial
- **Interface language:** Brazilian Portuguese
- **Code and documentation language:** English
- **Target:** Desktop browser, viewport 1280x720 or larger, local-first
- **Status:** Phase 1 is specified for implementation. Phases 2 to 4 are direction, not commitments.

---

# 1. Concept

The player is a digital forensics investigator. The simulated computer is **the investigator's own workstation**. It persists between cases and holds their tools, notes and history.

Each case delivers one or more **evidence devices**: forensic copies of a seized laptop, phone or USB drive. The player mounts them read-only, examines them with working forensic tools, collects evidence, and closes the case with a **forensic report** that the game evaluates.

## 1.1 The core loop

1. Receive a case briefing with the opening questions.
2. Mount the evidence devices.
3. Explore files, email and messages.
4. Notice something odd and pick the right tool to test it.
5. Obtain a new fact: a password, a date, a name, a contradiction.
6. Use that fact to open something, reinterpret something, or reveal a new question.
7. Submit a report, with evidence attached to every answer.
8. Read the ending that follows from the answers and from the strength of the proof.

If a proposed feature does not strengthen a step in this loop, it does not belong in Phase 1.

## 1.2 Principles

1. **The game comes first.** The desktop exists to serve investigations.
2. **Real bytes.** Files contain actual data, so hashes, hex views, metadata and decryption produce true results.
3. **The player does not know the answer.** The owner of the project is also its player. Spoiler protection is a core requirement (section 6).
4. **Every case is checked before delivery.** A verifier tests every clue against the real bytes, and a blind playthrough tests the reasoning.
5. **Original evidence never changes.** The player works on copies.
6. **Cases are data, never code.**
7. **Every visible control works.** No decorative buttons.

## 1.3 Non-goals

- Commercial release, accounts, marketplace, cloud sync, multiplayer.
- Mobile layout.
- A visual case editor.
- Interface translations.
- Access to real devices, real networks or a real shell.
- AI-generated content during play. Cases must be fixed and deterministic.

---

# 2. Main Changes From Version 2.0

| Topic | Problem in 2.0 | Version 2.1 | Section |
|---|---|---|---|
| Time to first play | First playable case only at the last milestone | Short sealed case at the halfway point | 15 |
| Solvability | Verifier trusted the author's list of clues | Each clue is tested against the real bytes, then played blind | 13 |
| Disguised ZIP | Could be identified but not opened | Extraction in the Explorer and Terminal | 4, 5.3 |
| Locked file inside a ZIP | Lost its lock data when extracted | Protected files carry their own header | 12.7 |
| Extracted files as evidence | Origin pointed only to the container | Each extracted file has its own stable ID | 5.3 |
| Endings | An accepted alternative answer could open the wrong ending | One wrapped key per accepted combination | 6.4 |
| Date answers | Rounding rejected close answers | Truncation, with inputs limited to the declared precision | 6.3 |
| Weak proof | Did not change the ending | Proven and unproven versions of each ending | 8.4 |
| Questions | All visible from the start, which can reveal the plot | Some appear during the investigation | 7.1 |
| Hints | Needed data that the package removed | Hint file carries what the runtime needs | 7.4 |
| Custody log | Every entry had the same time, since the case clock is fixed | Sequence number and investigation time | 12.4 |
| Photo dates | Library converts them using the player's time zone | Read and shown exactly as written | 5.1 |
| Saves | Another port means another empty save | Fixed ports, separate for playing and developing | 9.4 |
| Case continuity | Source had nowhere to live between conversations | Sealed author archive | 6.7 |
| Connection board | Dropped from 1.0 without a decision | Back, in Phase 2 | 4.2 |

---

# 3. Glossary and Interface Terms

| Internal term | Meaning | Interface term |
|---|---|---|
| Workstation | The player's persistent computer | Estação de trabalho |
| Case | One investigation package | Caso |
| Device | A mounted evidence source | Dispositivo |
| Volume | A file tree | Volume |
| Evidence item | A reference saved by the player | Evidência |
| Finding | A tool result attached to an evidence item | Achado |
| Derived item | A file extracted or decrypted from another | Item derivado |
| Question | What the report must answer | Quesito |
| Custody log | History of each evidence item | Cadeia de custódia |
| Report | The final answer to the case | Laudo pericial |
| Lock | Content that needs a key | Bloqueio |
| Fact | Authoring-only unit of knowledge | Never shown |

Other terms: Área de trabalho, Menu iniciar, Barra de tarefas, Explorador de arquivos, E-mail, Mensagens, Bloco de notas, Lixeira, Propriedades, Metadados, Visualizador hexadecimal, Calculadora de hash, Decodificador, Terminal, Configurações, Extrair aqui, Tempo de investigação.

All interface text is written directly in natural Brazilian Portuguese. No localization framework is needed, but keep error messages in one file so their tone stays consistent.

---

# 4. Applications

## 4.1 Phase 1

| Application | Essential behavior |
|---|---|
| **Central de casos** | List cases, import a package, read the briefing, resume, reset, open closed cases |
| **Explorador de arquivos** | Browse workstation and devices, list and grid views, sorting, search by name, hidden items, properties, copy to workstation, extract ZIP files |
| **Visualizador** | Text, Markdown, images with zoom, CSV as a sortable table |
| **E-mail** | Read a device's mailbox: folders, threads, attachments, search |
| **Mensagens** | Read a device's conversations: contacts, groups, timestamps, attachments |
| **Bloco de notas** | Create and edit player notes, autosave, link to evidence |
| **Visualizador hexadecimal** | Offset, hex and ASCII columns, go to offset, search bytes or text, signature identification |
| **Metadados** | EXIF and other embedded data, beside file system timestamps |
| **Calculadora de hash** | SHA-256 of any file, comparison with a reference value |
| **Decodificador** | Base64, hex, XOR, Caesar, Vigenère; steps can be chained; output can be saved as a note or a finding |
| **Cofre** | Open AES-protected files with a password; keep a list of discovered passwords |
| **Terminal** | Commands from section 4.3 |
| **Evidências** | Saved items with their findings, tags, custody log |
| **Laudo pericial** | Answer the questions, attach evidence, run the readiness check, submit |
| **Configurações** | Wallpaper, accent color, interface scale, sound, difficulty, backup and restore |

Every forensic tool has a **Salvar achado** button that stores its result, such as a date or a decoded text, with the item it came from. This is what fills the technical part of the report.

CSV matters more than it seems: bank statements, call records and access logs are strong investigation material and cost little to support.

## 4.2 Later phases

| Phase | Additions |
|---|---|
| **2. Deep** | Several devices per case, deleted file recovery, disk map, system logs, USB history, browser history, full email headers, document comparison, contradictions, timeline, connection board, map, PDF viewer with metadata |
| **3. Alive** | Interviews, official requests, live sources, timed events, more endings, SQLite viewer, packet capture viewer, memory viewer, image steganography, audio spectrogram |
| **4. Extra** | Image and audio lab, tool unlocks, quick cases, overarching mystery reveal |

## 4.3 Terminal

The terminal is an internal parser over the virtual file system. It never evaluates JavaScript and has no host access.

| Group | Commands |
|---|---|
| Navigation | `help`, `clear`, `pwd`, `ls`, `cd`, `history` |
| Reading | `cat`, `stat`, `find`, `grep` |
| Forensics | `file`, `strings`, `xxd`, `sha256sum`, `exif`, `base64 -d` |
| Workstation only | `cp`, `mkdir`, `rm`, `unzip` |

Requirements: command history, Tab completion for commands and paths, quoted paths, and output redirection with `>` into the workstation. `rm` sends items to the trash. Pipes are optional in Phase 1. Terminal and graphical tools must call the same services, so their results always match.

## 4.4 Teaching the tools

The first time a tool opens, show one short card: what it does, when it helps, one example. The card can be reopened from the tool's help button. It must never refer to the current case.

---

# 5. Forensic Fidelity

Each artifact belongs to one of two levels. Do not blur them in code or in the interface help.

| Level | Meaning | Artifacts |
|---|---|---|
| **Real** | Actual bytes processed by a real algorithm | SHA-256, hex, file signatures, embedded metadata, AES, Base64, XOR, classical ciphers, ZIP; later SQLite files, packet captures, pixel steganography, spectrograms |
| **Modelled** | Structured records shown as a tool would show them | Partition map, unallocated space, system registry, executed programs, USB history, memory contents, cell tower records |

Modelled artifacts must still follow real-world logic. A modelled log cannot contain impossible sequences unless that anomaly is a clue.

## 5.1 Consistency rules

- A file's size equals its byte length.
- A hash displayed anywhere equals the hash of the stored bytes. Reference hashes that intentionally differ are case data and must be declared in the case source.
- A disguised file, such as a ZIP named `.jpg`, opens according to its extension by default and is identified correctly by its signature. Once identified, it can be extracted: extraction checks the bytes, never the extension.
- File system timestamps and embedded timestamps are separate and may disagree. That disagreement is a legitimate clue.
- File system, mail and message timestamps are stored in UTC and displayed in the device's time zone.
- Embedded dates without a time zone, such as EXIF, are kept and shown exactly as written. They are never converted, because the result would depend on the player's computer.

## 5.2 Evidence devices do not change

A forensic image is a frozen copy, so files on it can never appear, change or vanish. Anything that changes over time must come from a **live source**, such as an active mailbox or a cloud folder. Live sources arrive in Phase 3.

## 5.3 Derived items

Extracting or decrypting a file creates a new file in the case folder. It records its parent, the method and, for archives, the path inside the archive. A chain of derived items always leads back to one original on a device.

The ID of a derived item is `d-` plus the first 16 hexadecimal characters of the SHA-256 of parent item ID, method and inner path, joined by the separator `U+001F`. The inner path is empty for decryption. The same operation therefore always produces the same ID. The builder computes the same IDs, so rules, hints and accepted evidence can refer to a file that only exists after the player extracts it.

Decoded text is not a derived item. It is saved as a finding on the item that contained it.

---

# 6. Sealed Cases

The goal is to prevent **accidental** spoilers while the owner plays, debugs or edits the platform. Anyone determined to extract an answer from local data can do so, and that is acceptable.

## 6.1 Levels of protection

| Level | Technique | Used for |
|---|---|---|
| **Packed** | Whole content bundle encrypted with a key stored in the manifest | All case content, events, hints |
| **Locked** | AES-256-GCM, key derived with PBKDF2-SHA-256 from a password found in the case | Protected files |
| **Digested** | Salted PBKDF2 digests of accepted answers | Report grading |
| **Sealed** | AES-256-GCM, key unlocked by the submitted answers (section 6.4) | Endings |

A packed bundle is obfuscation only. A locked file is genuinely unreadable without its password, although a short or guessable password can be brute-forced.

Digests over small answer sets, such as five suspects, can also be brute-forced. They stop accidental reading, which is the goal.

All key derivations use PBKDF2-SHA-256 with 600,000 iterations and a random 16-byte salt. All encryption uses AES-256-GCM with a random 12-byte IV that is never reused. The iteration count is stored in the manifest and in each protected file, so it can change later. Use one salt per question and one per ending, so each submission derives each key once.

## 6.2 Password normalization

Each lock declares one of two modes:

| Mode | Treatment | When to use |
|---|---|---|
| `relaxed` | NFC, trim, single spaces, lowercase, accents removed | Default. The player deduces the password |
| `exact` | NFC and trim only | The password appears in the case written exactly as it must be typed |

A player who deduced the right word must never fail because of a capital letter or an accent. When a password is wrong, the interface says only that it did not work.

## 6.3 Canonical answers

Digests and ending keys only work if builder and runtime turn an answer into exactly the same text. One shared module does this for the builder, the verifier and the game.

| Question type | Canonical form |
|---|---|
| Single choice | Option ID |
| Multiple choice | Option IDs, sorted, joined by `U+001F` |
| Date and time | `YYYY-MM-DDTHH:mm`, cut at the declared precision, in the question's time zone |
| Short code | `relaxed` normalization, then spaces, dots, hyphens and slashes removed |

Dates are truncated, never rounded, and the input shows only the fields of the declared precision.

## 6.4 Ending keys

Each ending is encrypted with its own random key. That key is then wrapped once for each accepted combination of answers. A combination is the canonical answers to the questions that select the ending, in declared order, joined by `U+001E`. If a question accepts two spellings of a code, both open the same ending. An ending may have at most 16 combinations.

## 6.5 Developer safeguards

- Logs contain IDs and event types, never titles, bodies, passwords or answers.
- Item IDs are neutral, such as `f-0142`, never `murder-weapon-photo`.
- Error messages never print decrypted content.
- Platform development uses only the public fixture case (section 13.4).
- `.gitignore` excludes `*.mystery` and `*.mystery-author`, except the fixture. Sealed packages are kept outside the project folder.

## 6.6 Authoring protocol

1. The player provides theme, difficulty and duration, plus topics to avoid.
2. The author (Claude) works in a **conversation used only for authoring**, never the one used to program the platform.
3. The author writes the case source away from the project folder, builds the package and runs the verifier.
4. A second agent, without access to the source, plays the case blind (section 13.3).
5. The author delivers the `.mystery` file, the author archive and the spoiler-free summary.
6. The case source is never placed in the repository, the conversation never describes its content, and the author never saves case content to memory or shared notes.
7. The player avoids expanding the author's working steps, because they can show case content.

## 6.7 Author archive

The author's working files do not reliably survive between conversations. Without the source, a bug in a case could not be fixed and the overarching mystery could not continue.

Each delivery therefore includes a `.mystery-author` file, packed like the case content. It holds the case source, the fact graph, the overarching outline and a list of the names, numbers, domains and dates already used. The player stores it, never opens it, and attaches it when asking for a correction or a new case. The most recent archive replaces the previous ones.

---

# 7. Case Design Rules

## 7.1 Every case defines

- Three to six questions. One to three are visible in the briefing, and the others may appear during the investigation.
- A closed list of people and organizations.
- The true sequence of events, written before any clue.
- At least one false explanation that seems reasonable and can be disproved.
- The facts required to answer each question.
- One ending for the correct conclusion and at least one for a wrong accusation.

A question can spoil a case by itself: "Who deleted the files?" announces that files were deleted. Neither the text of a visible question nor its options may reveal something the player has not found. A question that would do so starts hidden and is revealed by a rule when the player finds the reason to ask it.

All people, companies, addresses, domains, phone numbers and documents are fictional. Use reserved domains such as `.example`, IP addresses from the documentation ranges (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`), and CPF or CNPJ numbers with invalid check digits.

## 7.2 Fairness

- Each required fact has two independent sources whenever possible.
- Passwords are deducible inside the case. No outside trivia, no brute force and no guessing the format.
- No puzzle depends on perceiving only a color or only a sound.
- A false lead always has evidence that refutes it.
- No optional event can make the case unsolvable.

## 7.3 Difficulty

| Mode | Hints | When the report is not fully confirmed |
|---|---|---|
| **Relaxado** | Unlimited | The player may return to the case, told only that something is not confirmed |
| **Normal** | Available, recorded in the report | The case closes with its ending |
| **Realista** | Disabled | The case closes with its ending; more consequences from Phase 3 |

## 7.4 Hints

Each required fact has three hints: where to look, which tool to use, and the direct answer. Requesting a hint offers a choice among the case questions, then gives the next useful hint for a fact the player has not yet reached. The third hint asks for confirmation.

The runtime infers progress from recorded actions, such as an opened item, a used tool or a solved lock. It may therefore repeat something the player already understood, and the text should tolerate that.

The complete fact graph never enters the package. The hint file carries only what the runtime needs: the order of the facts, which ones depend on others, the condition that marks each one as reached, and the texts (type `Hint`, section 12.6).

## 7.5 Overarching mystery

A larger story connects cases through recurring names, numbers and organizations. Its outline must exist before the first case, because its clues are planted there. The outline is stored in the author archive (section 6.7). No individual case may require it.

## 7.6 Case materials

The author creates material with code: documents, receipts, tables, maps, floor plans, app screens, handwritten-style notes and simple renders. It cannot produce convincing photographs of people or places.

Phase 1 cases are therefore built around documents, records and metadata. A clue never depends on a realistic photograph. If a case needs generic scenery, the author may ask the player for neutral photos, as long as the request reveals nothing about the case.

---

# 8. The Report

## 8.1 Question types

| Type | Example interface text |
|---|---|
| Single choice | Quem apagou os arquivos? |
| Multiple choice | Quais contas foram usadas? |
| Date and time | Quando o pen drive foi conectado? |
| Short code | Qual é o número do contrato original? |

Free-text explanations are encouraged and stored, but not graded. Date questions declare a precision (minute, hour or day) and a time zone, both shown beside the field. Answers are compared in their canonical form (section 6.3).

## 8.2 Grading

Each question receives one result:

- **Comprovado:** correct answer with sufficient evidence.
- **Correto, sem prova suficiente:** correct answer with weak evidence.
- **Não confirmado:** wrong or missing answer.

Sufficient evidence means at least the declared number of attached items belong to the accepted set for that question. Irrelevant attachments do not reduce the result, but at most five may be attached per question.

## 8.3 Before and after submitting

Before submitting, a readiness check called **Conferência** lists questions without an answer and answers without evidence. It never says whether anything is right.

Results by question appear only when the case closes. In Relaxado, a report that is not fully confirmed shows a single neutral message, and the player chooses between returning to the case and closing it. A closed case can always be reset.

## 8.4 Ending selection

Each ending declares which question IDs select it. The runtime derives a key from the canonical answers to those questions and tries each ending in declared order. The first that opens is shown. A packed default ending covers every other combination. A question that was never revealed counts as unanswered.

An ending for a correct conclusion has two versions, stored together:

- **Proven:** all questions that select the ending were graded **Comprovado**.
- **Not proven:** at least one was not. The conclusion may be right, but it does not hold up, and the story says so.

A wrong answer can never be **Comprovado**, so wrong accusations and the default ending have only the second version.

This is what makes evidence matter: naming the right person without proof is not a full victory.

## 8.5 Output

The finished report shows case number, dates, questions, answers, attached evidence with hashes and findings, method, hints used and conclusion. The method section is written automatically from the custody log of the attached items. If any question was never revealed, the report shows how many, without saying which.

It is saved in the workstation and can be printed through the browser.

---

# 9. Architecture

## 9.1 Stack

| Technology | Purpose |
|---|---|
| React, TypeScript strict, Vite | Application |
| Tailwind CSS | Styling with shared tokens |
| Zustand | Window and session state |
| Dexie | IndexedDB access |
| Zod | Package validation |
| Web Crypto API | SHA-256, PBKDF2, AES-GCM |
| fflate | ZIP reading and writing |
| exifr | Embedded image metadata |
| Vitest, Playwright | Tests |

Web Crypto requires a secure context: use `localhost` or HTTPS, not a page opened directly from disk. The latest exifr release is from 2021, so keep it behind the metadata service and call it with `reviveValues: false`, which returns dates as written. exifr only reads; the builder needs a separate writer, such as piexifjs. Do not add a router or an animation library in Phase 1.

## 9.2 Layers

```text
applications  ->  services  ->  storage
      |              ^
      v              |
   desktop      case engine
```

- **Applications** render and call services. They never read the database directly.
- **Services** hold the logic and do not import React.
- **Case engine** loads packages, evaluates rules and grades reports.
- **Storage** contains Dexie tables, migrations and backups.

## 9.3 Folders

```text
src/
  desktop/        shell, taskbar, start menu, windows, notifications
  applications/   one folder per application
  services/
    vfs/          volumes, paths, search
    forensics/    hash, signatures, strings, metadata, codecs, archives
    crypto/       key derivation, canonical answers, locks, sealing
    evidence/     items, findings, custody log
    clock/        case clock
  case-engine/    schemas, loader, events, hints, report
  storage/        database, migrations, backup
  shared/         components, types, errors
tools/
  case-builder/   source folder -> .mystery
  case-verifier/  solvability checks
  case-play/      text-only player used for blind playthroughs
fixtures/
  smoke-case/     public technical case with no story
tests/
```

Create a folder only when its first file exists.

## 9.4 Running the game and protecting saves

The browser keeps saved data separately for each address, **including the port**. By default, Vite moves to the next free port when its own is taken, so the game would open with an empty workstation.

| Use | Command | Address |
|---|---|---|
| Developing | `npm run dev` | `http://localhost:5190` |
| Playing | `npm run play` (production build and preview) | `http://localhost:4190` |

- Both use `strictPort: true`. If the port is taken, show an error instead of changing it.
- Always use `localhost`, never `127.0.0.1`, which counts as another address.
- Development therefore has its own database, and a broken migration cannot damage the real save.
- Provide a double-click launcher that starts the play command and opens the browser.

---

# 10. Virtual File System

## 10.1 Volumes

| Volume | Access | Lifetime |
|---|---|---|
| Workstation | Read and write | Permanent |
| Case folder inside the workstation | Read and write | Until the case is reset |
| Evidence device | Read-only | While the case is installed |

Attempting to write to a device produces a clear message: `Este dispositivo está protegido contra gravação. Copie o arquivo para a estação de trabalho.`

## 10.2 Types

```ts
type EntryBase = {
  id: string;
  volumeId: string;
  parentId: string | null;
  name: string;
  createdAt: string;
  modifiedAt: string;
  accessedAt?: string;
  isHidden: boolean;
};

type VirtualDirectory = EntryBase & { kind: "directory" };

type VirtualFile = EntryBase & {
  kind: "file";
  size: number;
  blobId: string;
  origin?: FileOrigin;
};

type FileOrigin = {
  itemId: string;
  method: "copy" | "extract" | "decrypt";
  parentItemId?: string;
  innerPath?: string;
  initialBlobId: string;
};

type VirtualEntry = VirtualDirectory | VirtualFile;

type TrashRecord = {
  entryId: string;
  originalParentId: string;
  deletedAt: string;
};

type VfsErrorCode =
  | "NOT_FOUND"
  | "NAME_CONFLICT"
  | "INVALID_NAME"
  | "WRONG_KIND"
  | "INVALID_MOVE"
  | "READ_ONLY"
  | "QUOTA_EXCEEDED";

type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
type VfsResult<T> = Promise<Result<T, { code: VfsErrorCode; entryId?: string }>>;
```

`origin` gives a workstation file its evidence identity. A copy uses the item ID of its source. An extracted or decrypted file uses its derived ID (section 5.3) and points to its parent. Files created by the player have no origin. If `blobId` differs from `initialBlobId`, the copy was modified.

`WRONG_KIND` covers operations on the wrong type of entry, such as listing a file.

## 10.3 Service

```ts
interface VirtualFileSystem {
  list(directoryId: string): VfsResult<VirtualEntry[]>;
  get(entryId: string): VfsResult<VirtualEntry>;
  resolvePath(volumeId: string, path: string): VfsResult<VirtualEntry>;
  read(fileId: string): VfsResult<Uint8Array>;
  createFile(parentId: string, name: string, data: Uint8Array, origin?: FileOrigin): VfsResult<VirtualFile>;
  createDirectory(parentId: string, name: string): VfsResult<VirtualDirectory>;
  write(fileId: string, data: Uint8Array): VfsResult<VirtualFile>;
  rename(entryId: string, name: string): VfsResult<VirtualEntry>;
  move(entryId: string, parentId: string): VfsResult<VirtualEntry>;
  copy(entryId: string, parentId: string): VfsResult<VirtualEntry>;
  trash(entryId: string): VfsResult<void>;
  restore(entryId: string): VfsResult<VirtualEntry>;
  deletePermanently(entryId: string): VfsResult<void>;
  search(volumeIds: string[], text: string): VfsResult<VirtualEntry[]>;
}
```

Rules: names are unique within a directory; a directory cannot move into itself; writes never alter a shared blob but create a new one; restoring to a missing folder places the item on the workstation desktop; `search` compares names only, and content search belongs to `grep`.

Email and conversations are structured records attached to a device, not files. Their attachments are files in that device.

---

# 11. Desktop

## 11.1 Window state

```ts
type Bounds = { x: number; y: number; width: number; height: number };

type WindowState = {
  id: string;
  appId: string;
  title: string;
  bounds: Bounds;
  restoreBounds?: Bounds;
  mode: "normal" | "maximized";
  isMinimized: boolean;
  params?: Record<string, string>;
};

type WindowManagerState = {
  windows: Record<string, WindowState>;
  stack: string[];
  focusedId: string | null;
};
```

Stacking order is the `stack` array, and focus is one ID. This avoids conflicting `zIndex` and `isFocused` values. A minimized window remembers whether it was maximized.

## 11.2 Behavior

- Open, focus, move, resize, minimize, maximize, restore, close.
- The taskbar always stays above windows, and maximized windows end at its edge.
- The title bar can never leave the usable area, including after a browser resize.
- Applications declare a minimum size and whether they allow several windows.
- Clicking the active taskbar item minimizes it.
- Files open through one association registry.
- Open windows, their positions and unsaved text survive a page reload.
- Never depend on shortcuts the browser reserves, such as Ctrl+W, Ctrl+T and Ctrl+N. The right mouse button opens the system's own menu inside the desktop.

## 11.3 Visual direction

> Replaced on 2026-12-28 by the approved design in `docs/design/sala-de-pericia/`. The table below is history.

A calm, professional workstation. Compact layouts, subtle borders, restrained motion, one accent color. It must not copy Windows or macOS, and it must avoid the green-on-black "movie hacker" look.

| Token | Value |
|---|---|
| Background | `#101216` |
| Surface | `#191D24` |
| Elevated | `#252B35` |
| Border | `#343B46` |
| Text primary | `#F1F3F5` |
| Text secondary | `#A4ACB8` |
| Accent | `#6EA8FE` |
| Success, warning, danger | `#57B88A`, `#E4B45D`, `#E06C75` |

Use Inter for the interface and JetBrains Mono for technical data, both bundled locally. Provide visible keyboard focus, labels for icon buttons, and support for reduced motion.

---

# 12. Case Engine

## 12.1 Package

A `.mystery` file is a ZIP containing two entries:

```text
manifest.json   readable: format, ID, title, version, duration, difficulty, packing key
content.bin     encrypted ZIP with everything below

content/
  briefing.json
  people.json
  devices.json      volumes, directories, file records
  mail.json
  messages.json
  events.json
  hints.json
  report.json       questions, digests, accepted evidence, sealed endings
  blobs/            file bytes, named by ID
```

The manifest title and description must not contain spoilers.

## 12.2 Loading

1. Check the ZIP structure, entry names and size limits.
2. Validate the manifest and format version.
3. Decrypt and validate the content with Zod.
4. Check that IDs are unique and references exist.
5. Finish all decryption, extraction and hashing.
6. Only then open the database transaction and store everything, or nothing.

The order of steps 5 and 6 matters. IndexedDB closes a transaction that waits for other work, such as a key derivation, and keeps what was already written. The same applies to every player action: compute first, then save in one short transaction.

Initial limits: 60 MB packed, 150 MB unpacked, 2,000 files. Web Crypto decrypts AES-GCM in one piece, so several copies of the package are in memory at once. Unknown fields are rejected. Case text is rendered as text or restricted Markdown, never as raw HTML.

**Case updates.** Importing a newer version of an installed case keeps the progress if every item ID it references still exists. Otherwise, the game explains that the case must be reset and asks before doing it.

## 12.3 Events

Phase 1 needs a small rule system.

```ts
type ToolId = "hash" | "hex" | "signature" | "strings" | "metadata" | "decoder";

type Condition =
  | { type: "opened"; targetId: string }
  | { type: "analyzed"; targetId: string; tool: ToolId }
  | { type: "unlocked"; lockId: string }
  | { type: "evidenceSaved"; targetId: string }
  | { type: "flag"; name: string; value: boolean }
  | { type: "all"; of: Condition[] }
  | { type: "any"; of: Condition[] };

type Action =
  | { type: "notify"; title: string; body: string }
  | { type: "setFlag"; name: string; value: boolean }
  | { type: "addDevice"; deviceId: string }
  | { type: "revealQuestion"; questionId: string }
  | { type: "deliverToInbox"; messageId: string };

type Rule = { id: string; when: Condition; then: Action[] };
```

- `targetId` accepts device items, messages and derived items.
- `analyzed` exists because opening a photo is different from reading its metadata. It proves that the tool was used, not that the result was understood, so a rule that reveals a question should prefer a solved lock or an opened derived item.
- Terminal commands record the same events as the graphical tools.
- Each rule fires at most once per case.
- Rules run in file order until none fires, so evaluation always ends.
- A player action and its resulting changes are saved in one transaction.
- `deliverToInbox` targets the investigator's own mailbox, never an evidence device. These messages belong to the case and are removed when it is reset.

## 12.4 Case clock

The case has its own date and time, set by the briefing. In Phase 1 it is fixed and shown in the taskbar during a case. In Phase 3 it advances through declared player actions, never through the real clock, so the same actions always produce the same result.

A fixed clock cannot order the custody log, so entries use a sequence number and the **investigation time**: active time spent on the case, shown as `T+00:42:10`. It pauses when the tab is hidden or idle for five minutes. No rule or grade may depend on it.

## 12.5 Evidence and custody

```ts
type Finding = { tool: ToolId; label: string; value: string };

type EvidenceItem = {
  id: string;
  caseId: string;
  number: number;
  source: { kind: "file" | "mail" | "message"; itemId: string; deviceId: string };
  sha256?: string;
  title: string;
  description: string;
  tags: string[];
  findings: Finding[];
  sequence: number;
  investigationMs: number;
};

type CustodyEntry = {
  id: string;
  evidenceId: string;
  action: "collected" | "hashed" | "copied" | "extracted" | "decrypted" | "analyzed" | "reported";
  tool?: ToolId;
  sequence: number;
  investigationMs: number;
};
```

Saving a working copy as evidence saves the item in its `origin`. If the copy was modified, the interface warns the player and saves the original. Saving an extracted or decrypted file saves the derived item, with its full chain back to the device shown in the custody log. Accepted evidence for a question may list device items, messages and derived items.

Actions on an item before it is collected are also recorded and join its custody log when the player saves it.

## 12.6 Package types

```ts
type Manifest = {
  formatVersion: 1;
  id: string;
  version: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  difficulty: 1 | 2 | 3;
  packing: { key: string; iv: string };
  kdfIterations: number;
};

type Briefing = {
  body: string;
  startsAt: string;
  timeZone: string;
};

type Person = { id: string; name: string; description: string };

type Device = {
  id: string;
  name: string;
  kind: "laptop" | "phone" | "usb";
  timeZone: string;
  volumeIds: string[];
  isInitial: boolean;
};

type MailMessage = {
  id: string;
  deviceId: string;
  folder: string;
  threadId: string;
  from: string;
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  sentAt: string;
  isRead: boolean;
  attachmentIds: string[];
};

type Conversation = {
  id: string;
  deviceId: string;
  title: string;
  participants: string[];
  messages: ChatMessage[];
};

type ChatMessage = {
  id: string;
  sender: string;
  sentAt: string;
  text: string;
  attachmentIds: string[];
};

type Question = {
  id: string;
  text: string;
  type: "single" | "multiple" | "date" | "code";
  options?: { id: string; label: string }[];
  precision?: "day" | "hour" | "minute";
  timeZone?: string;
  startsHidden: boolean;
  salt: string;
  digests: string[];
  acceptedEvidence: string[];
  minimumEvidence: number;
};

type Sealed = { iv: string; data: string };

type Ending = {
  id: string;
  selectedBy: string[];
  salt: string;
  wrappedKeys: Sealed[];
  body: Sealed;
};

type EndingBody = { title: string; whenProven?: string; whenNotProven: string };

type Hint = {
  factId: string;
  questionId: string;
  order: number;
  needsFacts: string[];
  reachedWhen: Condition;
  texts: [string, string, string];
};
```

Binary values are stored in Base64. Each type has one Zod schema, and the TypeScript type is inferred from it. Directory and file records use the types in section 10.2.

## 12.7 Protected files

A protected file starts with a header that contains everything needed to open it except the password:

```ts
type LockHeader = {
  lockId: string;
  normalization: "relaxed" | "exact";
  iterations: number;
  salt: string;
  iv: string;
};
```

The bytes are the text `MOSLOCK1`, the header length as a 4-byte big-endian integer, the header in UTF-8 JSON, and the ciphertext. The encrypted content is a ZIP with a single file, which keeps the original name hidden until the file is opened.

Because the header travels with the bytes, the file still opens after being copied, renamed or extracted from a ZIP. The signature tool identifies it as a protected file.

---

# 13. Builder, Verifier and Fixture

## 13.1 Source-only information

The case source includes a fact graph that is **removed from the package**:

```ts
type CodecStep = { codec: "base64" | "hex" | "xor" | "caesar" | "vigenere"; key?: string };

type Proof =
  | { check: "textContains"; value: string }
  | { check: "metadata"; field: string; value: string }
  | { check: "signature"; format: string }
  | { check: "hashDiffers"; reference: string }
  | { check: "decodes"; steps: CodecStep[]; contains: string }
  | { check: "visual"; note: string };

type Fact = {
  id: string;
  requiredFor: string[];
  sources: { itemId: string; needsFacts: string[]; proof: Proof }[];
};
```

A `proof` states what a tool must return when the player examines the item. The verifier runs it against the finished package with **the same services the game uses**. Without this, the author could declare a clue that was never written into the file, and the case would still pass.

## 13.2 Verifier

The verifier fails the build unless all of these hold:

1. Every reference exists, and every ID is unique and neutral.
2. Every proof passes against the packaged bytes.
3. Starting from the initial devices and firing rules as facts are reached, all required facts can be reached.
4. Every lock opens with its declared password, that password is a reachable fact, and `exact` passwords appear literally in a reachable item.
5. Every declared hash and signature matches the bytes.
6. Every hidden question can be revealed.
7. Every question's correct answers grade as **Comprovado** with reachable evidence.
8. Every accepted combination opens its intended ending, in every version it declares.
9. Each required fact has three hints, and its `reachedWhen` condition can become true.
10. No password or answer appears in the manifest, in a file name chosen by the builder or in an ID.

It warns when a required fact has only one source, and counts `visual` proofs, which only the blind playthrough can check.

The player-facing summary shows only counts and pass or fail:

```text
Case 001: PASS
Clues checked against bytes: 27/27 (visual: 2)
Required facts reachable: 14/14
Locks verified: 3/3
Questions verified: 5/5
Endings verified: 3/3
Blind playthrough: solved, 1 hint used
Warnings: 1
```

## 13.3 Blind playthrough

The verifier proves that the clues exist. It cannot prove that the deductions are reasonable, and the player cannot test their own case. A second agent covers this gap.

It receives only the `.mystery` file and `case-play`, a text-only program that offers what the interface offers: list, read, view images, use tools, open locks, ask for hints and submit. It never sees the source, the fact graph or the author's notes.

- If it solves the case with the expected reasoning, the case is delivered.
- If it needs many hints or gets stuck, the author fixes the clue and repeats with a **new** agent.
- If it reaches the right answer by a shortcut, the author closes the shortcut.

An agent is not a person and may find hard things easy, so this check reduces the risk of an unfair case without removing it.

## 13.4 Fixture case

`smoke-case` contains neutral technical data with no story. It covers: text, CSV, image with metadata, disguised ZIP with a locked file inside, encoded text, email with attachment, conversation, rule, visible question, hidden question, a question with two accepted answers, hint, and endings in both versions. Its answers are public. All platform development and tests use it. It grows with each milestone instead of being complete from the start.

---

# 14. Saving and Backup

- Save every relevant action immediately to IndexedDB.
- Call `navigator.storage.persist()` and show the result in settings.
- Use schema versions and migrations from the first database.
- Export one backup file with workstation, notes, evidence, progress and reports. Offer it whenever a case closes.
- Offer to include installed cases in the backup, because they may be large.
- Restoring validates the entire file before replacing anything and first offers a backup of the current state.
- Resetting a case removes its progress, evidence, case folder and case messages in the investigator's inbox, after confirmation. Closed reports and notes outside the case folder are kept.
- **Exportar diagnóstico** saves a file with versions, IDs, event types and error codes only. The player can send it to report a problem without reading or revealing content.
- Show a visible warning whenever saving fails.

---

# 15. Phase 1 Implementation Plan

Finish each milestone and verify it before starting the next. The application must remain runnable throughout.

The order reaches a playable sealed case at **M5**, halfway through, so the core loop is tested before most tools are built.

## M0. Project

Set up the stack, strict TypeScript, linting, tests, fixed ports (section 9.4), the double-click launcher and a short README.

**Done when:**
- Development server, type check, tests and production build all run without errors.
- Starting on a taken port fails with a clear message instead of changing port.

## M1. Desktop

Shell, wallpaper, icons, taskbar, start menu, clock, notifications, window manager and application registry, with two simple test windows.

**Done when:**
- All behaviors in section 11.2 work at 1280x720 and 1920x1080.
- Restoring returns the exact previous bounds, including after minimizing a maximized window.
- Window manager logic has unit tests.

## M2. Files and storage

Database, volumes, VFS service, Explorer, Visualizador, Bloco de notas, trash and associations.

**Done when:**
- Every VFS operation and error code has a test.
- Writing to a read-only volume fails without changing data.
- Open windows, files and notes survive a reload.

## M3. Package and fixture

Schemas, builder, loader, first version of `smoke-case`, Central de casos and device mounting.

**Done when:**
- The fixture is built, imported and browsed without platform changes.
- Invalid, truncated and oversized packages are rejected and leave nothing stored.
- Resetting restores the initial state.

## M4. Core investigation

Evidências with findings and custody, Metadados, protected files, Cofre, ZIP extraction, derived items, Laudo pericial, grading and endings.

**Done when:**
- An end-to-end test solves `smoke-case` from import to the proven ending. Others reach the not proven version and a wrong accusation.
- Both accepted answers of the two-answer question open the same ending.
- The locked file inside the disguised ZIP can be extracted, opened and used as evidence.
- A photo date is identical with the computer set to two different time zones.
- A wrong password never reveals information.

## M5. First playable case

Verifier, `case-play` and **Caso 000**: a sealed case of 10 to 15 minutes, with one device, two questions, one protected file and one false lead, following section 6.6. It uses only what M4 delivers and may have fewer questions than section 7.1 asks for. Hints, rules and hidden questions arrive in M8, and the verifier starts checking them there.

**Done when:** the verifier and the blind playthrough pass, and the player has played it.

**Gate:** the player answers one question: *did I want to know the answer?* If not, fix case design and the core loop before M6.

## M6. Communications

E-mail, Mensagens and the investigator's inbox.

**Done when:** messages, search and attachments work, and attachments open through the association registry.

## M7. Forensic tools

Hash, hex, signatures, strings, decoder and Terminal.

**Done when:**
- Hash and cipher functions pass published test vectors.
- Terminal and graphical tools return the same results and record the same events.
- The hex viewer scrolls smoothly on a 20 MB file.

## M8. Guidance and safety

Rules, hidden questions, hints, difficulty modes, tool cards, backup, restore, diagnostics, settings, keyboard use and error messages.

**Done when:**
- A hidden question appears in `smoke-case` after its condition is met.
- Hints never repeat a fact already marked as reached.
- A backup restores correctly in a clean browser profile.

## M9. First full case

Overarching outline and one original case of 45 to 60 minutes, following section 6.6.

**Done when:** the verifier and the blind playthrough pass, and the player finishes the case or records exactly where they got stuck.

## 15.1 Gate for Phase 2

After the first full case, the player answers:

1. Did I want to continue when I got stuck?
2. Which tool was most fun, and which felt like a chore?
3. Did the solution feel fair?
4. Was the interface ever the obstacle?

Phase 2 follows those answers. If the case was not enjoyable, fix case design and the core loop before adding tools.

---

# 16. Risks

| Risk | Mitigation |
|---|---|
| Building tools forever and never playing | A sealed case at M5 and a full one at M9 |
| Improving this document forever and never building | After 2.1, change it only when a milestone reveals a problem |
| Spoilers during development | Sealed cases, neutral IDs, fixture-only development |
| Unsolvable case | Proofs run on real bytes, reachability check and hints |
| Solvable but unfair case | Fairness rules, blind playthrough and player notes |
| Case cannot be fixed or continued later | Author archive |
| Feels like a technical exam | Tool cards, difficulty modes, story-led questions |
| Lost progress | Fixed ports, immediate saves, persistent storage, backup |
| Large files slow the interface | Virtualized lists, heavy processing in Web Workers |

---

# 17. Instructions for the Coding Agent

1. Read this document fully and inspect the existing project before changing anything.
2. Implement **one milestone at a time**, starting with M0.
3. State the milestone scope and assumptions briefly, then build. Ask only when a missing decision blocks the work.
4. Write tests with the logic, not afterwards.
5. Never claim something works without running it.
6. Do not add Phase 2 features, dependencies or placeholder buttons.
7. Never create story content in the repository. Use `smoke-case`.
8. Never open, decrypt, print or summarize the contents of a sealed case. If a bug requires it, warn the player first.
9. If this document is wrong or contradicts itself, say so and propose the smallest change. Do not improvise silently.
10. Finish each milestone by reporting what was built, test results, known limitations and the next step.

**First task:** implement M0 and M1 only.
