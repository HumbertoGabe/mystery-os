import { usePreferences } from "./preferences.ts";
import { MorningRoom } from "./room/MorningRoom.tsx";
import { NightRoom } from "./room/NightRoom.tsx";
import { isAnyWindowVisible, TASKBAR_HEIGHT, useDesktop } from "./store.ts";

export function Wallpaper() {
  const wallpaper = usePreferences((state) => state.wallpaper);
  const theme = usePreferences((state) => state.theme);
  const isBusy = useDesktop(isAnyWindowVisible);
  if (wallpaper === "plain") return null;
  const Room = theme === "morning" ? MorningRoom : NightRoom;
  return (
    // Behind the taskbar too. Nothing moves while the player works in a window.
    <div style={{ bottom: -TASKBAR_HEIGHT }} className="absolute inset-x-0 top-0">
      <Room className={`size-full ${isBusy ? "" : "alive"}`} />
    </div>
  );
}

/** At night, the room dims while there is a window open. */
export function Dimmer() {
  const theme = usePreferences((state) => state.theme);
  const isBusy = useDesktop(isAnyWindowVisible);
  if (theme === "morning") return null;
  return (
    <div
      style={{ bottom: -TASKBAR_HEIGHT }}
      className={`pointer-events-none absolute inset-x-0 top-0 bg-[#13201f] transition-opacity duration-300 motion-reduce:transition-none ${isBusy ? "opacity-50" : "opacity-0"}`}
    />
  );
}
