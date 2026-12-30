import type { ReactNode } from "react";

export type IconProps = { className?: string };

function icon(children: ReactNode) {
  return function Icon({ className = "size-4" }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        {children}
      </svg>
    );
  };
}

export const BrandIcon = icon(
  <>
    <path d="M5 16.5a8 8 0 1 1 14 0" />
    <path d="M8.5 18a4.5 4.5 0 1 1 7 0" />
    <path d="M12 12.5V20" />
  </>,
);
export const MinimizeIcon = icon(<path d="M6 17h12" />);
export const SplitIcon = icon(<path d="M4.500 5.500h15v13h-15zM12 5.500v13" />);
export const MaximizeIcon = icon(<path d="M5 9V5h4M19 15v4h-4M15 5h4v4M9 19H5v-4" />);
export const RestoreIcon = icon(<path d="M9 5v4H5M15 19v-4h4M19 9h-4V5M5 15h4v4" />);
export const CloseIcon = icon(<path d="m7 7 10 10M17 7 7 17" />);
export const TextIcon = icon(
  <>
    <path d="M6 3.5h8.5L19 8v12.5H6z" />
    <path d="M9.5 11h6M9.5 14h6M9.5 17h3.5" />
  </>,
);
export const WindowsIcon = icon(
  <>
    <path d="M8 8V4.5h12.5V15H17" />
    <path d="M3.5 8.5H16v11H3.5zM3.5 12H16" />
  </>,
);
export const FileIcon = icon(<path d="M6 3.5h8.5L19 8v12.5H6zM14 3.5V8.5h5" />);
export const FolderIcon = icon(<path d="M3.5 19V5h6l2 2.5h9V19z" />);
export const FolderSearchIcon = icon(
  <>
    <path d="M12 19H3.5V5h6l2 2.5h9V11" />
    <circle cx="16.5" cy="15.5" r="2.8" />
    <path d="m18.6 17.6 2.4 2.4" />
  </>,
);
export const ImageIcon = icon(
  <>
    <path d="M4 5h16v14H4z" />
    <path d="m4 16 4.5-4.5 4 4L15 13l5 5" />
    <circle cx="15.5" cy="9" r="1.2" />
  </>,
);
export const TableIcon = icon(<path d="M4 5h16v14H4zM4 9.7h16M4 14.3h16M10 5v14" />);
export const NoteIcon = icon(
  <>
    <path d="M12 20.5H5v-17h13V10" />
    <path d="M8.5 8h6M8.5 12h3" />
    <path d="m14.5 20.5.6-2.8 5-5 2.2 2.2-5 5z" />
  </>,
);
export const TrashIcon = icon(
  <path d="M4.5 7h15M9.5 7V4h5v3M6.5 7l1 13.5h9l1-13.5M10 11v5.5M14 11v5.5" />,
);
export const InfoIcon = icon(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.8v.1" />
  </>,
);
export const ComputerIcon = icon(<path d="M3.5 5h17v11h-17zM9 20h6M12 16v4" />);
export const DeviceIcon = icon(<path d="M5 13.5 7.5 5h9l2.5 8.5V19H5zM5 13.5h14M15.5 16.3h.1" />);
export const BackIcon = icon(<path d="M19 12H5.5M11 6l-6 6 6 6" />);
export const ForwardIcon = icon(<path d="M5 12h13.5M13 6l6 6-6 6" />);
export const UpIcon = icon(<path d="M12 19V5.5M6 11l6-6 6 6" />);
export const ListIcon = icon(<path d="M4 6.5h16M4 12h16M4 17.5h16" />);
export const GridIcon = icon(<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" />);
export const HiddenIcon = icon(
  <>
    <path d="M3 12s3.2-5.5 9-5.5S21 12 21 12s-3.2 5.5-9 5.5S3 12 3 12z" />
    <circle cx="12" cy="12" r="2.4" />
  </>,
);
export const NewFolderIcon = icon(<path d="M12 19H3.5V5h6l2 2.5h9V11M17.5 14v6M14.5 17h6" />);
export const CaseIcon = icon(<path d="M4 8h16v11.5H4zM9 8V4.5h6V8M4 13h16M12 11.5v3" />);
export const LockIcon = icon(
  <path d="M6 10.5h12v9.5H6zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14v2.5" />,
);
export const EvidenceIcon = icon(
  <>
    <path d="M4.5 9.5V20h15V9.5L16 4H8z" />
    <path d="M4.5 9.5h15M9 14.5l2.2 2.2L15.5 12.5" />
  </>,
);
export const MetadataIcon = icon(
  <>
    <path d="M4 4.5h8l8 8-7.5 7.5-8.5-8.5z" />
    <circle cx="8.5" cy="9" r="1.2" />
  </>,
);
export const ReportIcon = icon(
  <>
    <path d="M5.5 3.5h13v17h-13z" />
    <path d="M9 8h6M9 11.5h6M9 16.5c1.5-2 2.5 1.5 6-.5" />
  </>,
);
export const MailIcon = icon(<path d="M3.5 6h17v12.5h-17zM3.5 7l8.5 6.5L20.5 7" />);
export const ChatIcon = icon(<path d="M4 5h16v11h-8.5L7 20v-4H4zM8 9h8M8 12h5" />);
export const HashIcon = icon(<path d="M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h15.5M4 15h15.5" />);
export const HexIcon = icon(
  <path d="M12 3.5 19.5 8v8L12 20.5 4.5 16V8zM9 9.5v5M9 12h6M15 9.5v5" />,
);
export const DecoderIcon = icon(
  <path d="M4 7h9M10 4l3 3-3 3M20 17h-9M14 14l-3 3 3 3M17 7h3M4 17h3" />,
);
export const TerminalIcon = icon(<path d="M3.5 5h17v14h-17zM7 9.5l3 2.5-3 2.5M12.5 15H17" />);
export const SettingsIcon = icon(
  <>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </>,
);
export const HelpIcon = icon(
  <>
    <path d="M9 9.2a3 3 0 1 1 4.4 2.7c-.9.5-1.4 1.1-1.4 2.1" />
    <path d="M12 17.5v.1" />
  </>,
);
export const PinIcon = icon(<path d="M9 4h6l-1 6 3.5 3.500h-11L10 10zM12 13.500V20" />);
export const DeskIcon = icon(<path d="M3.500 8.500h17M5.500 8.500V19M18.500 8.500V19M12 8.500v5h6.500" />);
export const SearchIcon = icon(
  <>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="m15 15 5 5" />
  </>,
);
export const OpenLockIcon = icon(
  <path d="M6 10.5h12v9.5H6zM8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2M12 14v2.5" />,
);
export const PhoneIcon = icon(<path d="M7.5 3.5h9v17h-9zM11 17.8h2" />);
export const UsbIcon = icon(<path d="M9 3.5h6V9H9zM7.5 9h9v11.5h-9zM12 13v3.5" />);

export const HandsetIcon = icon(
  <path d="M7 4H4.500C4.500 13 11 19.500 20 19.500V17l-4-2-2 2c-3-1.500-5.500-4-7-7l2-2z" />,
);
export const PersonIcon = icon(
  <>
    <circle cx="12" cy="8.500" r="3.700" />
    <path d="M4.500 20c.7-4 3.600-6 7.500-6s6.800 2 7.500 6" />
  </>,
);
export const HistoryIcon = icon(
  <path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500M12 8v4.500l3 2" />,
);

export const SeenIcon = icon(<path d="m5 12.500 4.500 4.500L19 7.500" />);
export const SpeakerIcon = icon(
  <path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11" />,
);
export const MutedIcon = icon(
  <path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5" />,
);
