import { useState } from "react";
import type { CaseMap } from "../../case-engine/schemas.ts";
import { cases, maps } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import {
  lengthOf,
  parseCoordinates,
  showCoordinates,
  showDistance,
  showDuration,
  speeds,
  toCoordinates,
  toPoint,
  type Point,
} from "../../services/geo/geo.ts";
import { foldText } from "../../services/vfs/names.ts";
import type { MapPin } from "../../storage/database.ts";
import { Button, IconButton, inputStyle } from "../../shared/components/controls.tsx";
import { CloseIcon } from "../../shared/components/icons.tsx";
import { NoCase } from "../NoCase.tsx";
import { MapView, type View } from "./MapView.tsx";

const modes = { move: "Mover", pin: "Marcar", measure: "Medir" } as const;
type Mode = keyof typeof modes;

type Found = { point: Point; name: string };

/** Coordinates, a place or a street. */
function search(map: CaseMap, text: string): Found | string {
  const coordinates = parseCoordinates(text);
  if (coordinates) {
    const point = toPoint(map, coordinates);
    const isInside =
      point.x >= 0 && point.y >= 0 && point.x <= map.width && point.y <= map.height;
    return isInside ? { point, name: showCoordinates(coordinates) } : "Fica fora deste mapa.";
  }
  const wanted = foldText(text.trim());
  if (wanted === "") return "";
  const place = map.places.find(({ name }) => foldText(name).includes(wanted));
  if (place) return { point: { x: place.x, y: place.y }, name: place.name };
  const road = map.roads.find(({ name }) => foldText(name).includes(wanted));
  const [x, y] = road?.points[Math.floor(road.points.length / 2)] ?? [];
  if (road && x !== undefined && y !== undefined) return { point: { x, y }, name: road.name };
  return "Nenhum lugar com esse nome ou coordenada.";
}

type PanelProps = { caseId: string; map: CaseMap; pins: MapPin[]; at: string };

function CaseMapView({ caseId, map, pins, at }: PanelProps) {
  const [text, setText] = useState(at);
  const [found, setFound] = useState<Found | string>(() => search(map, at));
  const [mode, setMode] = useState<Mode>("move");
  const [path, setPath] = useState<Point[]>([]);
  const [view, setView] = useState<View>(() => {
    const whole = { x: map.width / 2, y: map.height / 2, width: Math.max(map.width, map.height * 1.5) };
    return typeof found === "string" ? whole : { ...found.point, width: whole.width / 2 };
  });
  const place = typeof found === "string" ? null : found;
  const save = (pin: MapPin) => {
    maps.savePin(caseId, pin).catch(reportStorageFailure);
  };
  const addPin = ({ x, y }: Point, label: string) => {
    save({ id: crypto.randomUUID(), x, y, label });
  };
  const show = (point: Point) => {
    setView({ ...point, width: Math.min(view.width, map.width / 2) });
  };
  const meters = lengthOf(path);
  return (
    <div className="flex h-full">
      <aside className="flex w-64 shrink-0 flex-col gap-4 overflow-auto border-r border-border p-3">
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const next = search(map, text);
            setFound(next);
            if (typeof next !== "string") show(next.point);
          }}
        >
          <div className="flex gap-2">
            <input
              aria-label="Lugar ou coordenadas"
              placeholder="Rua, lugar ou -3.10, -60.02"
              value={text}
              onChange={({ target }) => {
                setText(target.value);
              }}
              className={`${inputStyle} min-w-0 flex-1`}
            />
            <Button type="submit">Achar</Button>
          </div>
          <div role="status" className="mt-2 text-sm">
            {typeof found === "string" ? (
              found
            ) : (
              <>
                <p className="font-semibold wrap-anywhere">{found.name}</p>
                <p className="mb-2 font-mono text-xs text-text-secondary select-text">
                  {showCoordinates(toCoordinates(map, found.point))}
                </p>
                <Button
                  onClick={() => {
                    addPin(found.point, found.name);
                  }}
                >
                  Marcar aqui
                </Button>
              </>
            )}
          </div>
        </form>
        {path.length > 0 && (
          <section aria-label="Medida" className="text-sm">
            <h3 className="font-serif font-bold">Caminho: {showDistance(meters)}</h3>
            {path.length === 1 ? (
              <p className="text-text-secondary">Clique no próximo ponto.</p>
            ) : (
              <dl className="mt-1 grid grid-cols-2 text-text-secondary">
                {Object.entries(speeds).map(([name, speed]) => (
                  <div key={name} className="contents">
                    <dt>{name}</dt>
                    <dd className="text-text-primary tabular-nums">{showDuration(meters, speed)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-2 flex gap-2">
              <Button
                onClick={() => {
                  setPath(path.slice(0, -1));
                }}
              >
                Desfazer
              </Button>
              <Button
                onClick={() => {
                  setPath([]);
                }}
              >
                Limpar
              </Button>
            </div>
          </section>
        )}
        <section aria-label="Marcas">
          <h3 className="font-serif font-bold">Suas marcas</h3>
          {pins.length === 0 && (
            <p className="mt-1 text-sm text-text-secondary">
              Procure um lugar, ou escolha Marcar e clique no mapa.
            </p>
          )}
          <ul className="mt-1 space-y-1">
            {pins.map((pin) => (
              <li key={pin.id} className="flex items-center gap-1">
                <input
                  aria-label="Nome da marca"
                  defaultValue={pin.label}
                  maxLength={60}
                  onFocus={() => {
                    show(pin);
                  }}
                  onBlur={({ target }) => {
                    if (target.value !== pin.label) save({ ...pin, label: target.value });
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                  className={`${inputStyle} min-w-0 flex-1`}
                />
                <IconButton
                  label={`Tirar marca: ${pin.label}`}
                  onClick={() => {
                    maps.removePin(caseId, pin.id).catch(reportStorageFailure);
                  }}
                >
                  <CloseIcon />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      </aside>
      <div className="relative min-w-0 flex-1">
        <MapView
          {...{ map, pins, path, view }}
          found={place?.point ?? null}
          onView={setView}
          {...(mode !== "move" && {
            onPoint: (point: Point) => {
              if (mode === "measure") setPath([...path, point]);
              else addPin(point, `Marca ${String(pins.length + 1)}`);
            },
          })}
        />
        <div
          role="group"
          aria-label="O que o clique faz"
          className="absolute top-3 left-3 flex gap-1 rounded-md bg-surface/95 p-1 shadow-md"
        >
          {(Object.keys(modes) as Mode[]).map((one) => (
            <Button
              key={one}
              aria-pressed={mode === one}
              tone={mode === one ? "primary" : "quiet"}
              onClick={() => {
                setMode(one);
              }}
            >
              {modes[one]}
            </Button>
          ))}
        </div>
        <div className="absolute right-3 bottom-3 flex gap-1 rounded-md bg-surface/95 p-1 shadow-md">
          <Button
            aria-label="Aproximar"
            onClick={() => {
              setView({ ...view, width: Math.max(120, view.width / 1.5) });
            }}
          >
            +
          </Button>
          <Button
            aria-label="Afastar"
            onClick={() => {
              setView({
                ...view,
                width: Math.min(Math.max(map.width, map.height) * 1.6, view.width * 1.5),
              });
            }}
          >
            −
          </Button>
        </div>
      </div>
    </div>
  );
}

async function load() {
  const active = await cases.active();
  return active && { caseId: active.id, found: await maps.read(active.id) };
}

export function MapApp({ windowId }: ApplicationProps) {
  const at = useDesktop((state) => state.windows[windowId]?.params?.at) ?? "";
  const data = useLive("map", load);
  if (data === undefined) return null;
  if (!data?.found) return <NoCase>Abra um caso para ver o mapa.</NoCase>;
  const { map, pins } = data.found;
  return <CaseMapView key={`${data.caseId}:${at}`} {...{ caseId: data.caseId, map, pins, at }} />;
}
