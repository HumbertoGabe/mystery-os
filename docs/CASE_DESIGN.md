# Designing a case that grips

For whoever writes a case, and the only document to read: the blueprint and `TECHNICAL.md` are not needed. The first
sealed case was solvable and still boring: it had a lot of text and little else. The player asked for
something varied and exciting, that makes them want to know the answer.

There is no word limit. Text is fine when the player wants to read it. It fails when reading is the
only thing to do.

## Method

Work in a conversation used only for authoring, in a folder outside this project. The player reads that
conversation, so never describe the case in it. Go in this order: a change on one page costs little, and the
same change after the files exist costs the whole case.

1. **Premises.** Write five, of two sentences each: the strange first thing, and what the player will be dying to
   know. They must differ in place, crime and kind of evidence. Develop only the best one.
2. **Outline**, two pages at most, in `outline.md`: what really happened, in order; the lie of each person; the false
   explanation and what refutes it; three to six questions; and a table with one line per discovery: what the
   player does, what they find, what they now believe, what they want to know next.
3. **Critique of the outline.** An agent that did not write it reads only the outline and lists what is boring, easy
   to foresee, only reading, solvable by a shortcut, or confusing (see "Easy to follow"). Fix the outline and repeat
   until nothing serious is left. Do not create files before that.
4. **Facts first.** In `source.ts`, write facts, questions, rules and endings before the content. Then write the
   files that they need, and only then the few that give life to the devices.
5. **Build often.** `build` answers in a few lines. Repair the part that failed, never the whole case. When the texts
   are ready, do the reading of "Texts that a person wrote" before the pictures.
6. **Pictures** one at a time, each looked at. Keep the finished files in the folder and read them in `source.ts`,
   so that a change of text does not draw them again.
7. **Blind playthrough** with a new agent. After a correction, repeat only if the way to solve the case changed.
8. **Delivery:** the `.mystery`, the `.mystery-author` and the summary that `build` prints. The player puts the
   first one in `casos/`.

The strongest model is worth its price in steps 1 to 3 and 7. Steps 4 to 6 follow the outline and can use a cheaper one.

Every person, company, address and domain is invented. Domains end in `.example`, IP addresses come from
`192.0.2.0/24`, `198.51.100.0/24` or `203.0.113.0/24`, and CPF or CNPJ numbers have wrong check digits. Each required
fact has two independent sources when possible, no puzzle depends only on a color or a sound, and no optional event
makes the case unsolvable. A visible question, its options and the title of the case must not tell what the
player has not found: hide the question and reveal it with a rule.

## Commands

Run them in the folder of this project.

| Command | Result |
|---|---|
| `node tools/case-builder/cli.ts build <folder> <out.mystery> [playthrough]` | Builds and verifies. Writes nothing if a check fails |
| `node tools/case-builder/cli.ts archive <folder> <out.mystery-author>` | Packs the author's folder, without earlier packages |
| `node tools/case-builder/cli.ts restore <in.mystery-author> <empty folder>` | Unpacks it |
| `node tools/case-play/cli.ts <case.mystery> <session folder> [command]` | Plays by text. Without a command, lists them |

## The source

`source.ts` exports a `CaseSource` as default. The types are in `tools/case-builder/source.ts` and
`src/case-engine/schemas.ts`, and `fixtures/smoke-case/source.ts` is a complete example. Import code by address:

```ts
const tools = "file:///C:/.../misterio/tools/case-builder";
const { localTime } = await import(`${tools}/time.ts`);
sentAt: localTime("2026-03-01 14:30", "America/Manaus"),
```

- **Times** are stored in UTC. Write them with `localTime`, as the clock of the person showed them. It refuses a time
  that did not exist there.
- **IDs** are a known prefix and a number: `f`, `dev`, `vol`, `p`, `m`, `c`, `r`, `q`, `o`, `e`, `k` (fact), `s`
  (shared conversation) or `lock`, such as `f-0142`.
- **Proofs.** `textContains` reads text files. In a file with zero bytes it uses the strings tool, as the player must.
  `decodes` runs the decoder on the whole item or, with `input`, on an excerpt that is written in it.
- **E-mail and conversations** are records of a device, not files. Their attachments are files of the same device.
  The first participant of a conversation is the owner of the device, shown on the right. `isRead` is what the
  owner had read, so it may be a clue.
- **Messages to the investigator** have `deviceId: "inbox"` and arrive only through `deliverToInbox`. They are never
  evidence. A file attached to one must be on a device already received: put `addDevice` before it, in the same rule.
- **At the start.** A rule with a flag that is never set, such as `{ type: "flag", name: "start", value: false }`, fires
  when the case starts. It does not count as a reaction.
- **Opened.** Opening a conversation counts for all its messages, and opening an e-mail thread for the messages
  of that folder. `analyzed` needs a file: no tool opens a message.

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

### A clear way in

The player asked for it: a good story still stops whoever does not know where to begin. The game shows the questions on
the wall, but only the author can give the first step.

- The summary ends with one concrete thing to look at first: a place, a device or a person, and why. "Comece pelo
  celular: a última ligação foi às 23h12" is a way in. "Investigue o caso" is not.
- That first thing can be opened at once, without a password or a technical tool, and leads to a second one. By the
  third discovery the player chooses the way alone.
- Each visible question names what is to be found out, in one sentence that makes sense before any file is opened.
- At any point there are at least two things to try, so that being stuck in one does not stop the case.
- The first step says where to begin, never that an item is the important one: what it means is still the player's to
  find out.

In the blind playthrough, ask the player what they would do next after the summary and after each discovery. An answer
like "I do not know" is a defect of the case.

### Easy to follow

The player asked for less confusing stories. The mystery is in what happened, never in understanding what was said.

- The whole truth fits in five sentences that a friend would understand on the first telling. If it does not, cut a
  person, a motive or a twist before writing any file.
- One crime and one central question. A second plot exists only if it explains the first.
- Four to six people matter, and each one has a clear role from the first mention. Their names differ in the first
  letter and in the sound. A person has one name everywhere, and a nickname only after something shows whose it is.
- One false trail, or two in a long case. What refutes it is as clear as what suggested it.
- One twist changes what the player believes. Several in a row make them stop believing in anything.
- Few dates and times matter, and they are easy to compare. Different time zones or wrong clocks appear only when they
  are the puzzle, and one at a time.
- Each discovery can be told in one sentence: "Ela mentiu sobre onde estava." If it needs a paragraph, split it.
- When something important changes, somebody says it in plain words soon after, in a message or a notice, without
  concluding for the player.
- Everyday material does not open questions. No strange name, unexplained number or secret that leads nowhere.
- The resolution leaves no loose end: every strange thing that the player saw is explained.

In the blind playthrough, ask three times, at the beginning, middle and end: who is who, what happened so far, and what
is still missing. Wrong or vague answers about what was already shown are a defect of the case, not of the player.

## Heavier themes

The player allows them. Murder, kidnapping, abuse, domestic violence, addiction, corruption, organized crime, revenge,
grief and suicide may be at the center of a case. Do not soften a story that needs weight.

- Weight comes from what it does to people: who was left, who knew and said nothing, what someone would give to undo
  it. Not from descriptions of wounds.
- The victim is a person before being a victim: the devices show a life, with humor and defects.
- Whoever did it has a reason that the player understands without accepting. No monsters without a motive.
- Violence is found by its traces, such as a message, a report or a silence. Show no detail that the story can do without.
- Suicide and self-harm never come with a method in detail, nor as a solution to anything.
- No sexual scenes. Sexual violence may exist as a fact of the story and is never described. Nothing sexual involves a
  minor, in any form.
- Lighter moments stay: people joke in bad times too, and without them the weight stops being felt.

Not every case has to be heavy. Vary, as with the place and the crime.

## Texts that a person wrote

The player notices texts that sound like an AI, and they break the story. Every text of the case is in Brazilian
Portuguese and is written by somebody, in a hurry or not, to somebody, for a reason.

Never write:

- a contrast that nobody needs: "não é apenas X, é Y", "mais do que X, Y";
- groups of three by habit, sentences of the same length, or a paragraph that ends in a line of effect;
- people who explain what both already know: "Como você sabe, sou seu irmão e trabalho no porto";
- feelings by name in place of what the person does: "estou tomado por uma angústia profunda";
- words that nobody says: "crucial", "meticuloso", "ressoar", "tapeçaria", "um misto de", "em meio a", "vale ressaltar";
- clever short lines, dry and with the meaning left out, as in the dialogue of a film. The player pointed at this one:
  "Pode, mas volta marrom". Nobody answers a friend like that. A person says what comes back, and why, with words to
  spare: "pode sim, só q vai voltar toda suja de barro kkk depois n reclama". One character may be witty, never all;
- vague menace: "algumas verdades deveriam ficar enterradas", "você não sabe com quem está lidando";
- dashes in chats, perfect punctuation for everybody, or lists and titles in a message between friends;
- names that come first to an AI. Choose by the age, the region and the family of the person.

Write:

- conversations with short messages, sent in pieces, with "vc", "tá", "kkk", typing mistakes, audio that nobody
  transcribes, questions that stay without an answer and subjects that change in the middle;
- a different way of writing for each person: who uses a full stop, who writes in capitals, who answers "ok", who sends
  five messages in a row. Without the name on top, the player still knows who it is;
- concrete things: the price, the bus line, the brand of the coffee (invented), the neighbour's dog;
- official documents that are dry and bureaucratic, as real ones are, and summaries that go straight to the fact.

For each line of a conversation, imagine it arriving on your phone from a cousin. If it sounds rehearsed, or if you would
have to ask "como assim?", write it again. Short is fine ("blz", "to indo"). Short and brilliant is not.

Then read every text again, in a new agent that receives only the texts and this section. It marks each sentence that
sounds written by an AI, or that could be of any other person. Rewrite those by thinking of who writes and to whom, not
by changing words. Repeat until it marks none that matters. The summary, the notices, the interviews, the hints and the
resolution go through it too: they are what the player reads most.

## Variety

- Never ask for the same kind of action twice in a row.
- Mix what the game offers: photos and drawings to look at closely, tables to cross-check, metadata that
  contradicts a story, disguised archives, protected files, hidden files, a device that arrives later.
- Let people speak. A conversation with pictures, gaps and a sudden change of tone tells more than a
  report about the same people, and an e-mail in the trash asks why it was thrown away.
- Give documents different voices and shapes: a receipt, a torn note, a chat export, a floor plan, a
  list of calls. Avoid several reports in the same tone.
- Codes must be short and leave a trace of how to open them: a key said in a chat, a habit of the author.
  A code without a clue is a wall, not a puzzle. Write them with `encodeSteps`
  of `src/services/forensics/codecs.ts` and prove them with `decodes`.
- Let the player combine two sources to find something out. Do not write the conclusion in a file.
- The player can search every visible text at once. A name or number that solves the case by being typed there is
  too easy: hide it in a picture, a table to cross-check, a protected or an encoded file.
- Everyday material is short and worth reading for the people in it. See "A place where people live".

## A place where people live

At least half of the files, messages, e-mails and records of the devices are used by no puzzle. The verifier counts them.

- Everyday things show habits, humor, work and relationships: a shopping list, a running joke, a complaint about the
  bus, an invitation, a half-written poem. Each one says something about a person that the case names.
- They are also where passwords, alibis and motives become believable. A habit that matters appears two or three times
  before it matters, in things that look unrelated.
- Never fill with noise. Something that nobody would write or keep does not count, even if the verifier accepts it.
- Nothing may tell a clue from the rest: not the name of a file, the length of a text, the folder or the date.
- Before writing, make one page for each person: how they write, what they call the others, their week, their work and
  what they never say. Check every text against it.

The verifier refuses, outside the clues:

- anything on a device dated after `briefing.startsAt`, and messages out of order;
- a weekday beside a date such as 01/03/2026 that fell on another day;
- a caller whom the contacts of the phone would show in another way;
- a device whose conversations and profile have different owners;
- a profile on only some of the notebooks and phones.

It cannot tell whether two texts agree. Read all of them in the order of their dates, looking only for that.

## Passwords and locks

The password comes from the person: a habit, a date, a nickname or a pattern. The player learns it by understanding
the owner, never by finding a line that says what the password is. The verifier refuses a text with the password and
a word such as "senha" in the same line. Attempts are unlimited, and a wrong one only says that it did not work.

Each lock has a story, which never goes into the package:

```ts
lock: {
  id: "lock-0001",
  password: "...",
  passwordFact: "k-0002",
  story: {
    owner: "p-0001",
    passwordFrom: "nickname", // or "habit", "date", "pattern"
    reason: "...", // Why this person would protect this
    reveals: "k-0003", // A fact about a person, with a source inside the lock
    then: { rethinks: "k-0001" }, // Or { asks: "...?" }
  },
},
```

- Someone protects what would cost them something if it were read. If the reason is "so that the player needs a
  password", remove the lock.
- What is inside must matter to a person, and not only to the investigation.
- Opening it must leave the player with a new question, or make them look again at something they already had.

## The game never points

Nothing in the game tells an important item from any other: no sound, color, order, icon, counter or message. The case
must keep this too. A rule that reacts to one item reacts to what the player did or understood, and its message does
not say which item caused it.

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

A contract, a report or an invoice that came as a file is a PDF, made by `renderPdf` in `tools/case-builder/pdf.ts`. A
paper that somebody photographed or scanned is a picture. Do not make both of the same document without a reason.

```ts
import { renderPdf } from "file:///C:/.../misterio/tools/case-builder/pdf.ts";
const contract = await renderPdf({
  html: "<style>...</style><h1>...</h1>",
  info: { author: "...", creator: "...", producer: "...", createdAt: "2026-02-26T10:15:00-04:00" },
});
```

- `info` appears in Metadados: a contract written after the day that it carries, or by somebody else, can be a clue. Proof:
  `{ check: "metadata", field: "CreationDate", value: "2026-02-26 10:15:00 -04:00" }`.
- The player selects, copies and searches the text of a PDF, and compares two of them. The verifier reads it too, with
  `textContains`. Keep the value inside one line of the page, since a line break counts.
- A black bar made with CSS hides a word only from the eye. The word is found by selecting it or by the search. If it
  must really be gone, do not write it. Never leave there the only way to something that the case needs.

`templates.ts`, in the same folder, has pages ready to fill: `receipt`, `statement` (any printed table) and
`handwritten`. Use them with the finish that fits, and write new HTML only for what they do not cover:

```ts
await renderImage({ ...handwritten({ text: "...", font: "Ink Free" }), finish: "photo" });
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
`metadata` or `decoder`), `unlocked`, `evidenceSaved`, `contradiction`, `reportFailed`, `identified`, `flag`,
`all` and `any`. A device given by a rule has `isInitial: false`, and a question has
`startsHidden: true`. New devices and questions announce themselves. `deliverToInbox` brings an e-mail to
the investigator: a client who insists, a colleague with a result, a threat.

**Contradictions.** `{ type: "contradiction", targetIds: ["f-0002", "f-0006"] }` holds after the player saved both as
evidence and linked them on the Quadro as "Não combinam", in any order. Use it for a lie that two items reveal
together, such as a photo and a message about the same hour. The game never says that a pair is wrong, so do not make
the case depend on a pair that nothing suggests. In `case-play`, the command is `contradict 1 2`.

**A wrong report.** `{ type: "reportFailed", times: 1 }` holds after so many deliveries that were not confirmed. Use it
to move the story and point somewhere else: a colleague who doubts it, a client who remembers something. Never write
that a certain answer is wrong. The verifier refuses a case that can only be solved after failing.

**People.** The player can put everyone of `people` on the Quadro from the start, and `description` becomes
"O que faz". Write there only what the investigator would know on the first day.

An item inside a ZIP or a protected file is named by its derived ID. Get it with `resolveItem` of
`tools/case-builder/seal.ts`.

## Sheets: who is who

`sheets` in `source.ts` gives the player a sheet for each person to identify, with the same lists on all of them, such
as name and role. The game confirms three right ones together and says nothing before, so a guess is never answered.
When fewer than six are left, all of them go together.

```ts
sheets: {
  lists: [{ id: "li-0001", label: "Nome", options: [{ id: "o-0101", label: "..." }] }],
  sheets: [
    {
      id: "sh-0001",
      title: "Quem está de casaco na foto?",
      itemId: "f-0006",
      focus: { x: 0.6, y: 0.2, width: 0.2, height: 0.3 },
      answers: ["o-0101"],
      needsFacts: ["k-0004"],
    },
  ],
},
```

- Between six and fifteen sheets, with names and roles that belong to nobody among the options. At least three.
- `title` is a question that does not tell the answer. `focus` shows a part of a photo, in fractions of its size.
- `needsFacts` are the facts that tell who it is. Give each sheet its own way of finding out: a name on a badge, a
  nickname in a chat, a table that leaves only one person.
- `{ type: "identified", count: 3 }` holds after so many are confirmed, and `revealSheet` brings one that started with
  `startsHidden`. The first three are a good moment for a turn in the story.

## Interviews: who said what

`interviews` in `source.ts` lets the player ask questions and show evidence against one exact sentence.

```ts
interviews: [
  {
    id: "iv-0001",
    name: "...",
    description: "...",
    greeting: "...",
    topics: [
      { id: "tp-0001", question: "...", statements: [{ id: "st-0001", text: "..." }] },
      {
        id: "tp-0002",
        question: "...",
        needs: { type: "opened", targetId: "st-0002" },
        statements: [{ id: "st-0003", text: "..." }],
      },
    ],
    confrontations: [
      {
        id: "cf-0001",
        statementId: "st-0001",
        accepts: ["m-0002"],
        statements: [{ id: "st-0002", text: "..." }],
      },
    ],
    deflections: ["...", "..."],
    goodbye: "...",
  },
],
```

- One claim in each statement. The player contests a sentence, so two claims in one make the right proof look wrong.
- List in `accepts` everything that a fair reader would call a contradiction, the copies on other devices included.
- A heard statement counts as `opened`, may be saved as evidence, and may be the `item` of a fact or part of a
  `contradiction`. `needs` takes any condition, so what the player finds on a device may open a new question.
- After three proofs without relation the person leaves with `goodbye`. The player may always call back, so nothing is
  lost. `deflections` must not say what would be the right proof, nor deny a true one.
- `{ type: "revealInterview", interviewId: "iv-0002" }` brings someone that started with `startsHidden`.
- Two or three people, with two confrontations each, are enough for a case of one hour.

## Requests: what only an authority may give

`requests` in `source.ts` makes the player justify something before getting it, such as a warrant or a phone record.

```ts
requests: [
  {
    id: "rq-0001",
    title: "...",
    recipient: "...",
    description: "What it asks for, and what the proof must show.",
    accepts: ["m-0002", "st-0003"],
    minimum: 1,
    granted: "...",
    denied: "...",
  },
],
rules: [
  {
    id: "r-0006",
    when: { type: "requestGranted", requestId: "rq-0001" },
    then: [{ type: "addDevice", deviceId: "dev-0002" }],
  },
],
```

- What it brings comes from a rule: a device, a message, a person to hear, another request.
- `description` must say what has to be shown, so that a denial is never a surprise. `denied` says what is missing,
  without naming the proof.
- The player attaches up to five pieces and may send again with others. The report counts the denials.
- Use it for the turning points, one or two in a case. Asking permission for everything is only bureaucracy.
- `{ type: "revealRequest", requestId: "rq-0002" }` offers one that started with `startsHidden`.

## Pages: the internet of the case

`pages` in `source.ts` gives the player a browser with a search. Everything is in the package, and nothing goes to the
real internet. Use only addresses that end in `.example`.

```ts
pages: [
  {
    id: "pg-0001",
    address: "jornal.example/ponte",
    title: "...",
    body: "Markdown, with [links](jornal.example/outra).",
    keywords: ["..."],
    isIndexed: true,
  },
],
```

- The search wants every word of three letters or more, takes the start of a word, and shows five results. `keywords`
  finds a page by words that are not written in it.
- What makes a search good is the word: a name on a badge, a nickname, a place in a photo. Write the fact that gives
  the word in `needsFacts` of the source.
- With `isIndexed: false` only the address opens the page. The address must be written in something that the player
  reads, and the verifier looks for it.
- Between ten and forty pages. At least half say nothing about the case, but answer what a curious player would search.
- `image` takes a small PNG, JPEG or WebP as a data address, up to about 500 KB. Give `alt` what a person would see.
- An open page counts as `opened` and may be evidence, the `item` of a fact and part of a `contradiction`.

## Map

`map` in `source.ts` draws the region of the case. There is no real map and no internet.

```ts
map: {
  title: "Centro",
  north: -3.09, west: -60.035,
  width: 3000, height: 2000,
  areas: [{ kind: "water", points: [[0, 1650], [3000, 1640], [3000, 2000], [0, 2000]], label: "Rio" }],
  roads: [{ name: "Avenida Um", points: [[0, 350], [3000, 350]], width: 26 }],
  places: [{ id: "mp-0001", name: "Biblioteca", x: 640, y: 610 }],
},
```

- `x` and `y` are meters from the northwest corner, to the east and to the south. A kilometer is about 0.009 degrees of
  latitude. Kinds of area: `water`, `park`, `block`, `building`.
- Photos with GPS inside the map open in it from the Metadata tool. Coordinates in a text can be pasted in the search.
- What makes the map useful is time: two places, two moments, and a distance that does not fit between them. On foot is
  5 km/h, by bicycle 15 and by car 30. Leave a margin of at least twice, since the player may measure another way.
- Never put on the map a place that would tell the answer by being there. Everything is visible from the start.

## Sounds

A `.wav` or `.mp3` opens in the viewer, with its wave, its spectrogram, slower and faster speeds, and backwards. The
helpers of `tools/case-builder/sound.ts` make sounds without a recorder:

- `tones("5551", 8000)` is the keys of a phone. In the spectrogram, each key is a pair of lines.
- `paintSound(["#.#", ".#."], { rate, seconds, lowest, highest })` draws in the spectrogram. Use letters of five rows.
- `mix(...)` joins sounds, and `toWav(samples, rate)` makes the content of the file.

Every sound needs an entry in `transcripts`: `{ item: "f-0010", text: "..." }`. The verifier refuses one without it.
Write what is heard, voices and noises, without saying what it means. If something is only in the spectrogram, say that
there is a noise there. No clue may depend on hearing alone.

## Two versions of a file

The Comparador marks the words that changed between two texts, and what changed between two pictures of the same size.
Good uses: a contract signed and the one that was sent, two lists from different days, the same photo before and after an
edit. A rule can wait for it with `{ type: "analyzed", targetId: "f-0001", tool: "compare" }`.

## Headers of e-mails

A message may have `headers`, with every line of its technical header. When one message has them, the builder gives
honest ones to all the others, so the button does not tell which one matters. What a false sender gets wrong:
`Return-Path` and `Reply-To` at another address, `Received` from another server, and a `Message-ID` of another domain.

## Security cameras

A file with the extension `.cam` opens in the viewer as a recording. It is a ZIP with the frames and an index, so it can
also be extracted, and each frame examined alone. Make its content with `recording` from `tools/case-builder/recording.ts`:

```ts
{
  id: "f-0009",
  name: "portao.cam",
  content: recording("Portão da rua", [
    { at: "2026-03-01 22:14:03", image: bytesOfTheFirstFrame },
    { at: "2026-03-01 22:14:08", image: bytesOfTheSecondFrame },
  ]),
}
```

- `at` is what the clock of the camera showed. Real cameras are often wrong. If this one is, let something that also
  appears elsewhere with the right time, such as a delivery, give the difference. The player can type it in the viewer.
- Cameras that record only movement leave gaps. The viewer says how long after the last frame each one is.
- Six to forty frames, up to 1280 pixels wide. Check the size of the package.
- A clue in a frame has `check: "visual"`. The times are text of the index, in the extracted `gravacao.json`.

## Deleted files

`deleted` in `source.ts` holds what the devices no longer list. The player finds it in the Recuperador, and the
recovered file goes to the case folder as an item of its device.

```ts
deleted: [
  {
    id: "f-0200",
    deviceId: "dev-0001",
    name: "...",
    path: "Documentos",
    deletedAt: "2026-03-01T16:00:00Z",
    pieces: ["The start of the text, which stops in the mid", "dle of a word. ", { lost: 40 }, " The end."],
    order: [2, 0, 1],
  },
],
```

- `{ lost: 40 }` is what was written over. Those bytes are not in the package. Never write the lost words anywhere.
- `order` makes the player put the pieces in order. It says how they are found, counting only what was not lost. Cut in
  the middle of a word or a sentence, so that the order can be deduced. Three to five pieces, and only for text.
- Without `order` the file comes out at once. It may be a photo, a ZIP or a protected file.
- When it was deleted is a clue too. So is what is still there with a similar name.
- A recovered file is a normal item: it may be opened, analyzed, saved, and be the `item` of a fact.

## Tables: the police archive and what devices registered

`tables` in `source.ts` holds rows. Without `deviceId` a table is in the police archive, where the player must search.
With `deviceId` it is something that the device registered by itself, and shows whole in Vestígios.

```ts
tables: [
  {
    id: "tb-0001",
    title: "Veículos",
    description: "...",
    columns: [{ label: "Placa", type: "text" }, { label: "Cor", type: "text" }],
    rows: [{ id: "rw-0001", cells: ["...", "..."] }],
  },
  {
    id: "tb-0002",
    deviceId: "dev-0001",
    title: "Páginas visitadas",
    description: "Histórico do navegador.",
    columns: [{ label: "Quando", type: "time" }, { label: "Endereço", type: "address" }],
    rows: [{ id: "rw-0101", cells: ["2026-03-01T14:10:00Z", "jornal.example/ponte"] }],
  },
],
```

- The archive shows up to ten rows. With more, it says only how many there are, so the player must cross two or three
  things: part of a plate and a colour, a neighbourhood and a year. Give it at least thirty rows, or one field is enough.
- A `time` is written in UTC. The archive shows it in the zone of the case and a device in its own. To make a log that
  speaks UTC, use a `text` column and say it in the label, as real ones do.
- An `address` opens in the browser when the case has `pages`. A history is a good way to give an address that is not
  indexed. How the person got there, typed or clicked, says whether they already knew it.
- What a computer keeps about a USB drive: name, serial number, first connection, last connection, last removal. The same
  number on the label of a drive that arrives later proves which one it was.
- Rows of a device count as `opened` as soon as its table is open. To react to one row, wait for `evidenceSaved`.
- `{ type: "revealTable", tableId: "tb-0003" }` gives a table of the archive that has `startsHidden`. It is what an
  official request usually brings.

## Devices that look used

`profile` of a device is optional. Write it for every device of the case or for none: one that has more than the
others stands out.

```ts
profile: {
  owner: "...",
  model: "...", // Invented brand
  system: "...", // Invented system
  wallpaper: "f-0006", // A picture that is on this device, or colors: ["#35506b", "#c98a6b"]
  capacityGb: 64,
  storage: [{ label: "Fotos", gb: 21 }], // Up to six, without the applications
  apps: [{ name: "...", about: "...", gb: 0.3, lastUsedAt: "2026-02-28T13:00:00Z" }],
},
```

- Brands, systems and applications are always invented.
- The applications, the wallpaper and what fills the storage tell who the owner is. Choose them from the person.
- `lastUsedAt` is in UTC and must agree with the rest of the case.
- The profile cannot be saved as evidence. Nothing that the case needs may be only there.

Phones open as a phone. The gallery shows its visible pictures, and the notes its `.txt` and `.md` files. Calls and
contacts come from `tools/case-builder/phone.ts` and go in `tables`:

```ts
callLog({ id: "tb-0004", deviceId: "dev-0003" }, [
  { id: "rw-0301", at: "2026-02-28T12:40:00Z", who: "...", type: "Feita", lasted: "2 min 10 s" },
]),
contactList({ id: "tb-0005", deviceId: "dev-0003" }, [{ id: "rw-0401", name: "...", phone: "..." }]),
```

A call from somebody who is in the contacts shows the name, and from anybody else only the number.

## The resolution

`resolution` in `source.ts` is the text that the player reads after proving everything or giving up. The verifier
demands it.

- Tell what really happened, in order, as a story: who, why, and what each one hid.
- Explain the lies and the false trail that the player probably believed.
- Say where the decisive clues were, so that who gave up understands how the case could be solved.
- Do not tell the player that they were right or wrong. The report already does.

`revelations` comes after it: the parts of the truth in the order they happened, each with the items that show it. The
game adds the device and says which ones the player had saved, so three to eight short ones are enough.

```ts
revelations: [
  { text: "...", items: ["f-0002", { extractedFrom: "f-0007", path: "nota.txt" }] },
],
```

A failed delivery does not say what is wrong, and the player may try again without limit. A question with few
options can then be solved by elimination, so ask for evidence, a date, a code or several options.

## Questions checked together

`groups: [{ id: "gr-0001", questionIds: ["q-0001", "q-0002"] }]` lets the player check two or three questions before the
report. The game says only whether all of them hold, with evidence. After a failure, an answer must change and new
evidence must be attached. A group that holds no longer changes.

- Join questions about the same discovery, so that a wrong one makes the player doubt the other.
- One check in the middle of the case is enough for a short one. Leave the last conclusion out of every group.
- A group with a hidden question appears only when the question does.

## Decisions and endings

Decisions are not graded. They say what kind of expert the player is, and the ending answers to them.

```ts
decisions: [
  // Two sources tell different things, and both can be defended.
  { id: "dc-0001", kind: "version", text: "...", options: [{ id: "o-0301", label: "..." }, { id: "o-0302", label: "..." }] },
  // Something private that the case does not need. The options are written by the builder.
  { id: "dc-0002", kind: "private", text: "...", appearsWhen: { type: "opened", targetId: "f-0002" } },
],
```

- Do not say in `text` which one is better. Both choices must cost something to someone.
- With `appearsWhen`, a decision about something appears only after the player knows it.

An ending has `needs`, and its body has `passages`, which are paragraphs added in order, each with its own `needs`:

- `choices: [{ decisionId: "dc-0002", optionId: OMIT }]`: what the player decided. `INCLUDE` and `OMIT` come from
  `tools/case-builder/source.ts`.
- `path`: any condition of the rules, for what the player did on the way.
- `evidence: 6`: how many accepted pieces of evidence support right answers, in the whole report.

The first ending that opens is the one, so put the ones with `needs` first, and one without for the same answers after
them. Prefer passages: a few combine into many endings. Show consequences for people, not a score.

## The same conversation on two devices

`sharedId` links the conversations that two or more devices hold, one on each. The player can then compare them. Use it only when the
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

- Clues that are really in the bytes, facts, questions and devices that can be reached, and locks that open.
- Endings that open in every combination, and no password or answer in the manifest.
- A resolution.
- At least half of the things on the devices without a use in any puzzle, and none of them contradicting the others.
- Locks with a story, and passwords that no text gives away.
- Decisions that change something, and conditions of endings that can happen.
- Three hints for each required fact.
- At least three different ways of finding things out.
- No more than half of the facts found by plain reading.
- At least one reaction for every five minutes of the estimated time.

These numbers are a first guess, to be corrected by what the player says. They do not measure emotion.

## Blind playthrough

Ask the agent for more than a solution. After each discovery it writes, before going on, what it wants
to know now and what it believes. Rewrite any stretch where the answer is "nothing", where it only
reads, or where the culprit is obvious before the middle.
