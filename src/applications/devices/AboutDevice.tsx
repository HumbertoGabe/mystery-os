import type { DeviceProfile } from "../../case-engine/schemas.ts";
import { formatDateTime } from "../../shared/text.ts";

export const showGb = (gb: number) =>
  `${gb.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;

const shades = ["#d9a75c", "#7fb2a4", "#c98a6b", "#8fa7c4", "#b9a3c9", "#a8b06f", "#8d9b98"];

/** Whose it is and what takes its space. */
export function AboutDevice({ profile, timeZone }: { profile: DeviceProfile; timeZone: string }) {
  const { owner, model, system, capacityGb, storage, apps } = profile;
  const parts = [
    ...storage,
    { label: "Aplicativos", gb: apps.reduce((sum, { gb }) => sum + gb, 0) },
  ].filter(({ gb }) => gb > 0);
  const used = parts.reduce((sum, { gb }) => sum + gb, 0);
  const details = [
    ["Dono", owner],
    ["Modelo", model],
    ["Sistema", system],
    ["Fuso", timeZone],
  ];
  return (
    <section
      aria-label="Sobre o aparelho"
      className="min-w-0 rounded-2xl border border-border bg-background p-4 text-sm"
    >
      <h4 className="font-serif text-base font-bold">Sobre o aparelho</h4>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-text-secondary">{label}</dt>
            <dd className="wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <h5 className="mt-4 font-semibold">
        {showGb(used)} usados de {showGb(capacityGb)}
      </h5>
      <div aria-hidden="true" className="mt-2 flex h-3 overflow-hidden rounded-full bg-elevated">
        {parts.map(({ label, gb }, index) => (
          <span
            key={label}
            style={{
              width: `${String((gb / Math.max(used, capacityGb)) * 100)}%`,
              backgroundColor: shades[index % shades.length],
            }}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
        {parts.map(({ label, gb }, index) => (
          <li key={label} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              style={{ backgroundColor: shades[index % shades.length] }}
              className="size-2.5 rounded-full"
            />
            {label}: {showGb(gb)}
          </li>
        ))}
      </ul>
      {apps.length > 0 && (
        <>
          <h5 className="mt-4 font-semibold">Instalados pelo dono</h5>
          <ul className="mt-1 divide-y divide-border">
            {apps.map(({ name, about, gb, lastUsedAt }) => (
              <li key={name} className="py-1.5">
                <span className="flex justify-between gap-3">
                  <span className="wrap-anywhere">{name}</span>
                  <span className="shrink-0 text-text-secondary">{showGb(gb)}</span>
                </span>
                <span className="block text-xs text-text-secondary">
                  {about}{" "}
                  {lastUsedAt === undefined
                    ? "Sem registro de uso."
                    : `Último uso: ${formatDateTime(lastUsedAt, timeZone)}.`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
