import type { AppBadge } from "./badges.ts";

/** Whoever shows it must also carry the description, since this is hidden from screen readers. */
export function Badge({ badge, className = "" }: { badge: AppBadge; className?: string }) {
  return (
    <span
      // The count as key makes a change arrive with the animation again.
      key={badge.count}
      aria-hidden="true"
      className={`badge min-w-6 rounded-full px-1.5 text-center text-xs leading-6 font-bold ${
        badge.isNews ? "bg-stamp text-white" : "bg-bar-active text-bar-active-text"
      } ${className}`}
    >
      {Math.min(badge.count, 99)}
    </span>
  );
}
