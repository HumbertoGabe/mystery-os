# Designing a case that grips

For whoever writes a case. It adds to section 7 of the blueprint and wins where they differ. The first
sealed case was solvable and still boring: it had a lot of text and little else. The player asked for
something varied and exciting, that makes them want to know the answer.

There is no word limit. Text is fine when the player wants to read it. It fails when reading is the
only thing to do.

## What the player must feel

| Moment | Requirement |
|---|---|
| First minute | Something strange or urgent, with someone at stake. Not a list of duties or background |
| First five minutes | One discovery that makes the situation worse or different |
| Middle | A belief the player held turns out to be false, through evidence they found themselves |
| Every discovery | Answers one question and raises a better one |
| Before the report | The player suspects somebody and has a reason to doubt it |
| Ending | Pays off the first strange thing, and what the player did changes it |

Write in one sentence what the player will be dying to know. If the sentence is about a file or a
number instead of a person, find another case.

## Variety

- Never ask for the same kind of action twice in a row.
- Mix what the game offers: photos and drawings to look at closely, tables to cross-check, metadata that
  contradicts a story, disguised archives, protected files, hidden files, a device that arrives later.
- Let people speak. A conversation with pictures, gaps and a sudden change of tone tells more than a
  report about the same people, and an e-mail in the trash asks why it was thrown away.
- Give documents different voices and shapes: a receipt, a torn note, a chat export, a floor plan, a
  list of calls. Avoid several reports in the same tone.
- Codes must be short and leave a trace of how to open them: a key said in a chat, a habit of the author.
  A code without a clue is a wall, not a puzzle. Write them with `encodeSteps` and prove them with `decodes`.
- Let the player combine two sources to find something out. Do not write the conclusion in a file.
- The player can search every visible text at once. A name or number that solves the case by being typed there is
  too easy: hide it in a picture, a table to cross-check, a protected or an encoded file.
- Files that serve nothing must be few and quick to dismiss.

## Pictures

The player found the drawn pictures ugly, and stopped believing in them. A picture must pass for what it
claims to be, or it does not go in.

| What it shows | How to make it |
|---|---|
| Receipt, note, letter, ticket, label | HTML with `renderImage`, finish `photo` or `scan` |
| Chat, bank app, map, web page | HTML with `renderImage`, finish `screen` |
| Place, object, person | A real photograph as the base. Never shapes drawn with code |
| Security camera | A real photograph under finish `camera`, with the time written over it |

```ts
import { dataUrl, renderImage } from "file:///C:/.../misterio/tools/case-builder/render.ts";
const note = await renderImage({ html: "<style>...</style><div>...</div>", width: 1200, height: 1600, finish: "photo" });
```

- Real photographs must be in the public domain or CC0. Keep the file, its address and its license in the
  author's folder. Search with generic words: a search leaves the computer, so it must not tell the plot.
- Nobody recognizable: backs, hands, distance or shadow. A real face must not become a suspect.
- Add the metadata after rendering, with `withMetadata`.
- Windows has believable handwriting: `Ink Free`, `Segoe Print`, `Segoe Script`.
- **Look at every finished picture**, whole and at the detail that matters. Redo what looks like a drawing.

**Details to search for.** The viewer shows the whole picture, and the player zooms with the wheel and
drags. Use it: a reflection, a clock in the background, a name on a label. Make the picture large, at
least 2000 pixels on its longer side, so that the detail is sharp when zoomed and easy to miss when
whole. The viewer also turns the picture and changes brightness and contrast, so a detail may be in the dark or
upside down. The case must give a reason to look closer, and the detail must be readable at 300%.

## Things happen

Rules make the case answer the player: a new device, a new question, or a notice such as a call from
the client. Use them for turns in the story, not to congratulate.

```ts
rules: [
  {
    id: "r-0001",
    when: { type: "unlocked", lockId: "lock-0001" },
    then: [
      { type: "notify", title: "...", body: "..." },
      { type: "addDevice", deviceId: "dev-0002" },
      { type: "revealQuestion", questionId: "q-0002" },
    ],
  },
],
```

Conditions: `opened`, `analyzed` (with `hash`, `hex`, `signature`, `strings`,
`metadata` or `decoder`), `unlocked`, `evidenceSaved`, `flag`,
`all` and `any`. A device given by a rule has `isInitial: false`, and a question has
`startsHidden: true`. New devices and questions announce themselves. `deliverToInbox` brings an e-mail to
the investigator: a client who insists, a colleague with a result, a threat. See "E-mail and conversations"
in `TECHNICAL.md`.

An item inside a ZIP or a protected file is named by its derived ID. Get it with `resolveItem` of
`tools/case-builder/seal.ts`.

## The resolution

`resolution` in `source.ts` is the text that the player reads after proving everything or giving up. The verifier
demands it.

- Tell what really happened, in order, as a story: who, why, and what each one hid.
- Explain the lies and the false trail that the player probably believed.
- Say where the decisive clues were, so that who gave up understands how the case could be solved.
- Do not tell the player that they were right or wrong. The report already does.

A failed delivery does not say what is wrong, and the player may try again without limit. A question with few
options can then be solved by elimination, so ask for evidence, a date, a code or several options.

## The same conversation on two devices

`sharedId` links the conversations that two devices hold. The player can then compare them. Use it only when the
difference matters: a message that one side deleted, or that never arrived. Do not mention the difference anywhere.

## Hints

Every fact that a question requires has three texts: where to look, which tool to use, and the answer.

```ts
hints: [
  {
    factId: "k-0001",
    questionId: "q-0001",
    order: 1,
    needsFacts: [],
    reachedWhen: { type: "opened", targetId: "f-0002" },
    texts: ["...", "...", "..."],
  },
],
```

- `order` is the order in which a player would find things out.
- `reachedWhen` is what the player does to find the fact. If there are several ways, join them with `any`: a
  hint about something already found is worse than none.
- `needsFacts` lists what must be known first. The game gives those hints before this one.
- The first text must not say more than where to look. The third one gives the fact, not the culprit.
- The report shows the hints of a question together, so each text must make sense without the others.

## What the verifier demands

- A resolution.
- Three hints for each required fact.

- At least three different ways of finding things out.
- No more than half of the facts found by plain reading.
- At least one reaction for every five minutes of the estimated time.

These numbers are a first guess, to be corrected by what the player says. They do not measure emotion.

## Blind playthrough

Ask the agent for more than a solution. After each discovery it writes, before going on, what it wants
to know now and what it believes. Rewrite any stretch where the answer is "nothing", where it only
reads, or where the culprit is obvious before the middle.
