import type { Device } from "../case-engine/schemas.ts";
import { DeviceIcon, PhoneIcon, UsbIcon } from "./components/icons.tsx";
import { LaptopObject, PenDriveObject, PhoneObject } from "./components/objects.tsx";

export type DeviceKind = Device["kind"];

export const deviceKinds = {
  phone: { label: "Celular", group: "Celulares", icon: PhoneIcon, object: PhoneObject },
  laptop: { label: "Notebook", group: "Notebooks", icon: DeviceIcon, object: LaptopObject },
  usb: { label: "Pen drive", group: "Pen drives", icon: UsbIcon, object: PenDriveObject },
} as const;

const order = Object.keys(deviceKinds) as DeviceKind[];

/** In the same order everywhere. Kinds without items are left out. */
export function groupByKind<T>(items: T[], kindOf: (item: T) => DeviceKind) {
  return order
    .map((kind) => ({
      kind,
      ...deviceKinds[kind],
      items: items.filter((item) => kindOf(item) === kind),
    }))
    .filter((group) => group.items.length > 0);
}
