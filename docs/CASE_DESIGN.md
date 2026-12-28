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
- Give documents different voices and shapes: a receipt, a torn note, a chat export, a floor plan, a
  list of calls. Avoid several reports in the same tone.
- Let the player combine two sources to find something out. Do not write the conclusion in a file.
- Files that serve nothing must be few and quick to dismiss.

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

Conditions: `opened`, `analyzed` (only the `metadata` tool today), `unlocked`, `evidenceSaved`, `flag`,
`all` and `any`. A device given by a rule has `isInitial: false`, and a question has
`startsHidden: true`. New devices and questions announce themselves. `deliverToInbox` arrives in M6.

An item inside a ZIP or a protected file is named by its derived ID. Get it with `resolveItem` of
`tools/case-builder/seal.ts`.

## What the verifier demands

- At least three different ways of finding things out.
- No more than half of the facts found by plain reading.
- At least one reaction for every five minutes of the estimated time.

These numbers are a first guess, to be corrected by what the player says. They do not measure emotion.

## Blind playthrough

Ask the agent for more than a solution. After each discovery it writes, before going on, what it wants
to know now and what it believes. Rewrite any stretch where the answer is "nothing", where it only
reads, or where the culprit is obvious before the middle.
