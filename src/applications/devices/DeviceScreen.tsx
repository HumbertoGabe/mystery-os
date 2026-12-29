import type { ComponentType, CSSProperties, ReactNode } from "react";
import type { CaseDevice } from "../../case-engine/cases.ts";
import type { IconProps } from "../../shared/components/icons.tsx";
import { useImageUrl } from "../use-image.ts";

/** What is behind the icons: the owner's picture or their colors. */
export function DeviceScreen({
  device: { profile, wallpaper },
  className,
  children,
}: {
  device: CaseDevice;
  className: string;
  children: ReactNode;
}) {
  const [top, bottom] = profile?.colors ?? ["#3b5a5c", "#24383a"];
  const picture = useImageUrl(wallpaper?.fileId ?? "", wallpaper?.name ?? "");
  const style: CSSProperties = {
    backgroundImage: picture ? `url("${picture}")` : `linear-gradient(${top}, ${bottom})`,
  };
  return (
    <div style={style} className={`relative overflow-hidden bg-cover bg-center ${className}`}>
      {children}
    </div>
  );
}

/** The same name always gets the same color, whatever the case. */
function hueOf(name: string): number {
  return Array.from(name).reduce((sum, letter) => (sum * 31 + (letter.codePointAt(0) ?? 0)) % 360, 7);
}

type AppIconProps = {
  name: string;
  /** Applications of the owner have no drawing, only a letter. */
  icon?: ComponentType<IconProps>;
  onOpen: () => void;
};

export function AppIcon({ name, icon: Icon, onOpen }: AppIconProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-18 flex-col items-center gap-1 rounded-xl p-1 text-white"
    >
      <span
        aria-hidden="true"
        style={{ backgroundColor: `oklch(0.5 0.075 ${String(hueOf(name))})` }}
        className="grid size-12 place-content-center rounded-2xl font-serif text-xl font-bold shadow-md shadow-black/30 transition-transform group-hover:scale-105 group-active:scale-95 motion-reduce:transition-none"
      >
        {Icon ? <Icon className="size-6" /> : Array.from(name)[0]?.toUpperCase()}
      </span>
      <span className="w-full truncate text-center text-xs [text-shadow:0_1px_3px_rgb(0_0_0/0.9)]">
        {name}
      </span>
    </button>
  );
}
