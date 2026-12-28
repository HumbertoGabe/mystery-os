import type { ComponentType } from "react";
import type { IconProps } from "../shared/components/icons.tsx";
import type { WindowRules } from "./window-manager.ts";

export type ApplicationProps = { windowId: string };

/** What an application declares so the desktop can list, open and render it. */
export type Application = WindowRules & {
  icon: ComponentType<IconProps>;
  component: ComponentType<ApplicationProps>;
};
