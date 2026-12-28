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
