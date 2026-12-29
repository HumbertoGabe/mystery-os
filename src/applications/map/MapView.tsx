import { useEffect, useEffectEvent, useRef, type PointerEvent } from "react";
import type { CaseMap } from "../../case-engine/schemas.ts";
import type { Point } from "../../services/geo/geo.ts";
import type { MapPin } from "../../storage/database.ts";

/** The middle of what is shown, and how many meters it is wide. */
export type View = Point & { width: number };

const colors = {
  water: "#a9cdd3",
  park: "#c3d5ae",
  block: "#e2d6bd",
  building: "#cfbf9f",
} as const;

type MapViewProps = {
  map: CaseMap;
  pins: MapPin[];
  /** Where a search found something. */
  found: Point | null;
  path: Point[];
  view: View;
  onView: (view: View) => void;
  /** Without it, the map only moves. */
  onPoint?: (point: Point) => void;
};

const toPath = (points: number[][]) => points.map((point) => point.join(",")).join(" ");
const DRAG_START = 4;

/** Along the longest stretch of the road, never upside down. */
function labelOf(points: number[][]) {
  let best = { length: 0, x: 0, y: 0, angle: 0 };
  points.forEach(([x = 0, y = 0], index) => {
    const [nextX, nextY] = points[index + 1] ?? [];
    if (nextX === undefined || nextY === undefined) return;
    const length = Math.hypot(nextX - x, nextY - y);
    if (length <= best.length) return;
    const angle = (Math.atan2(nextY - y, nextX - x) * 180) / Math.PI;
    const upright = angle > 90 ? angle - 180 : angle < -90 ? angle + 180 : angle;
    best = { length, x: (x + nextX) / 2, y: (y + nextY) / 2, angle: upright };
  });
  return best;
}

export function MapView({ map, pins, found, path, view, onView, onPoint }: MapViewProps) {
  const ref = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; hasMoved: boolean }>(undefined);
  const { width, height } = map;
  // Letters and pins keep their size on the screen.
  const unit = view.width / 900;

  const pointAt = ({ clientX, clientY }: { clientX: number; clientY: number }): Point | null => {
    const matrix = ref.current?.getScreenCTM();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    return { x, y };
  };

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    const point = pointAt(event);
    if (!point || event.deltaY === 0) return;
    const wanted = view.width * (event.deltaY < 0 ? 0.8 : 1.25);
    const next = Math.max(120, Math.min(wanted, Math.max(width, height) * 1.6));
    const ratio = next / view.width;
    // What is under the pointer stays there.
    onView({
      x: point.x + (view.x - point.x) * ratio,
      y: point.y + (view.y - point.y) * ratio,
      width: next,
    });
  });
  useEffect(() => {
    const area = ref.current;
    const listener = (event: WheelEvent) => {
      handleWheel(event);
    };
    area?.addEventListener("wheel", listener, { passive: false });
    return () => area?.removeEventListener("wheel", listener);
  }, []);

  const move = (event: PointerEvent) => {
    const from = drag.current;
    const matrix = ref.current?.getScreenCTM();
    if (!from || !matrix) return;
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
    if (!from.hasMoved && Math.hypot(dx, dy) < DRAG_START) return;
    drag.current = { x: event.clientX, y: event.clientY, hasMoved: true };
    onView({ ...view, x: view.x - dx / matrix.a, y: view.y - dy / matrix.d });
  };

  const viewHeight = (view.width * 2) / 3;
  return (
    <svg
      ref={ref}
      role="img"
      aria-label={`Mapa: ${map.title}`}
      viewBox={`${String(view.x - view.width / 2)} ${String(view.y - viewHeight / 2)} ${String(view.width)} ${String(viewHeight)}`}
      preserveAspectRatio="xMidYMid slice"
      className={`size-full touch-none bg-[#d8ccb2] select-none ${onPoint ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, hasMoved: false };
      }}
      onPointerMove={move}
      onPointerUp={(event) => {
        const isClick = drag.current?.hasMoved === false;
        drag.current = undefined;
        const point = isClick ? pointAt(event) : null;
        const isInside =
          point && point.x >= 0 && point.y >= 0 && point.x <= width && point.y <= height;
        if (isInside) onPoint?.(point);
      }}
      onPointerCancel={() => {
        drag.current = undefined;
      }}
    >
      <rect width={width} height={height} fill="#efe6d2" />
      {map.areas.map(({ kind, points }, index) => (
        <polygon key={index} points={toPath(points)} fill={colors[kind]} />
      ))}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {map.roads.map(({ points, width: roadWidth }, index) => (
          <polyline key={index} points={toPath(points)} stroke="#c2ad86" strokeWidth={roadWidth + 4} />
        ))}
        {map.roads.map(({ points, width: roadWidth }, index) => (
          <polyline key={index} points={toPath(points)} stroke="#fffaf0" strokeWidth={roadWidth} />
        ))}
      </g>
      <g
        textAnchor="middle"
        fill="#54452f"
        stroke="#efe6d2"
        paintOrder="stroke"
        strokeWidth={3 * unit}
        className="font-sans"
      >
        {map.areas.map(({ label, points }, index) => {
          if (label === undefined) return null;
          const x = points.reduce((sum, [px]) => sum + px, 0) / points.length;
          const y = points.reduce((sum, [, py]) => sum + py, 0) / points.length;
          return (
            <text key={index} x={x} y={y} fontSize={12 * unit} fontStyle="italic">
              {label}
            </text>
          );
        })}
        {map.roads.map(({ name, points }, index) => {
          const { length, x, y, angle } = labelOf(points);
          // A name longer than its street would cover the others.
          if (name.length * 6 * unit > length) return null;
          return (
            <text
              key={index}
              transform={`translate(${String(x)} ${String(y)}) rotate(${String(angle)})`}
              dy={4 * unit}
              fontSize={11 * unit}
            >
              {name}
            </text>
          );
        })}
        {map.places.map(({ id, name, x, y }) => (
          <g key={id}>
            <circle cx={x} cy={y} r={4.5 * unit} fill="#6b5233" stroke="#fffaf0" strokeWidth={1.5 * unit} />
            <text
              x={x + 9 * unit}
              y={y + 4 * unit}
              fontSize={12 * unit}
              fontWeight={700}
              textAnchor="start"
            >
              {name}
            </text>
          </g>
        ))}
      </g>
      {path.length > 0 && (
        <g fill="none" stroke="#1f5f9e" strokeWidth={3 * unit} strokeLinejoin="round">
          <polyline
            points={path.map(({ x, y }) => `${String(x)},${String(y)}`).join(" ")}
            strokeDasharray={`${String(7 * unit)} ${String(5 * unit)}`}
          />
          {path.map(({ x, y }, index) => (
            <circle key={index} cx={x} cy={y} r={4 * unit} fill="#fffaf0" />
          ))}
        </g>
      )}
      {found && (
        <circle cx={found.x} cy={found.y} r={13 * unit} fill="none" stroke="#1f5f9e" strokeWidth={3 * unit} />
      )}
      {pins.map(({ id, x, y, label }) => (
        <g key={id} transform={`translate(${String(x)} ${String(y)}) scale(${String(unit)})`}>
          <path d="M0 0c-3-9-10-12-10-20a10 10 0 0 1 20 0C10-12 3-9 0 0z" fill="#a5434f" stroke="#fffaf0" strokeWidth="1.500" />
          <circle cy="-20" r="3.500" fill="#fffaf0" />
          <text
            y="14"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#7d2632"
            stroke="#efe6d2"
            strokeWidth="3"
            paintOrder="stroke"
          >
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}
