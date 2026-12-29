import type { Preferences } from "../../services/settings/preferences.ts";

export type Channel = "ambience" | "effects" | "music";

/** From the 0 to 100 of the settings to what reaches the speaker. Squared, as the ear hears it. */
export function levelOf(preferences: Preferences, channel: Channel): number {
  if (preferences.isMuted) return 0;
  const volume = {
    ambience: preferences.ambienceVolume,
    effects: preferences.effectsVolume,
    music: preferences.musicVolume,
  }[channel];
  return (volume / 100) ** 2;
}
