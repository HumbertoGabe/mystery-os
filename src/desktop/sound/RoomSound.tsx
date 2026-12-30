import { useEffect, useState } from "react";
import { cases } from "../../case-engine/workspace.ts";
import { usePreferences } from "../preferences.ts";
import { useLive } from "../use-live.ts";
import { startAmbience } from "./ambience.ts";
import { startInterfaceSounds } from "./interface-sounds.ts";
import { prepareMixer } from "./mixer.ts";
import { startMoments } from "./moments.ts";
import { startSoundtrack } from "./track-player.ts";

/** The sound of the room, while a case is open and the game is on the screen. */
export function RoomSound() {
  const active = useLive("ambience-case", () => cases.active());
  const theme = usePreferences((state) => state.theme);
  const isSilent = usePreferences((state) => state.isMuted || state.ambienceVolume === 0);
  const [isVisible, setIsVisible] = useState(!document.hidden);
  // Browsers only allow sound after the player touches the page.
  const [isAllowed, setIsAllowed] = useState(navigator.userActivation.hasBeenActive);

  const hasSoundtrack = usePreferences(
    (state) => !state.isMuted && state.hasSoundtrack && state.musicVolume > 0,
  );

  useEffect(prepareMixer, []);
  useEffect(startInterfaceSounds, []);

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

  const isInRoom = Boolean(active) && isVisible && isAllowed;
  const plays = isInRoom && !isSilent;
  useEffect(() => (plays ? startAmbience(theme) : undefined), [plays, theme]);
  useEffect(() => (plays ? startMoments(theme) : undefined), [plays, theme]);
  const playsTrack = isInRoom && hasSoundtrack;
  useEffect(() => (playsTrack ? startSoundtrack(theme) : undefined), [playsTrack, theme]);
  return null;
}
