import { useEffect, useRef, useState, type ReactNode } from "react";
import { accentColors, setPreferences, usePreferences } from "../../desktop/preferences.ts";
import { playChime } from "../../desktop/chime.ts";
import type { Preferences } from "../../services/settings/preferences.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button } from "../../shared/components/controls.tsx";
import { formatDateTime } from "../../shared/text.ts";
import { version } from "../../shared/version.ts";
import type { Backup } from "../../storage/backup.ts";
import { applyBackup, exportBackup, exportDiagnostics, openBackup } from "./backup-actions.ts";
import { BackupButton } from "./BackupButton.tsx";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 border-b border-border p-5 last:border-0">
      <h3 className="text-base font-semibold">{title}</h3>
      {children}
    </section>
  );
}

type Option<T> = { value: T; label: string; detail?: string; sample?: string };

function Choice<T extends string | number>(props: {
  name: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}) {
  const { name, value, options, onChange } = props;
  return (
    <fieldset>
      <legend className="mb-2 text-text-secondary">{name}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2 rounded border border-border px-3 py-2 has-checked:border-accent has-checked:bg-elevated has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => {
                onChange(option.value);
              }}
              className="accent-accent"
            />
            {option.sample !== undefined && (
              <span
                aria-hidden="true"
                className="size-4 rounded-full"
                style={{ backgroundColor: option.sample }}
              />
            )}
            <span>
              {option.label}
              {option.detail !== undefined && (
                <span className="block text-xs text-text-secondary">{option.detail}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const wallpapers: Option<Preferences["wallpaper"]>[] = [
  { value: "contours", label: "Curvas" },
  { value: "grid", label: "Quadriculado" },
  { value: "plain", label: "Liso" },
];
const scales: Option<Preferences["scale"]>[] = [
  { value: 90, label: "90%" },
  { value: 100, label: "100%" },
  { value: 110, label: "110%" },
  { value: 125, label: "125%" },
];
const difficulties: Option<Preferences["difficulty"]>[] = [
  { value: "relaxed", label: "Relaxado", detail: "Com dicas. Dá para voltar ao caso depois do laudo" },
  { value: "normal", label: "Normal", detail: "Com dicas, contadas no laudo" },
  { value: "realistic", label: "Realista", detail: "Sem dicas" },
];
const accents = (Object.keys(accentColors) as Preferences["accent"][]).map((value) => ({
  value,
  label: accentColors[value].label,
  sample: accentColors[value].value,
}));

function RestoreButton() {
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".mystery-backup"
        aria-label="Arquivo de backup"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void openBackup(file).then(setBackup);
          event.target.value = "";
        }}
      />
      <Button className="self-start" onClick={() => input.current?.click()}>
        Restaurar um backup
      </Button>
      {backup && (
        <ConfirmDialog
          label="Confirmar restauração"
          text={`Restaurar o backup de ${formatDateTime(backup.createdAt)}?`}
          detail={
            backup.hasCases
              ? "Tudo o que está no jogo agora será substituído."
              : "Tudo o que está no jogo agora será substituído, menos os casos instalados: este backup não tem os casos."
          }
          action="Restaurar"
          onConfirm={() => void applyBackup(backup)}
          onClose={() => {
            setBackup(null);
          }}
        >
          <Button onClick={() => void exportBackup(true)}>Antes, fazer backup de como está</Button>
        </ConfirmDialog>
      )}
    </>
  );
}

function StorageStatus() {
  const [isPersisted, setIsPersisted] = useState<boolean>();
  useEffect(() => {
    void navigator.storage.persisted().then(setIsPersisted);
  }, []);
  if (isPersisted === undefined) return null;
  return (
    <p className="text-text-secondary">
      {isPersisted
        ? "O navegador prometeu não apagar os dados do jogo sozinho."
        : "O navegador pode apagar os dados do jogo se faltar espaço no computador. Faça backups."}
    </p>
  );
}

export function Settings() {
  const { wallpaper, accent, scale, hasSound, difficulty, lastBackupAt } = usePreferences();
  return (
    <div className="relative h-full">
      <div className="h-full overflow-auto text-sm">
        <Section title="Investigação">
          <Choice
            name="Dificuldade"
            value={difficulty}
            options={difficulties}
            onChange={(value) => {
              setPreferences({ difficulty: value });
            }}
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={hasSound}
              onChange={(event) => {
                setPreferences({ hasSound: event.target.checked });
                if (event.target.checked) playChime();
              }}
              className="accent-accent"
            />
            Tocar um som quando algo acontece no caso
          </label>
          <Button
            className="self-start"
            onClick={() => {
              setPreferences({ seenCards: [] });
            }}
          >
            Mostrar de novo as explicações das ferramentas
          </Button>
        </Section>
        <Section title="Aparência">
          <Choice
            name="Papel de parede"
            value={wallpaper}
            options={wallpapers}
            onChange={(value) => {
              setPreferences({ wallpaper: value });
            }}
          />
          <Choice
            name="Cor de destaque"
            value={accent}
            options={accents}
            onChange={(value) => {
              setPreferences({ accent: value });
            }}
          />
          <Choice
            name="Tamanho da interface"
            value={scale}
            options={scales}
            onChange={(value) => {
              setPreferences({ scale: value });
            }}
          />
        </Section>
        <Section title="Seus dados">
          <StorageStatus />
          <p className="text-text-secondary">
            {lastBackupAt === null
              ? "Nenhum backup feito até agora."
              : `Último backup: ${formatDateTime(lastBackupAt)}.`}
          </p>
          <BackupButton />
          <RestoreButton />
        </Section>
        <Section title="Teclado">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
            <dt>Ctrl + Espaço</dt>
            <dd className="text-text-secondary">Menu iniciar</dd>
            <dt>Alt + 1 a 9</dt>
            <dd className="text-text-secondary">
              Mostrar ou minimizar uma janela, na ordem da barra de tarefas
            </dd>
            <dt>Shift + F10</dt>
            <dd className="text-text-secondary">Menu do botão direito no item em foco</dd>
          </dl>
        </Section>
        <Section title="Problemas">
          <p className="text-text-secondary">
            O diagnóstico ajuda a consertar o jogo. Ele não tem textos, nomes, senhas nem respostas.
          </p>
          <Button className="self-start" onClick={() => void exportDiagnostics()}>
            Exportar diagnóstico
          </Button>
          <p className="text-xs text-text-secondary">Mystery OS {version}</p>
        </Section>
      </div>
    </div>
  );
}
