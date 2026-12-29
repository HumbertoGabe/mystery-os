import { describe, expect, it } from "vitest";
import { writePdf } from "../../fixtures/smoke-case/pdf.ts";
import source from "../../fixtures/smoke-case/source.ts";
import { readPackage } from "../../src/case-engine/package.ts";
import { buildCase } from "../case-builder/build.ts";
import { encodeSteps, type CodecStep } from "../../src/services/forensics/codecs.ts";
import type { CaseSource, Proof, SourceContent, SourceNode } from "../case-builder/source.ts";
import { formatSummary, verifyCase } from "./verify.ts";

const options = { kdfIterations: 1 };

/** `built` is what goes into the package, when it differs from what the author declares. */
async function verify(declared: CaseSource, built = declared) {
  return verifyCase(declared, await buildCase(built, options));
}

function change(edit: (copy: CaseSource) => void): CaseSource {
  const copy = structuredClone(source);
  edit(copy);
  return copy;
}

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("fixture changed");
  return value;
}

function fileOf(copy: CaseSource, id: string): Extract<SourceNode, { content: SourceContent }> {
  const search = (nodes: SourceNode[]): SourceNode | undefined => {
    for (const node of nodes) {
      const found = node.id === id ? node : "children" in node ? search(node.children) : undefined;
      if (found) return found;
    }
    return undefined;
  };
  const roots = copy.devices.flatMap(({ volumes }) => volumes.flatMap(({ children }) => children));
  const node = required(search(roots));
  if (!("content" in node)) throw new Error("not a file");
  return node;
}

/** Replaces the first fact with one that needs a tool. */
function withProof(proof: Proof, item: string, content?: Uint8Array | string): CaseSource {
  return change((copy) => {
    if (content !== undefined) fileOf(copy, item).content = content;
    required(copy.facts[0]).sources = [{ item, needsFacts: [], proof }];
  });
}

const encoded: CodecStep[] = [{ codec: "base64" }, { codec: "vigenere", key: "LIMA" }];
const secret = new TextDecoder().decode(encodeSteps(new TextEncoder().encode("Doca 7"), encoded));
const pdf = writePdf([[{ text: "Joao, Jo\\343o Prado", y: 200, isCovered: true }]], { Author: "Pessoa Um" });
const binary = new Uint8Array([0, 1, 2, ...new TextEncoder().encode("dono: João"), 0]);

describe("proofs of the forensic tools", () => {
  it.each<[string, CaseSource]>([
    ["a disguised file", withProof({ check: "signature", format: "zip" }, "f-0007")],
    [
      "a file decoded whole",
      withProof({ check: "decodes", steps: encoded, contains: "Doca 7" }, "f-0002", secret),
    ],
    [
      "an excerpt of a file",
      withProof(
        { check: "decodes", steps: encoded, contains: "Doca", input: secret },
        "f-0002",
        `Veja isto: ${secret}`,
      ),
    ],
    ["the text of a PDF", withProof({ check: "textContains", value: "João Prado" }, "f-0002", pdf)],
    [
      "the author of a PDF",
      withProof({ check: "metadata", field: "Author", value: "Pessoa Um" }, "f-0002", pdf),
    ],
    ["text inside bytes", withProof({ check: "textContains", value: "João" }, "f-0002", binary)],
  ])("accepts %s", async (_, declared) => {
    const { failures } = await verify(declared);
    expect(failures.filter((failure) => failure.startsWith("k-0001"))).toEqual([]);
  });

  it.each<[string, CaseSource]>([
    ["another signature", withProof({ check: "signature", format: "pdf" }, "f-0007")],
    [
      "a wrong key",
      withProof(
        { check: "decodes", steps: [{ codec: "caesar", key: "1" }], contains: "Doca" },
        "f-0002",
        secret,
      ),
    ],
    [
      "an excerpt that is not in the file",
      withProof({ check: "decodes", steps: encoded, contains: "Doca", input: secret }, "f-0002"),
    ],
    ["what a PDF does not say", withProof({ check: "textContains", value: "Maria" }, "f-0002", pdf)],
    ["nothing to decode", withProof({ check: "decodes", steps: [], contains: "teste" }, "f-0002")],
  ])("refuses %s", async (_, declared) => {
    expect((await verify(declared)).failures).toContain(
      "k-0001 source 1 does not show in the file",
    );
  });

  it("refuses a rule that waits for the analysis of a message", async () => {
    const declared = change((copy) => {
      required(copy.rules[0]).when = { type: "analyzed", targetId: "m-0001", tool: "decoder" };
    });
    expect((await verify(declared)).failures).toContain("r-0001 can never fire");
  });
});

describe("what depends on a wrong report", () => {
  it("counts as something that can happen", async () => {
    const declared = change((copy) => {
      copy.rules.push({
        id: "r-0090",
        when: { type: "reportFailed", times: 1 },
        then: [{ type: "notify", title: "Aviso", body: "" }],
      });
    });
    expect((await verify(declared)).failures).toEqual([]);
  });

  it("is refused when the case can only be solved by failing first", async () => {
    const declared = change((copy) => {
      required(copy.rules[0]).when = { type: "reportFailed", times: 1 };
    });
    expect((await verify(declared)).failures).toContain("k-0005 cannot be reached");
  });

  it("refuses a revelation that points to what the player cannot get", async () => {
    const declared = change((copy) => {
      copy.revelations = [{ text: "Algo.", items: [{ extractedFrom: "f-0002", path: "x.txt" }] }];
    });
    expect((await verify(declared)).failures).toContain(
      "revelation 1 points to something that cannot be found",
    );
  });
});

describe("interviews", () => {
  it("refuses statements that no proof brings out", async () => {
    const declared = change((copy) => {
      required(copy.interviews?.[0]?.confrontations[0]).accepts = ["m-0003"];
    });
    const { failures } = await verify(declared);
    expect(failures).toContain("st-0003 is never heard");
    expect(failures).toContain("st-0004 is never heard");
  });

  it("refuses a proof that comes out of nothing", async () => {
    const declared = change((copy) => {
      required(copy.interviews?.[0]?.confrontations[0]).accepts.push({
        extractedFrom: "f-0002",
        path: "nada.txt",
      });
    });
    expect((await verify(declared)).failures).toContain(
      "cf-0001 accepts evidence that does not exist",
    );
  });
});

describe("requests", () => {
  it("refuses one that is impossible or useless", async () => {
    const declared = change((copy) => {
      const request = required(copy.requests?.[0]);
      request.minimum = 3;
      copy.rules = copy.rules.filter(({ id }) => id !== "r-0006");
    });
    const { failures } = await verify(declared);
    expect(failures).toContain("rq-0001 can never be granted");
    expect(failures).toContain("rq-0001 brings nothing when granted");
  });
});

describe("pages", () => {
  it("refuses one that nobody can open", async () => {
    const declared = change((copy) => {
      required(copy.pages?.[0]).title = "O de um";
      required(copy.pages?.[2]).address = "paginas.example/perdida";
    });
    const { failures } = await verify(declared);
    expect(failures).toContain("pg-0001 is not found by its own title");
    expect(failures).toContain("pg-0003 has an address that is not written anywhere");
  });
});

describe("deleted files", () => {
  it("reads what the player puts together, and nothing that was lost", async () => {
    const withProof = (item: string, value: string) =>
      verify(
        change((copy) => {
          const fact = required(copy.facts[0]);
          fact.sources = [{ item, needsFacts: [], proof: { check: "textContains", value } }];
        }),
      );
    const works = await withProof("f-0400", "no meio de uma palavra");
    expect(works.failures.filter((line) => line.includes("f-0400"))).toEqual([]);
    const fails = await withProof("f-0401", "perdido");
    expect(fails.failures.join("\n")).toContain("k-0001 source 1 does not show");
  });
});

it("refuses a sound without a transcript", async () => {
  const silent = change((copy) => {
    delete copy.transcripts;
  });
  expect((await verify(silent)).failures).toContain("f-0010 is a sound without a transcript");
});

describe("tables", () => {
  it("refuses a row that can never be told apart, and a table that never comes", async () => {
    const declared = change((copy) => {
      const table = required(copy.tables?.[0]);
      for (const row of table.rows) row.cells = ["TST-1", "Azul", "Um"];
      required(copy.facts[0]).sources.push({
        item: "rw-0001",
        needsFacts: [],
        proof: { check: "textContains", value: "TST-1" },
      });
    });
    expect((await verify(declared)).failures).toContain(
      "rw-0001 is too much like other rows to be found",
    );
    const hidden = change((copy) => {
      required(copy.tables?.[0]).startsHidden = true;
    });
    expect((await verify(hidden)).failures).toContain("tb-0001 is never available");
  });
});

describe("sheets", () => {
  it("refuses one that needs a fact that nobody finds", async () => {
    const declared = change((copy) => {
      required(copy.sheets?.sheets[0]).needsFacts = ["k-0099"];
    });
    const { failures } = await verify(declared);
    expect(failures).toContain("not every sheet can be confirmed");
    expect(failures).toContain("sh-0001 refers to missing k-0099");
    expect(failures).toContain("r-0005 can never fire");
  });

  it("refuses to build an answer that is not in the lists", async () => {
    const declared = change((copy) => {
      required(copy.sheets?.sheets[0]).answers = ["o-0101"];
    });
    await expect(verify(declared)).rejects.toThrow("sh-0001 has an unusable answer");
  });
});

describe("verifyCase", () => {
  it("passes the fixture and summarizes it without content", async () => {
    const result = await verify(source);
    expect(result.failures).toEqual([]);
    expect(formatSummary(result)).toBe(
      [
        "Case smoke-case: PASS",
        "Clues checked against bytes: 7/7 (visual: 1)",
        "Required facts reachable: 5/5",
        "Locks verified: 1/1",
        "Questions verified: 4/4",
        "Endings verified: 3/3",
        "Hints verified: 5/5",
        "Reactions verified: 6/6",
        "Sheets verified: 3/3",
        "Statements verified: 4/4",
        "Pages verified: 3/3",
        "Everyday things: 22/29",
        "Ways of finding things out: 7",
        "Blind playthrough: pending",
        "Warnings: 3",
      ].join("\n"),
    );
  });

  it.each<[string, (copy: CaseSource) => void, string]>([
    [
      "a fact that depends on itself",
      (copy) => {
        const fact = required(copy.facts[1]);
        fact.sources = [{ ...required(fact.sources[0]), needsFacts: ["k-0003"] }];
      },
      "k-0002 cannot be reached",
    ],
    [
      "a fact on a device the player never receives",
      (copy) => {
        copy.rules = [];
        const fact = required(copy.facts[0]);
        fact.sources = [{ item: "f-0100", needsFacts: [], proof: { check: "visual", note: "" } }];
      },
      "k-0001 cannot be reached",
    ],
    [
      "a source that does not exist",
      (copy) => {
        required(required(copy.facts[0]).sources[0]).item = "f-0999";
      },
      "k-0001 has a source that does not exist",
    ],
    [
      "a question without facts",
      (copy) => {
        copy.facts = copy.facts.filter(({ id }) => id !== "k-0004");
      },
      "q-0003 has no required fact",
    ],
    [
      "accepted evidence that does not exist",
      (copy) => {
        required(copy.questions[1]).acceptedEvidence = [{ decryptedFrom: "f-0002" }];
      },
      "q-0002 accepts evidence that does not exist",
    ],
    [
      "a question that needs more evidence than it accepts",
      (copy) => {
        required(copy.questions[0]).minimumEvidence = 2;
      },
      "q-0001 cannot be proven",
    ],
    [
      "a hidden question that nothing reveals",
      (copy) => {
        required(copy.questions[2]).startsHidden = true;
      },
      "q-0003 can never be revealed",
    ],
    [
      "an ending hidden behind another",
      (copy) => {
        copy.endings.push({ ...required(copy.endings[2]), id: "e-0004" });
        required(copy.endings[3]).body = { title: "Outro", whenNotProven: "Outro" };
      },
      "e-0004 does not open",
    ],
    [
      "an ending for a way that nobody can go",
      (copy) => {
        required(copy.endings[0]).needs = { path: { type: "flag", name: "s-0999", value: true } };
      },
      "e-0003 waits for something that never happens",
    ],
    [
      "a passage for evidence that does not exist",
      (copy) => {
        required(copy.endings[1]).body.passages = [{ needs: { evidence: 99 }, text: "Nunca." }];
      },
      "e-0001 needs more evidence than there is",
    ],
    [
      "a passage for an option that does not exist",
      (copy) => {
        required(copy.endings[1]).body.passages = [
          { needs: { choices: [{ decisionId: "dc-0001", optionId: "o-0999" }] }, text: "Nunca." },
        ];
      },
      "e-0001 refers to missing dc-0001 o-0999",
    ],
    [
      "a decision without consequence",
      (copy) => {
        copy.decisions?.push({ id: "dc-0003", kind: "private", text: "Sem efeito." });
      },
      "dc-0003 changes nothing",
    ],
    [
      "a decision that never comes",
      (copy) => {
        required(copy.decisions?.[0]).appearsWhen = { type: "flag", name: "s-0999", value: true };
      },
      "dc-0001 never appears",
    ],
    [
      "a proven version for a wrong answer",
      (copy) => {
        required(copy.endings[2]).body.whenProven = "Nunca aparece.";
      },
      "e-0002 never shows its proven version",
    ],
    [
      "a case where nothing happens",
      (copy) => {
        copy.rules = [];
      },
      "too little happens: 0 reactions, needs 1",
    ],
    [
      "a long case with a single reaction",
      (copy) => {
        copy.manifest.estimatedMinutes = 20;
        copy.rules = copy.rules.slice(0, 1);
      },
      "too little happens: 1 reactions, needs 4",
    ],
    [
      "a rule that waits for a missing lock",
      (copy) => {
        required(copy.rules[0]).when = { type: "unlocked", lockId: "lock-0009" };
      },
      "r-0001 waits for something that does not exist",
    ],
    [
      "a contradiction with a message that cannot be evidence",
      (copy) => {
        required(copy.rules[2]).when = {
          type: "contradiction",
          targetIds: ["f-0002", "m-0003"],
        };
      },
      "r-0003 can never fire",
    ],
    [
      "a rule that depends on what only it gives",
      (copy) => {
        required(copy.rules[0]).when = { type: "opened", targetId: "f-0101" };
      },
      "r-0001 can never fire",
    ],
    [
      "a message to the investigator that no rule delivers",
      (copy) => {
        required(copy.rules[0]).then.pop();
      },
      "m-0003 is never delivered",
    ],
    [
      "a message whose file never arrives",
      (copy) => {
        copy.rules = [
          {
            id: "r-0001",
            when: { type: "opened", targetId: "m-0102" },
            then: [{ type: "deliverToInbox", messageId: "m-0003" }],
          },
        ];
      },
      "m-0003 has an attachment on a device that never arrives",
    ],
    [
      "a message with a file of another device",
      (copy) => {
        required(copy.mail[1]).attachmentIds = ["f-0101"];
      },
      "m-0002 has an attachment on another device",
    ],
    [
      "a folder as attachment",
      (copy) => {
        required(copy.mail[1]).attachmentIds = ["f-0001"];
      },
      "m-0002 has an attachment that is not a file",
    ],
    [
      "a sender who is not in the conversation",
      (copy) => {
        required(copy.conversations[0]).participants = ["Pessoa Dois"];
      },
      "m-0101 has a sender outside the conversation",
    ],
    [
      "a message to the investigator as evidence",
      (copy) => {
        required(copy.questions[0]).acceptedEvidence = ["m-0003"];
      },
      "q-0001 accepts a message to the investigator, which is not evidence",
    ],
    [
      "a case where everything happens at the start",
      (copy) => {
        for (const rule of copy.rules) rule.when = { type: "flag", name: "x", value: false };
      },
      "too little happens: 0 reactions, needs 1",
    ],
    [
      "a case that is only reading",
      (copy) => {
        for (const { sources } of copy.facts) {
          sources.splice(0, sources.length, {
            item: "f-0002",
            needsFacts: [],
            proof: { check: "textContains", value: "teste" },
          });
        }
      },
      "too little variety: 1 ways, needs 3",
    ],
    [
      "a case that is mostly reading",
      (copy) => {
        for (const { sources } of copy.facts.slice(0, 3)) {
          sources.push({
            item: "f-0002",
            needsFacts: [],
            proof: { check: "textContains", value: "teste" },
          });
        }
      },
      "more than half of the facts are found by plain reading",
    ],
    [
      "a case that does not tell what happened",
      (copy) => {
        delete copy.resolution;
      },
      "the case has no resolution",
    ],
    [
      "a shared ID that says something",
      (copy) => {
        for (const conversation of copy.conversations) conversation.sharedId = "mentira";
      },
      "mentira is not a neutral id",
    ],
    [
      "a fact without hints",
      (copy) => {
        copy.hints.pop();
      },
      "k-0005 has no hints",
    ],
    [
      "an empty hint",
      (copy) => {
        required(copy.hints[0]).texts[1] = " ";
      },
      "k-0001 has an empty hint",
    ],
    [
      "a hint that waits for something that never happens",
      (copy) => {
        required(copy.hints[0]).reachedWhen = { type: "flag", name: "x", value: true };
      },
      "k-0001 has a hint that never counts as reached",
    ],
    [
      "a hint that is never given",
      (copy) => {
        required(copy.hints[0]).reachedWhen = { type: "flag", name: "x", value: false };
      },
      "k-0001 has a hint that counts as reached from the start",
    ],
    [
      "hints that wait for each other",
      (copy) => {
        required(copy.hints[1]).needsFacts = ["k-0003"];
      },
      "k-0002 has hints that q-0002 never gets to",
    ],
    [
      "a password in the summary",
      (copy) => {
        copy.manifest.summary = "Comece pela aguia 7.";
      },
      "manifest contains a password or an answer",
    ],
    [
      "an ID that says something",
      (copy) => {
        required(copy.people[0]).id = "culpado-0001";
      },
      "culpado-0001 is not a neutral id",
    ],
  ])("fails %s", async (_name, edit, failure) => {
    const { failures } = await verify(change(edit));
    expect(failures).toContain(failure);
  });

  it("finds clues in e-mails and conversations", async () => {
    const { failures, variety } = await verify(
      change(({ facts }) => {
        required(facts[0]).sources = [
          { item: "m-0002", needsFacts: [], proof: { check: "textContains", value: "7788" } },
          { item: "m-0102", needsFacts: [], proof: { check: "textContains", value: "portão azul" } },
        ];
      }),
    );
    expect(failures).toEqual([]);
    expect(variety).toBe(8);
  });

  it("fails a clue that was declared but never written into the file", async () => {
    const built = change((copy) => {
      fileOf(copy, "f-0002").content = "Arquivo vazio de pistas.\n";
    });
    const { failures, clues } = await verify(source, built);
    expect(failures).toContain("k-0001 source 1 does not show in the file");
    expect(clues).toMatchObject({ passed: 6, total: 7 });
  });

  it("fails metadata and hashes that do not match", async () => {
    const sameHash = "8b6f0a1f3d1d0f9d5c1c4e6cfa6d5a5b9b0c7f3d2e1a4b5c6d7e8f9a0b1c2d3e";
    const copy = change(({ facts }) => {
      const fact = required(facts[3]);
      fact.sources = [
        {
          item: "f-0006",
          needsFacts: [],
          proof: { check: "metadata", field: "DateTimeOriginal", value: "2020:01:01 00:00:00" },
        },
        { item: "f-0006", needsFacts: [], proof: { check: "hashDiffers", reference: sameHash } },
        { item: "f-0006", needsFacts: [], proof: { check: "hashDiffers", reference: "abc" } },
      ];
    });
    const { failures } = await verify(copy);
    expect(failures).toContain("k-0004 source 1 does not show in the file");
    expect(failures).not.toContain("k-0004 source 2 does not show in the file");
    expect(failures).toContain("k-0004 source 3 does not show in the file");
  });

  it("fails a lock whose password is another one or is never written", async () => {
    const wrong = change((copy) => {
      const { content } = fileOf(copy, "f-0007");
      const inner = (content as { zip: Record<string, SourceContent> }).zip["interno/segredo.cofre"];
      (inner as { lock: { password: string } }).lock.password = "outra";
    });
    expect((await verify(source, wrong)).failures).toContain(
      "lock-0001 does not open with its password",
    );

    const exact = change((copy) => {
      const { content } = fileOf(copy, "f-0007");
      const { zip } = content as { zip: Record<string, SourceContent> };
      (zip["interno/segredo.cofre"] as { lock: { normalization?: string } }).lock.normalization =
        "exact";
      zip["leia.txt"] = "A senha é águia 7.";
    });
    expect((await verify(exact)).failures).toContain(
      "lock-0001 needs an exact password that is not written anywhere",
    );
  });

  it("never mentions content in failures or warnings", async () => {
    const { failures, warnings } = await verify(
      change((copy) => {
        copy.manifest.summary = "AB-1234";
        copy.facts = [];
      }),
    );
    const text = [...failures, ...warnings].join("\n");
    expect(text).not.toMatch(/1234|guia 7|Final|Opção/i);
    expect(failures.length).toBeGreaterThan(1);
  });
});


/** The protected file is inside the archive. */
function lockOf(copy: CaseSource) {
  const archive = fileOf(copy, "f-0007").content;
  if (typeof archive !== "object" || !("zip" in archive)) throw new Error("fixture changed");
  const locked = required(archive.zip["interno/segredo.cofre"]);
  if (typeof locked !== "object" || !("lock" in locked)) throw new Error("fixture changed");
  return { archive, lock: locked.lock };
}

describe("locks that belong to somebody", () => {
  it.each<[string, (copy: CaseSource) => void]>([
    ["has no story", (copy) => delete lockOf(copy).lock.story],
    ["belongs to nobody of the case", (copy) => (required(lockOf(copy).lock.story).owner = "p-0099")],
    ["has no reason to exist", (copy) => (required(lockOf(copy).lock.story).reason = " ")],
    [
      "reveals a fact that is not inside it",
      (copy) => (required(lockOf(copy).lock.story).reveals = "k-0001"),
    ],
    ["raises no question", (copy) => (required(lockOf(copy).lock.story).then = { asks: "Nada." })],
    [
      "changes no fact from outside it",
      (copy) => (required(lockOf(copy).lock.story).then = { rethinks: "k-0003" }),
    ],
    [
      "has its password written as a password",
      (copy) => (lockOf(copy).archive.zip["leia.txt"] = "Senha: Águia 7\n"),
    ],
  ])("refuses one that %s", async (problem, edit) => {
    expect((await verify(change(edit))).failures).toEqual([`lock-0001 ${problem}`]);
  });

  it("accepts one that changes what a known fact means", async () => {
    const declared = change((copy) => {
      required(lockOf(copy).lock.story).then = { rethinks: "k-0001" };
    });
    expect((await verify(declared)).failures).toEqual([]);
  });

  it("keeps the story out of the package", async () => {
    const packed = await buildCase(source, options);
    const read = await readPackage(packed);
    expect(JSON.stringify(read)).not.toContain("Motivo de teste");
  });
});
