import type { Application } from "../desktop/application.ts";
import { TextIcon, WindowsIcon } from "../shared/components/icons.tsx";
import { TextTest } from "./text-test/TextTest.tsx";
import { WindowTest } from "./window-test/WindowTest.tsx";

export const applications: Application[] = [
  {
    id: "text-test",
    title: "Teste de texto",
    icon: TextIcon,
    component: TextTest,
    defaultSize: { width: 560, height: 380 },
    minSize: { width: 320, height: 240 },
    allowsMultiple: false,
  },
  {
    id: "window-test",
    title: "Teste de janelas",
    icon: WindowsIcon,
    component: WindowTest,
    defaultSize: { width: 440, height: 300 },
    minSize: { width: 280, height: 200 },
    allowsMultiple: true,
  },
];
