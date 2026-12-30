import { useDesktop } from "../store.ts";
import { playEffect, type EffectName } from "./effects.ts";

const PRESSABLE =
  "button, summary, select, [role=option], [role=menuitem], input[type=checkbox], input[type=radio]";

type Windows = Record<string, { isMinimized: boolean }>;

/** What is heard between two states of the desktop. A window that is minimized goes away too. */
export function soundOfChange(before: Windows, after: Windows): EffectName | null {
  if (before === after) return null;
  const visible = (windows: Windows) =>
    Object.keys(windows).filter((id) => windows[id]?.isMinimized === false);
  const [was, is] = [visible(before), visible(after)];
  if (is.some((id) => !was.includes(id))) return "open";
  return was.some((id) => !is.includes(id)) ? "close" : null;
}

/** Gives a sound to every button and window. Returns the function that stops it. */
export function startInterfaceSounds(): () => void {
  const onPress = (event: PointerEvent) => {
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const pressed = event.target.closest(PRESSABLE);
    // The mini-games have their own sounds.
    if (!pressed || pressed.matches(":disabled") || pressed.closest(".mini-game")) return;
    playEffect("press");
  };
  document.addEventListener("pointerdown", onPress, true);
  const unsubscribe = useDesktop.subscribe((now, before) => {
    const effect = soundOfChange(before.windows, now.windows);
    if (effect) playEffect(effect);
  });
  return () => {
    document.removeEventListener("pointerdown", onPress, true);
    unsubscribe();
  };
}
