import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { accentColors, setPreferences, usePreferences } from "../../desktop/preferences.ts";
import { playEffect } from "../../desktop/sound/effects.ts";
import { playMusic } from "../../desktop/sound/music.ts";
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
    <section
      aria-label={title}
      className="flex flex-col gap-4 rounded-xl border border-border bg-background/60 p-5"
    >
      <h3 className="font-serif text-lg font-bold">{title}</h3>
      {children}
    </section>
  );
}

/** The window of the room, in small. */
function Sky({ theme }: { theme: Preferences["theme"] }) {
  const isNight = theme === "night";
  return (
    <svg viewBox="0 0 48 34" aria-hidden="true" className="h-10 w-14 shrink-0">
      <rect width="48" height="34" rx="4" fill={isNight ? "#7a5443" : "#a87b5c"} />
      <path d="M4 4h40v26H4z" fill={isNight ? "#2f435a" : "#bdd0d2"} />
      <circle cx="34" cy="11" r="4" fill={isNight ? "#ede6cc" : "#f3cf7a"} />
      <path d="M4 24q12-8 22-2t18-3v11H4z" fill={isNight ? "#364c5d" : "#8fae97"} />
      <path d="M24 4v26" stroke={isNight ? "#7a5443" : "#a87b5c"} strokeWidth="2" />
    </svg>
  );
}

type Option<T> = { value: T; label: string; detail?: string; sample?: ReactNode };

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
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 has-checked:border-accent has-checked:bg-selected has-checked:[--color-text-secondary:var(--color-selected-secondary)] has-focus-visible:outline-2 has-focus-visible:outline-accent"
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
            {option.sample}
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

const themes: Option<Preferences["theme"]>[] = [
  { value: "night", label: "Noite", detail: "Escuro, com chuva", sample: <Sky theme="night" /> },
  { value: "morning", label: "Manhã", detail: "Claro, com sol", sample: <Sky theme="morning" /> },
];
const wallpapers: Option<Preferences["wallpaper"]>[] = [
  { value: "room", label: "Sala de perícia" },
  { value: "plain", label: "Liso" },
];
const scales: Option<Preferences["scale"]>[] = [
  { value: 90, label: "90%" },
  { value: 100, label: "100%" },
  { value: 110, label: "110%" },
  { value: 125, label: "125%" },
];
const clicks: Option<Preferences["opensWith"]>[] = [
  { value: "single", label: "Um clique", detail: "Ctrl + clique só seleciona" },
  { value: "double", label: "Dois cliques" },
];
const difficulties: Option<Preferences["difficulty"]>[] = [
  {
    value: "relaxed",
    label: "Relaxado",
    detail: "Com dicas. Se o laudo falhar, diz quantos quesitos faltam",
  },
  { value: "normal", label: "Normal", detail: "Com dicas, contadas no laudo" },
  { value: "realistic", label: "Realista", detail: "Sem dicas" },
];
const accentsFor = (theme: Preferences["theme"]) =>
  (Object.keys(accentColors) as Preferences["accent"][]).map((value) => ({
    value,
    label: accentColors[value].label,
    sample: (
      <span
        aria-hidden="true"
        className="size-4 rounded-full"
        style={{ backgroundColor: accentColors[value][theme] }}
      />
    ),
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

const channels = [
  {
    name: "ambienceVolume",
    label: "Ambiente",
    detail: "Chuva e trovões à noite, vento e pássaros de manhã, com um caso aberto",
  },
  {
    name: "effectsVolume",
    label: "Efeitos",
    detail: "Botões, janelas, carimbo, cofre, avisos e mini jogos",
    listen: () => {
      playEffect("stamp");
    },
  },
  {
    name: "musicVolume",
    label: "Música",
    detail: "A trilha da investigação e os momentos marcantes do caso",
    listen: () => {
      playMusic("submitted");
    },
  },
] as const;

function SoundSection() {
  const preferences = usePreferences();
  const { isMuted } = preferences;
  return (
    <Section title="Som">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={isMuted}
          onChange={(event) => {
            setPreferences({ isMuted: event.target.checked });
          }}
          className="accent-accent"
        />
        Sem som
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={preferences.hasSoundtrack}
          disabled={isMuted}
          onChange={(event) => {
            setPreferences({ hasSoundtrack: event.target.checked });
          }}
          className="accent-accent"
        />
        Trilha sonora durante a investigação
      </label>
      <div
        className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-4 ${isMuted ? "opacity-60" : ""}`}
      >
        {channels.map((channel) => (
          <Fragment key={channel.name}>
            <label className="min-w-0">
              <span className="flex justify-between gap-3">
                {channel.label}
                <span aria-hidden="true" className="text-text-secondary tabular-nums">
                  {preferences[channel.name]}%
                </span>
              </span>
              <input
                type="range"
                aria-label={channel.label}
                aria-valuetext={`${String(preferences[channel.name])}%`}
                min={0}
                max={100}
                step={5}
                value={preferences[channel.name]}
                onChange={(event) => {
                  setPreferences({ [channel.name]: Number(event.target.value) });
                }}
                className="my-1 block w-full accent-accent"
              />
              <span className="block text-xs text-text-secondary">{channel.detail}</span>
            </label>
            {"listen" in channel ? (
              <Button
                aria-label={`Ouvir ${channel.label.toLowerCase()}`}
                disabled={isMuted}
                onClick={channel.listen}
              >
                Ouvir
              </Button>
            ) : (
              <span />
            )}
          </Fragment>
        ))}
      </div>
    </Section>
  );
}

export function Settings() {
  const { opensWith, theme, wallpaper, accent, scale, hasMiniGames, showsFirstSteps, difficulty, lastBackupAt } =
    usePreferences();
  return (
    <div className="relative h-full">
      <div className="flex h-full flex-col gap-3 overflow-auto p-4 text-sm *:shrink-0">
        <Section title="Uso">
          <Choice
            name="Abrir arquivos, pastas e ícones com"
            value={opensWith}
            options={clicks}
            onChange={(value) => {
              setPreferences({ opensWith: value });
            }}
          />
        </Section>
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
              checked={hasMiniGames}
              onChange={(event) => {
                setPreferences({ hasMiniGames: event.target.checked });
              }}
              className="accent-accent"
            />
            Mini jogos ao extrair e decodificar
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showsFirstSteps}
              onChange={(event) => {
                setPreferences({ showsFirstSteps: event.target.checked });
              }}
              className="accent-accent"
            />
            Primeiros passos no começo de cada caso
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
        <SoundSection />
        <Section title="Aparência">
          <Choice
            name="Hora do dia na sala"
            value={theme}
            options={themes}
            onChange={(value) => {
              setPreferences({ theme: value });
            }}
          />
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
            options={accentsFor(theme)}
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
            <dd className="text-text-secondary">Menu iniciar e busca de ferramentas</dd>
            <dt>Alt + 1 a 9</dt>
            <dd className="text-text-secondary">
              Abrir, mostrar ou minimizar, na ordem da barra de tarefas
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
