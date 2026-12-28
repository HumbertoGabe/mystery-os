import { usePreferences } from "./preferences.ts";

const CENTER = { x: 1130, y: 380 };
const RING_COUNT = 34;
const RING_GAP = 30;
const POINTS = 120;

/** Uneven rings, somewhere between a fingerprint and a contour map. */
function ring(index: number): string {
  const radius = 14 + index * RING_GAP;
  const points = Array.from({ length: POINTS }, (_, step) => {
    const angle = (step / POINTS) * Math.PI * 2;
    const wave =
      1 + 0.09 * Math.sin(3 * angle + index * 0.16) + 0.05 * Math.sin(5 * angle - index * 0.11);
    const x = CENTER.x + radius * wave * 1.15 * Math.cos(angle);
    const y = CENTER.y + radius * wave * 0.85 * Math.sin(angle);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

const rings = Array.from({ length: RING_COUNT }, (_, index) => ring(index)).join("");

export function Wallpaper() {
  const wallpaper = usePreferences((state) => state.wallpaper);
  if (wallpaper === "plain") return null;
  if (wallpaper === "grid") {
    const line = "var(--color-surface) 1px, transparent 1px";
    return (
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${line}), linear-gradient(90deg, ${line})`,
          backgroundSize: "48px 48px",
        }}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="absolute inset-0 size-full"
    >
      <path d={rings} fill="none" stroke="var(--color-elevated)" strokeWidth={1.25} />
    </svg>
  );
}
