import type { ButtonHTMLAttributes, ComponentType, ReactNode } from "react";
import type { IconProps } from "./icons.tsx";

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "title"> & {
  label: string;
};

export function IconButton({ label, className = "", ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-8 shrink-0 place-content-center rounded-lg text-text-secondary enabled:hover:bg-elevated enabled:hover:text-text-primary disabled:opacity-35 aria-pressed:bg-elevated aria-pressed:text-accent ${className}`}
      {...props}
    />
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "quiet" | "danger";
};

const tones = {
  primary: "bg-accent text-on-accent hover:bg-accent/85",
  quiet: "border border-border hover:bg-elevated",
  danger: "bg-stamp text-white hover:bg-stamp/85",
};

export function Button({ tone = "quiet", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold disabled:opacity-40 aria-pressed:border-accent ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

/** On something that arrived and the player has not looked at. */
export const NewMark = ({ children }: { children: string }) => (
  <span className="new-mark shrink-0 rounded-full bg-stamp px-2 text-xs leading-5 font-bold text-white">
    {children}
  </span>
);

/** On messages that the player has not opened, which may be many. */
export const NewDot = () => (
  <span className="new-mark size-2.5 shrink-0 rounded-full bg-stamp ring-2 ring-white/70">
    <span className="sr-only">Novo para você</span>
  </span>
);

export const inputStyle =
  "rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm text-text-primary select-text disabled:opacity-60";

/** Centered explanation for an empty or unavailable view. */
export function Message(props: { children: ReactNode; art?: ComponentType<IconProps> }) {
  const { children, art: Art } = props;
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 p-6 text-center text-sm text-text-secondary">
      {Art && <Art className="h-20 w-auto max-w-44" />}
      {children}
    </div>
  );
}
