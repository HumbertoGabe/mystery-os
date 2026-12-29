import { useState } from "react";
import type { Sheet } from "../../case-engine/schemas.ts";
import type { VirtualEntry } from "../../services/vfs/types.ts";
import { useImageUrl } from "../use-image.ts";

const percent = (value: number) => `${String(value * 100)}%`;
const WHOLE = { x: 0, y: 0, width: 1, height: 1 };

/** The part of a photo that a sheet is about. */
export function Picture(props: { file: VirtualEntry; focus: Sheet["focus"] | undefined }) {
  const { file, focus = WHOLE } = props;
  const url = useImageUrl(file.id, file.name);
  const [ratio, setRatio] = useState<number>();
  if (url === undefined) return null;
  return (
    <span
      style={{ aspectRatio: ratio === undefined ? 1 : (ratio * focus.width) / focus.height }}
      className="relative block h-full max-w-full overflow-hidden"
    >
      <img
        src={url}
        alt={`Trecho de ${file.name}`}
        draggable={false}
        onLoad={({ currentTarget }) => {
          setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight);
        }}
        style={{
          width: percent(1 / focus.width),
          height: percent(1 / focus.height),
          left: percent(-focus.x / focus.width),
          top: percent(-focus.y / focus.height),
        }}
        className="absolute max-w-none"
      />
    </span>
  );
}
