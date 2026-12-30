import type { ReactNode } from "react";
import type { IconProps } from "./icons.tsx";

/** Drawn things of the room, unlike the plain line icons. They stand on the bottom edge. */
function object(children: ReactNode, viewBox = "0 0 84 84") {
  return function RoomObject({ className = "size-6" }: IconProps) {
    return (
      <svg viewBox={viewBox} aria-hidden="true" className={className}>
        {children}
      </svg>
    );
  };
}

export const BrandObject = object(
  <>
    <circle cx="38" cy="36" r="25" fill="#EDB765" />
    <circle cx="38" cy="36" r="19" fill="#23393A" />
    <path d="M27 42q-2-17 11-17t11 17M33 47q-3-14 5-14t5 14M38 41v8" fill="none" stroke="#EDB765" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M57 56 72 72" fill="none" stroke="#B98550" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const LanternObject = object(
  <>
    <circle cx="42" cy="50" r="33" fill="#EDB765" opacity=".18" />
    <path d="M27 26q0-17 15-17t15 17" fill="none" stroke="#5A3A2C" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M30 24h24l6 10H24z" fill="#B97C54" />
    <rect x="26" y="34" width="32" height="38" fill="#F6DFA6" />
    <path d="M42 41q9 10 9 17a9 9 0 0 1-18 0q0-7 9-17z" fill="#EDA24F" />
    <path d="M42 51q4 5 4 9a4 4 0 0 1-8 0q0-4 4-9z" fill="#FFF3CF" />
    <path d="M26 34v38M58 34v38" fill="none" stroke="#8A5638" strokeWidth="4" />
    <rect x="21" y="71" width="42" height="11" rx="3" fill="#A56B47" />
  </>,
);

export const BriefcaseObject = object(
  <>
    <path d="M30 32v-8q0-5 5-5h14q5 0 5 5v8" fill="none" stroke="#5A3A2C" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="7" y="30" width="70" height="52" rx="7" fill="#A56B47" />
    <rect x="7" y="30" width="70" height="24" rx="7" fill="#B97C54" />
    <path d="M7 50h70v5H7z" fill="#8A5638" />
    <rect x="17" y="30" width="8" height="52" fill="#8A5638" />
    <rect x="59" y="30" width="8" height="52" fill="#8A5638" />
    <rect x="36" y="46" width="12" height="14" rx="3" fill="#E8C27A" />
    <circle cx="42" cy="53" r="2" fill="#6E4A26" />
  </>,
);

export const PhoneObject = object(
  <>
    <rect x="18" y="8" width="40" height="74" rx="8" fill="#38474F" />
    <rect x="22" y="15" width="32" height="56" rx="3" fill="#A9CBC6" />
    <circle cx="38" cy="76.5" r="2.2" fill="#8FA0A6" />
    <rect x="26" y="22" width="20" height="10" rx="4" fill="#F5ECD6" />
    <rect x="31" y="37" width="20" height="10" rx="4" fill="#6C9C95" />
    <path d="M46 44h28q6 0 6 6v14q0 6-6 6H60l-8 8v-8h-6q-6 0-6-6V50q0-6 6-6z" fill="#EDB765" />
    <circle cx="51" cy="57" r="2.6" fill="#6B4720" />
    <circle cx="60" cy="57" r="2.6" fill="#6B4720" />
    <circle cx="69" cy="57" r="2.6" fill="#6B4720" />
  </>,
);

export const CipherWheelObject = object(
  <>
    <circle cx="42" cy="45" r="36" fill="#A56B47" />
    <circle cx="42" cy="45" r="31" fill="#EADFC4" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(0 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(15 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(30 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(45 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(60 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(75 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(90 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(105 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(120 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(135 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(150 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(165 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(180 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(195 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(210 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(225 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(240 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(255 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(270 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(285 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(300 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(315 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(330 42 45)" />
    <path d="M42 17v5" fill="none" stroke="#8A6A48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(345 42 45)" />
    <circle cx="42" cy="45" r="20" fill="#7FA58F" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(7 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(37 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(67 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(97 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(127 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(157 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(187 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(217 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(247 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(277 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(307 42 45)" />
    <path d="M42 28v4" fill="none" stroke="#F5ECD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(337 42 45)" />
    <circle cx="42" cy="45" r="5" fill="#E8C27A" />
    <path d="M42 10l5 9H37z" fill="#B5505A" />
    <rect x="30" y="79" width="24" height="4" rx="2" fill="#6B4531" />
  </>,
);

export const EvidenceBagObject = object(
  <>
    <path d="M14 20h56l4 58q0 4-4 4H14q-4 0-4-4z" fill="#C9D9D6" opacity=".92" />
    <rect x="12" y="14" width="60" height="13" rx="2" fill="#B5505A" />
    <path d="M20 20.500h44" fill="none" stroke="#E9B9B5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="18" y="33" width="30" height="16" rx="2" fill="#F5ECD6" />
    <path d="M23 39h20M23 44h13" fill="none" stroke="#A79C80" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <g transform="rotate(24 48 62)">
    <path d="M44 62h22M60 62v7M66 62v6" fill="none" stroke="#B98B3E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="36" cy="62" r="9" fill="#D9A84E" />
    <circle cx="36" cy="62" r="4" fill="#C9D9D6" />
    </g>
  </>,
);

export const FileBoxObject = object(
  <>
    <path d="M12 24h24l6 8h32v50H12z" fill="#7FA58F" />
    <path d="M18 18h46v40H18z" fill="#EFE8D2" transform="rotate(-4 40 40)" />
    <path d="M27 28h28M27 35h22" fill="none" stroke="#B9AF93" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6 42h72l-6 40H12z" fill="#9CC0A7" />
    <rect x="30" y="54" width="24" height="12" rx="2" fill="#EFE8D2" />
    <path d="M35 60h14" fill="none" stroke="#7FA58F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const FolderObject = object(
  <>
    <path d="M8 20h26l7 9h35v45q0 4-4 4H12q-4 0-4-4z" fill="#C99B5B" />
    <path d="M8 36h68v38q0 4-4 4H12q-4 0-4-4z" fill="#E3BC7C" />
  </>,
);

export const CalculatorObject = object(
  <>
    <rect x="16" y="8" width="52" height="74" rx="7" fill="#D8CDB2" />
    <rect x="22" y="15" width="40" height="16" rx="3" fill="#54685F" />
    <path d="M39 18l-3 10M48 18l-3 10M34 21h16M33 25.500h16" fill="none" stroke="#CBE3B5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="22" y="37" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="36.5" y="37" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="51" y="37" width="11" height="7.5" rx="2" fill="#B5505A" />
    <rect x="22" y="47.5" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="36.5" y="47.5" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="51" y="47.5" width="11" height="7.5" rx="2" fill="#B5505A" />
    <rect x="22" y="58" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="36.5" y="58" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="51" y="58" width="11" height="7.5" rx="2" fill="#B5505A" />
    <rect x="22" y="68.5" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="36.5" y="68.5" width="11" height="7.5" rx="2" fill="#8E8468" />
    <rect x="51" y="68.5" width="11" height="7.5" rx="2" fill="#EDB765" />
  </>,
);

export const MicroscopeObject = object(
  <>
    <path d="M16 82q0-8 10-8h34q10 0 10 8z" fill="#4C5F69" />
    <path d="M50 74Q74 62 64 40 58 28 44 28" fill="none" stroke="#6F8794" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="22" y="58" width="34" height="6" rx="2" fill="#4C5F69" />
    <g transform="rotate(-24 38 34)">
    <rect x="29" y="10" width="18" height="30" rx="3" fill="#D8E0E0" />
    <rect x="31" y="4" width="14" height="9" rx="2" fill="#4C5F69" />
    <rect x="29" y="28" width="18" height="5" fill="#E8C27A" />
    <rect x="33" y="40" width="10" height="12" rx="2" fill="#879FAB" />
    </g>
    <circle cx="62" cy="50" r="6" fill="#E8C27A" />
    <rect x="32" y="54" width="15" height="4" fill="#A9CBC6" />
  </>,
);

export const LaptopObject = object(
  <>
    <rect x="14" y="20" width="56" height="42" rx="5" fill="#4C5F69" />
    <rect x="19" y="25" width="46" height="32" rx="2" fill="#A9CBC6" />
    <path d="M33 50V38l7-6 7 6v12z" fill="#6C9C95" />
    <path d="M6 62h72l-4 12H10z" fill="#879FAB" />
    <rect x="34" y="64" width="16" height="4" rx="2" fill="#5C727E" />
  </>,
);

export const DevicesObject = object(
  <>
    <rect x="6" y="18" width="54" height="42" rx="5" fill="#4C5F69" />
    <rect x="11" y="23" width="44" height="32" rx="2" fill="#A9CBC6" />
    <path d="M17 31h20M17 38h14M17 45h18" fill="none" stroke="#6C9C95" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M1 60h62l-3 13q-1 3-4 3H8q-3 0-4-3z" fill="#879FAB" />
    <rect x="25" y="62" width="14" height="4" rx="2" fill="#5C727E" />
    <rect x="48" y="28" width="32" height="54" rx="6" fill="#38474F" />
    <rect x="52" y="34" width="24" height="39" rx="2.5" fill="#EDB765" />
    <circle cx="64" cy="49" r="6" fill="#F5ECD6" />
    <path d="M55 66q2-9 9-9t9 9z" fill="#F5ECD6" />
    <circle cx="64" cy="77.500" r="1.8" fill="#8FA0A6" />
  </>,
);

export const LetterObject = object(
  <>
    <rect x="6" y="28" width="72" height="52" rx="4" fill="#EADFC4" />
    <path d="M6 32 36 58h12L78 32v44q0 4-4 4H10q-4 0-4-4z" fill="#F5ECD6" />
    <path d="M8 28h68q3 2 1 4L46 58q-4 3-8 0L7 32q-2-2 1-4z" fill="#DCCDA8" />
    <circle cx="42" cy="56" r="11" fill="#B5505A" />
    <circle cx="42" cy="56" r="7.5" fill="#C9656D" />
    <path d="M39 56l2.5 2.5 4.500-5" fill="none" stroke="#F6DDD9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const LabelObject = object(
  <>
    <g transform="rotate(-14 42 46)">
    <path d="M12 40 28 24h46q4 0 4 4v32q0 4-4 4H28L12 48z" fill="#E5C58B" />
    <circle cx="26" cy="44" r="4.5" fill="#5B4630" />
    <path d="M40 36h28M40 44h28M40 52h16" fill="none" stroke="#94713F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
    <path d="M19 47Q0 58 8 70t24 8" fill="none" stroke="#B5505A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const NotebookObject = object(
  <>
    <rect x="14" y="14" width="50" height="68" rx="4" fill="#6F87A0" />
    <rect x="20" y="14" width="44" height="68" rx="3" fill="#F0E7CF" />
    <path d="M28 28h28M28 37h28M28 46h28M28 55h18" fill="none" stroke="#BDB192" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11 22h9" fill="none" stroke="#4C5F69" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11 33h9" fill="none" stroke="#4C5F69" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11 44h9" fill="none" stroke="#4C5F69" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11 55h9" fill="none" stroke="#4C5F69" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11 66h9" fill="none" stroke="#4C5F69" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11 77h9" fill="none" stroke="#4C5F69" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <g transform="rotate(28 66 54)">
    <rect x="61" y="26" width="10" height="40" fill="#EDB765" />
    <rect x="61" y="20" width="10" height="7" rx="2" fill="#C9656D" />
    <path d="M61 66h10l-5 12z" fill="#EADFC4" />
    </g>
  </>,
);

export const ClipboardObject = object(
  <>
    <rect x="13" y="10" width="58" height="72" rx="5" fill="#A56B47" />
    <rect x="19" y="18" width="46" height="58" rx="2" fill="#F5ECD6" />
    <rect x="30" y="5" width="24" height="12" rx="4" fill="#879FAB" />
    <path d="M26 30h32M26 38h32M26 46h20" fill="none" stroke="#A79C80" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="52" cy="62" r="8.5" fill="#B5505A" />
    <path d="M48.500 62l2.500 2.500 4.500-5" fill="none" stroke="#F6DDD9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const TableObject = object(
  <>
    <rect x="12" y="8" width="60" height="70" rx="4" fill="#F0E7CF" />
    <rect x="12" y="8" width="60" height="15" rx="4" fill="#7FA58F" />
    <path d="M12 38h60M12 52h60M12 65h60M32 23v55M52 23v55" fill="none" stroke="#B9AF93" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const ComputerObject = object(
  <>
    <rect x="8" y="12" width="68" height="54" rx="7" fill="#D3C7AB" />
    <rect x="15" y="19" width="54" height="38" rx="5" fill="#26403B" />
    <path d="M24 30l8 7-8 7" fill="none" stroke="#A9DDAA" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M38 45h14" fill="none" stroke="#A9DDAA" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="66" cy="61.5" r="2" fill="#B5505A" />
    <path d="M30 66h24l4 10H26z" fill="#B5A98A" />
    <rect x="16" y="75" width="52" height="7" rx="3" fill="#D3C7AB" />
  </>,
);

export const PageObject = object(
  <>
    <rect x="15" y="6" width="54" height="72" rx="4" fill="#F0E7CF" stroke="#B8AB86" strokeWidth="1.5" />
    <path d="M25 22h34M25 34h34M25 46h34M25 58h20" fill="none" stroke="#A79C80" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const SafeObject = object(
  <>
    <rect x="8" y="14" width="68" height="62" rx="6" fill="#6F8794" />
    <rect x="14" y="20" width="56" height="50" rx="4" fill="#879FAB" />
    <rect x="14" y="76" width="12" height="6" fill="#4C5F69" />
    <rect x="58" y="76" width="12" height="6" fill="#4C5F69" />
    <circle cx="38" cy="45" r="16" fill="#5C727E" />
    <circle cx="38" cy="45" r="11" fill="#D8E0E0" />
    <path d="M38 45V37" fill="none" stroke="#B5505A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M28 45h2M48 45h-2M38 55v-2" fill="none" stroke="#5C727E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M62 36v18" fill="none" stroke="#E8C27A" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const PictureObject = object(
  <>
    <rect x="8" y="14" width="68" height="60" rx="3" fill="#B98550" />
    <rect x="15" y="21" width="54" height="46" fill="#A9C6CF" />
    <circle cx="56" cy="33" r="6" fill="#F5E3AE" />
    <path d="M15 67V55l14-14 14 14 8-7 18 14v5z" fill="#6F9A78" />
    <path d="M15 67v-5q20-8 54 0v5z" fill="#4F7665" />
    <path d="M22 74h8l-5 8h-7zM54 74h8l4 8h-7z" fill="#8A5638" />
  </>,
);

export const PackageObject = object(
  <>
    <rect x="10" y="18" width="64" height="58" rx="5" fill="#B98550" />
    <rect x="10" y="18" width="64" height="14" rx="5" fill="#A06F40" />
    <rect x="37" y="18" width="10" height="58" fill="#E3BC7C" />
    <path d="M42 24v4M42 34v4M42 44v4" fill="none" stroke="#8A5638" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="35" y="52" width="14" height="14" rx="3" fill="#8A5638" />
  </>,
);

export const CardIndexObject = object(
  <>
    <rect x="14" y="12" width="46" height="34" rx="3" fill="#EADFC4" transform="rotate(-5 37 29)" />
    <rect x="18" y="18" width="46" height="30" rx="3" fill="#F5ECD6" />
    <path d="M24 26h16M24 33h12" stroke="#A79C80" strokeWidth="2.5" strokeLinecap="round" />
    <rect x="8" y="40" width="68" height="42" rx="5" fill="#8A5638" />
    <rect x="13" y="45" width="58" height="32" rx="3" fill="#B97C54" />
    <rect x="29" y="50" width="26" height="10" rx="2" fill="#F5ECD6" />
    <circle cx="42" cy="68" r="3.5" fill="#E8C27A" />
    <path d="m68 34 9 10" stroke="#5A3A2C" strokeWidth="6" strokeLinecap="round" />
    <circle cx="59" cy="24" r="12" fill="#A9CBC6" fillOpacity=".75" stroke="#4C5F69" strokeWidth="5" />
  </>,
);

export const CorkboardObject = object(
  <>
    <rect x="5" y="14" width="74" height="68" rx="5" fill="#8A5638" />
    <rect x="11" y="20" width="62" height="56" rx="2" fill="#C99A66" />
    <path d="M27 33 56 40 40 62" fill="none" stroke="#A5434F" strokeWidth="2.5" />
    <rect x="17" y="30" width="19" height="21" rx="1" fill="#F5ECD6" transform="rotate(-5 26 40)" />
    <rect x="21" y="34" width="11" height="10" fill="#A9CBC6" transform="rotate(-5 26 40)" />
    <rect x="49" y="28" width="18" height="16" rx="1" fill="#EDD98F" transform="rotate(6 58 36)" />
    <rect x="37" y="54" width="22" height="16" rx="1" fill="#F5ECD6" />
    <path d="M41 61h14M41 65h9" stroke="#A79C80" strokeWidth="2" strokeLinecap="round" />
    <circle cx="26" cy="31" r="3" fill="#A5434F" />
    <circle cx="58" cy="29" r="3" fill="#2F5D6B" />
    <circle cx="48" cy="54" r="3" fill="#A5434F" />
  </>,
);

export const ControlPanelObject = object(
  <>
    <path d="M30 28v-7q0-5 5-5h14q5 0 5 5v7" fill="none" stroke="#5A3A2C" strokeWidth="5" />
    <rect x="8" y="26" width="68" height="56" rx="7" fill="#A56B47" />
    <rect x="14" y="32" width="56" height="44" rx="4" fill="#EADFC4" />
    <path d="M26 39v30M42 39v30M58 39v30" stroke="#A79C80" strokeWidth="3" strokeLinecap="round" />
    <rect x="19" y="56" width="14" height="8" rx="2.5" fill="#B5505A" />
    <rect x="35" y="42" width="14" height="8" rx="2.5" fill="#6C9C95" />
    <rect x="51" y="50" width="14" height="8" rx="2.5" fill="#EDB765" />
  </>,
);

export const PenDriveObject = object(
  <>
    <g transform="rotate(-18 42 48)">
      <rect x="32" y="10" width="20" height="24" rx="2" fill="#D8E0E0" />
      <path d="M38 17v6M46 17v6" stroke="#6F8794" strokeWidth="4" />
      <rect x="26" y="32" width="32" height="48" rx="7" fill="#4C5F69" />
      <rect x="26" y="46" width="32" height="8" fill="#EDB765" />
      <circle cx="42" cy="69" r="4" fill="#A9CBC6" />
    </g>
  </>,
);

export const BlankPageObject = object(
  <>
    <path d="M15 10q0-4 4-4h34l16 16v52q0 4-4 4H19q-4 0-4-4z" fill="#F0E7CF" stroke="#B8AB86" strokeWidth="1.5" />
    <path d="M53 6l16 16H57q-4 0-4-4z" fill="#CFC3A0" />
  </>,
);

export const BadgeObject = object(
  <>
    <path d="m28 4 14 20L56 4" fill="none" stroke="#B5505A" strokeWidth="6" strokeLinejoin="round" />
    <rect x="12" y="22" width="60" height="58" rx="6" fill="#F0E7CF" />
    <rect x="34" y="27" width="16" height="5" rx="2.5" fill="#A79C80" />
    <rect x="20" y="39" width="20" height="23" rx="2" fill="#A9CBC6" />
    <circle cx="30" cy="47" r="4.5" fill="#4C5F69" />
    <path d="M22 62q0-9 8-9t8 9z" fill="#4C5F69" />
    <path d="M47 43h17M47 52h17M21 71h42" stroke="#A79C80" strokeWidth="3" strokeLinecap="round" />
  </>,
);

export const SpilledCupObject = object(
  <>
    <path d="M4 76q0-7 14-7h42q18 0 18 7 0 6-37 6T4 76z" fill="#8A5F42" />
    <path d="M46 44q0-16 12-16t11 17" fill="none" stroke="#A9C6BE" strokeWidth="6" />
    <path d="M30 42h38q8 0 8 9v15q0 9-8 9H30z" fill="#BBD4CB" />
    <ellipse cx="30" cy="58.500" rx="7" ry="16.500" fill="#A9C6BE" />
    <ellipse cx="30" cy="60" rx="4.500" ry="12.500" fill="#8A5F42" />
  </>,
);

export const SleepingCatObject = object(
  <>
    <path d="M618 706q-26-2-20-26 8-34 52-42 62-14 104 12 34 22 26 56z" fill="#C98B58" />
    <path d="M672 640q8 14 4 26M698 636q9 14 5 30M724 641q9 12 6 28" fill="none" stroke="#A96E42" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M590 706q-10-30 4-46l4-20 16 11q11-3 22 0l15-12 5 22q12 22-2 38-12 12-34 11-20 1-30-4z" fill="#DDA573" stroke="#B5764A" strokeWidth="2" />
    <path d="M600 650l2-6 8 6zM650 645l-2 8-7-5z" fill="#B5706A" />
    <path d="M606 676q6 5 12 0M632 676q6 5 12 0" fill="none" stroke="#5B3A2A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M622 683h7l-3.500 4z" fill="#9C5650" />
    <path d="M625.500 687v3M600 688l-14-2M601 692l-13 3M650 688l14-2M649 692l13 3" fill="none" stroke="#8A5B3E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M776 700q-40 16-98 6-20-4-14-12" fill="none" stroke="#B5764A" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M664 694l4 6" fill="none" stroke="#F0DCC0" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
  </>,
  "578 622 212 98",
);

export const SheetsObject = object(
  <>
    <rect x="22" y="12" width="48" height="60" rx="4" fill="#EADFC4" transform="rotate(8 46 42)" />
    <rect x="13" y="16" width="52" height="66" rx="4" fill="#F5ECD6" />
    <rect x="20" y="24" width="22" height="26" rx="2" fill="#A9CBC6" />
    <circle cx="31" cy="33" r="5.5" fill="#4C5F69" />
    <path d="M22 50q0-10 9-10t9 10z" fill="#4C5F69" />
    <path d="M47 28h11M47 36h11M20 58h38M20 66h20" stroke="#A79C80" strokeWidth="3" strokeLinecap="round" />
    <circle cx="57" cy="68" r="10" fill="#3D6B4C" />
    <path d="m52 68 4 4 7-8" fill="none" stroke="#F5ECD6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);

export const InterviewObject = object(
  <>
    <rect x="30" y="6" width="24" height="42" rx="12" fill="#8D9B98" />
    <path d="M30 24h24v6H30zM30 34h24v5H30z" fill="#5E6E6B" />
    <path d="M42 6v18h12v-6A12 12 0 0 0 42 6z" fill="#A9B7B3" />
    <path d="M21 32v5a21 21 0 0 0 42 0v-5" fill="none" stroke="#4C5F69" strokeWidth="5" strokeLinecap="round" />
    <path d="M42 58v14" stroke="#4C5F69" strokeWidth="6" />
    <rect x="22" y="71" width="40" height="11" rx="5" fill="#A8453F" />
    <circle cx="42" cy="76.5" r="2.5" fill="#F5ECD6" />
  </>,
);

export const RequestObject = object(
  <>
    <path d="M14 10h40l14 14v58H14z" fill="#F5ECD6" />
    <path d="M54 10v14h14z" fill="#D8CBA8" />
    <path d="M23 26h22M23 35h34M23 43h34M23 51h20" stroke="#A79C80" strokeWidth="3" strokeLinecap="round" />
    <rect x="44" y="70" width="32" height="9" rx="3" fill="#5A3A2C" />
    <path d="M52 70q3-9 1-16a7 7 0 1 1 14 0q-2 7 1 16z" fill="#A56B47" />
    <path d="M22 68h16" stroke="#A8453F" strokeWidth="4" strokeLinecap="round" />
  </>,
);

export const GlobeObject = object(
  <>
    <path d="M24 82h36l-6-9H30z" fill="#5A3A2C" />
    <path d="M42 66v9" stroke="#8A5638" strokeWidth="6" />
    <path d="M62 14a33 33 0 0 1-8 53" fill="none" stroke="#B98550" strokeWidth="4" strokeLinecap="round" />
    <circle cx="39" cy="37" r="27" fill="#7FB2B5" />
    <path d="M22 22q9-9 19-7-1 8-9 10t-6 9q-7 0-10-3 1-5 6-9zM44 33q9-4 16 1 4 9-5 14-5 8-10 4 1-7-4-10-2-6 3-9zM24 47q6-1 10 4t0 11q-9-3-13-10z" fill="#5E8A5F" />
    <path d="M27 17a24 24 0 0 0-10 14" fill="none" stroke="#D9ECEA" strokeWidth="4" strokeLinecap="round" />
  </>,
);

export const CabinetObject = object(
  <>
    <rect x="16" y="8" width="52" height="74" rx="4" fill="#6E8580" />
    <rect x="21" y="13" width="42" height="19" rx="2" fill="#8FA5A0" />
    <rect x="21" y="59" width="42" height="18" rx="2" fill="#8FA5A0" />
    <path d="M24 38h7l3-5h18l3 5h4v14H24z" fill="#F5ECD6" />
    <rect x="13" y="40" width="58" height="17" rx="2" fill="#A3B8B3" />
    <path d="M36 23h12M36 49h12M36 68h12" stroke="#3E4F4C" strokeWidth="4" strokeLinecap="round" />
  </>,
);

export const TracesObject = object(
  <>
    <rect x="10" y="20" width="64" height="62" rx="6" fill="#F5ECD6" />
    <path d="M10 26q0-6 6-6h52q6 0 6 6v8H10z" fill="#A8453F" />
    <path d="M26 13v13M58 13v13" stroke="#4C5F69" strokeWidth="5" strokeLinecap="round" />
    <ellipse cx="31" cy="50" rx="6" ry="9" fill="#5A3A2C" transform="rotate(-10 31 50)" />
    <circle cx="33" cy="65" r="4.5" fill="#5A3A2C" />
    <ellipse cx="54" cy="55" rx="6" ry="9" fill="#8A5638" transform="rotate(10 54 55)" />
    <circle cx="52" cy="70" r="4.5" fill="#8A5638" />
  </>,
);

export const ShredderObject = object(
  <>
    <path d="M24 8h36v30H24z" fill="#F5ECD6" />
    <path d="M31 17h22M31 25h16" stroke="#8A5638" strokeWidth="3" strokeLinecap="round" />
    <rect x="12" y="34" width="60" height="18" rx="5" fill="#4C5F69" />
    <path d="M20 39h44" stroke="#2C3A41" strokeWidth="4" strokeLinecap="round" />
    <circle cx="63" cy="46" r="2.500" fill="#E0A94F" />
    <path d="M22 52h6v24l-6 5zM31 52h6v30l-6-4zM40 52h6v22l-6 6zM49 52h6v29l-6-5zM58 52h5v21l-5 5z" fill="#F5ECD6" />
  </>,
);

export const CameraObject = object(
  <>
    <path d="M10 14h9v44h-9z" fill="#8FA5A0" />
    <path d="M19 40h14l8-10" fill="none" stroke="#6E8580" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M24 17 70 30l-6 23-46-13z" fill="#F5ECD6" />
    <path d="m66 28 9 3-7 25-9-3z" fill="#4C5F69" />
    <circle cx="67" cy="42" r="5" fill="#7FB2B5" />
    <circle cx="31" cy="28" r="3" fill="#C2414F" />
  </>,
);

export const MapObject = object(
  <>
    <path d="m8 22 22-8 24 8 22-8v52l-22 8-24-8-22 8z" fill="#F5ECD6" />
    <path d="M30 14v52M54 22v52" stroke="#C9B489" strokeWidth="2.500" />
    <path d="m8 52 22-9 24 9 22-10v24l-22 8-24-8-22 8z" fill="#A9CDD3" opacity=".75" />
    <path d="m14 40 16-10 20 14 20-16" fill="none" stroke="#B98550" strokeWidth="3" strokeDasharray="5 4" />
    <path d="M58 40c-2-7-9-10-9-17a9 9 0 0 1 18 0c0 7-7 10-9 17z" fill="#A8453F" />
    <circle cx="58" cy="23" r="3.500" fill="#F5ECD6" />
  </>,
);

export const CassetteObject = object(
  <>
    <rect x="8" y="22" width="68" height="46" rx="5" fill="#A8453F" />
    <rect x="15" y="28" width="54" height="22" rx="3" fill="#F5ECD6" />
    <path d="M21 33h42" stroke="#8A5638" strokeWidth="2.500" strokeLinecap="round" />
    <rect x="27" y="37" width="30" height="11" rx="5.500" fill="#4C5F69" />
    <circle cx="33" cy="42.500" r="3.500" fill="#F5ECD6" />
    <circle cx="51" cy="42.500" r="3.500" fill="#F5ECD6" />
    <path d="M24 68l4-10h28l4 10z" fill="#7E2F2B" />
  </>,
);

export const ScalesObject = object(
  <>
    <path d="M42 16v56" stroke="#8A5638" strokeWidth="5" strokeLinecap="round" />
    <path d="M28 76h28" stroke="#5A3A2C" strokeWidth="7" strokeLinecap="round" />
    <path d="M14 26h56" stroke="#B98550" strokeWidth="5" strokeLinecap="round" />
    <circle cx="42" cy="15" r="5" fill="#E0A94F" />
    <path d="m16 27-9 25h18zM68 27l-9 25h18z" fill="none" stroke="#8FA5A0" strokeWidth="2.500" />
    <path d="M5 52h22a11 9 0 0 1-22 0zM57 52h22a11 9 0 0 1-22 0z" fill="#7FB2B5" />
    <path d="M10 41h12v11H10zM62 38h12v14H62z" fill="#F5ECD6" />
  </>,
);
