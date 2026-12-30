import { useState } from "react";
import { cases, investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { openEntry } from "../../desktop/entries.tsx";
import { playEffect } from "../../desktop/sound/effects.ts";
import { useLive } from "../../desktop/use-live.ts";
import { readLock } from "../../services/crypto/locks.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { Button, IconButton, inputStyle, Message } from "../../shared/components/controls.tsx";
import { CloseIcon, LockIcon, OpenLockIcon } from "../../shared/components/icons.tsx";
import { SafeObject } from "../../shared/components/objects.tsx";
import { investigationErrorMessages } from "../../shared/errors.ts";
import { reportInvestigationError } from "../investigation-actions.ts";
import { Examination } from "../Examination.tsx";

function UnlockForm(props: {
  file: VirtualFile;
  password: string;
  onPassword: (text: string) => void;
}) {
  const { file, password, onPassword } = props;
  const [state, setState] = useState<"idle" | "busy" | "wrong">("idle");
  const [opened, setOpened] = useState<VirtualFile | null>(null);

  const unlock = async () => {
    setState("busy");
    setOpened(null);
    const result = await investigation.unlock(file.id, password);
    if (result.ok) {
      playEffect("unlock");
      setOpened(result.value);
    }
    const isWrong = !result.ok && result.error.code === "WRONG_PASSWORD";
    if (isWrong) playEffect("locked");
    else if (!result.ok) reportInvestigationError(result.error);
    setState(isWrong ? "wrong" : "idle");
  };

  return (
    <form
      className="mx-auto flex max-w-md flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (state !== "busy") void unlock();
      }}
    >
      <span className="relative self-center">
        <SafeObject className="size-28" />
        <span
          className={`absolute -right-3 bottom-0 grid size-11 place-content-center rounded-full ${opened ? "bg-[#b5ddc0] text-[#1f4a36]" : "bg-[#ece4ce] text-[#7a3440]"}`}
        >
          {opened ? <OpenLockIcon className="size-6" /> : <LockIcon className="size-6" />}
        </span>
      </span>
      <label className="flex flex-col gap-1 text-text-secondary">
        Senha
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={password}
          onChange={(event) => {
            setState("idle");
            onPassword(event.target.value);
          }}
          className={`${inputStyle} font-mono`}
        />
      </label>
      <Button type="submit" tone="primary" disabled={state === "busy"} className="self-start">
        {state === "busy" ? "Abrindo…" : "Abrir arquivo"}
      </Button>
      <div role="alert">
        {state === "wrong" && (
          <p className="text-danger">{investigationErrorMessages.WRONG_PASSWORD.body}</p>
        )}
      </div>
      {opened && (
        <div className="flex items-center gap-3 rounded-lg border border-success/60 bg-success/10 p-3">
          <p className="min-w-0 flex-1 wrap-anywhere">
            {opened.name} foi salvo{" "}
            {opened.parentId === file.parentId ? "na mesma pasta" : "na pasta do caso"}.
          </p>
          <Button
            onClick={() => {
              openEntry(opened);
            }}
          >
            Ver
          </Button>
        </div>
      )}
    </form>
  );
}

function Passwords({ caseId, onUse }: { caseId: string; onUse: (text: string) => void }) {
  const passwords = useLive(`passwords:${caseId}`, () => investigation.passwords(caseId)) ?? [];
  const [text, setText] = useState("");
  return (
    <aside
      aria-label="Senhas do caso"
      className="flex w-60 shrink-0 flex-col border-l border-border"
    >
      <h3 className="p-3 pb-1 font-serif text-base font-bold">Senhas do caso</h3>
      {passwords.length === 0 && (
        <p className="px-3 text-xs text-text-secondary">
          As senhas que funcionarem aparecem aqui. Você também pode anotar outras.
        </p>
      )}
      <ul className="min-h-0 flex-1 overflow-auto p-2">
        {passwords.map((password) => (
          <li key={password} className="flex items-center">
            <button
              type="button"
              title="Usar esta senha"
              onClick={() => {
                onUse(password);
              }}
              className="min-w-0 flex-1 truncate rounded-lg px-2 py-1 text-left font-mono text-[0.8125rem] hover:bg-elevated"
            >
              {password}
            </button>
            <IconButton
              label={`Remover a senha ${password}`}
              onClick={() => void investigation.removePassword(caseId, password)}
            >
              <CloseIcon />
            </IconButton>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2 border-t border-border p-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim() === "") return;
          void investigation.addPassword(caseId, text);
          setText("");
        }}
      >
        <input
          aria-label="Nova senha"
          placeholder="Anotar senha"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
          className={`${inputStyle} min-w-0 flex-1`}
        />
        <Button type="submit">Salvar</Button>
      </form>
    </aside>
  );
}

export function Vault({ windowId }: ApplicationProps) {
  const active = useLive("active-case", () => cases.active());
  const [password, setPassword] = useState("");
  return (
    <div className="flex h-full text-sm">
      <div className="min-w-0 flex-1">
        <Examination
          windowId={windowId}
          art={SafeObject}
          prompt="Escolha o arquivo protegido que você quer abrir."
        >
          {({ file, bytes }) =>
            readLock(bytes) ? (
              <div className="h-full overflow-auto p-5">
                <UnlockForm
                  key={file.id}
                  file={file}
                  password={password}
                  onPassword={setPassword}
                />
              </div>
            ) : (
              <Message>{investigationErrorMessages.NOT_PROTECTED.body}</Message>
            )
          }
        </Examination>
      </div>
      {active && <Passwords caseId={active.id} onUse={setPassword} />}
    </div>
  );
}
