import { useEffect, useState } from "react";
import { cases } from "../../case-engine/workspace.ts";
import { usePreferences } from "../preferences.ts";
import { useLive } from "../use-live.ts";
import { startAmbience } from "./ambience.ts";
import { prepareMixer } from "./mixer.ts";

/** The sound of the room, while a case is open and the game is on the screen. */
export function RoomSound() {
  const active = useLive("ambience-case", () => cases.active());
  const theme = usePreferences((state) => state.theme);
  const isSilent = usePreferences((state) => state.isMuted || state.ambienceVolume === 0);
  const [isVisible, setIsVisible] = useState(!document.hidden);
  // Browsers only allow sound after the player touches the page.
  const [isAllowed, setIsAllowed] = useState(navigator.userActivation.hasBeenActive);

  useEffect(prepareMixer, []);

  useEffect(() => {
    const look = () => {
      setIsVisible(!document.hidden);
    };
    document.addEventListener("visibilitychange", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
    };
  }, []);

  useEffect(() => {
    if (isAllowed) return;
    const allow = () => {
      setIsAllowed(navigator.userActivation.hasBeenActive);
    };
    const events = ["pointerup", "keydown"] as const;
    for (const event of events) window.addEventListener(event, allow);
    return () => {
      for (const event of events) window.removeEventListener(event, allow);
    };
  }, [isAllowed]);

  const plays = Boolean(active) && isVisible && isAllowed && !isSilent;
  useEffect(() => (plays ? startAmbience(theme) : undefined), [plays, theme]);
  return null;
}
