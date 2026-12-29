export type Point = { x: number; y: number };
export type Coordinates = { latitude: number; longitude: number };
/** The corner of the map where x and y are zero. Both grow in meters, to the east and to the south. */
export type Corner = { north: number; west: number };

const METERS_PER_DEGREE = 111_320;
const lengthOfDegree = (north: number) => METERS_PER_DEGREE * Math.cos((north * Math.PI) / 180);

/** Flat, which is exact enough for a town. */
export const toPoint = (
  { north, west }: Corner,
  { latitude, longitude }: Coordinates,
): Point => ({
  x: (longitude - west) * lengthOfDegree(north),
  y: (north - latitude) * METERS_PER_DEGREE,
});

export const toCoordinates = ({ north, west }: Corner, { x, y }: Point): Coordinates => ({
  latitude: north - y / METERS_PER_DEGREE,
  longitude: west + x / lengthOfDegree(north),
});

export const showCoordinates = ({ latitude, longitude }: Coordinates): string =>
  `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

/** Two numbers with a point, separated by a comma, a semicolon or a space. */
export function parseCoordinates(text: string): Coordinates | null {
  const found = /^\s*(-?\d{1,3}(?:\.\d+)?)°?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)°?\s*$/.exec(text);
  if (!found) return null;
  const [latitude, longitude] = [Number(found[1]), Number(found[2])];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

/** In meters, along all the points. */
export const lengthOf = (points: Point[]): number =>
  points.reduce((sum, { x, y }, index) => {
    const before = points[index - 1];
    return before ? sum + Math.hypot(x - before.x, y - before.y) : 0;
  }, 0);

export const showDistance = (meters: number): string =>
  meters < 1000
    ? `${String(Math.round(meters))} m`
    : `${(meters / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} km`;

/** Kilometers in an hour, inside a town. */
export const speeds = { "A pé": 5, "De bicicleta": 15, "De carro": 30 };

export function showDuration(meters: number, speed: number): string {
  const minutes = Math.max(1, Math.round((meters / 1000 / speed) * 60));
  return minutes < 60
    ? `${String(minutes)} min`
    : `${String(Math.floor(minutes / 60))} h ${String(minutes % 60)} min`;
}
