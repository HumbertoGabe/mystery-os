import type { ButtonHTMLAttributes, ReactNode } from "react";

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "title"> & {
  label: string;
};

export function IconButton({ label, className = "", ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-8 shrink-0 place-content-center rounded text-text-secondary enabled:hover:bg-elevated enabled:hover:text-text-primary disabled:opacity-35 aria-pressed:bg-elevated aria-pressed:text-accent ${className}`}
      {...props}
    />
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "quiet" | "danger";
};

const tones = {
  primary: "bg-accent text-background hover:bg-accent/85",
  quiet: "border border-border hover:bg-elevated",
  danger: "bg-danger text-background hover:bg-danger/85",
};

export function Button({ tone = "quiet", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`rounded px-3 py-1.5 text-sm font-medium disabled:opacity-40 aria-pressed:border-accent ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

export const inputStyle =
  "rounded border border-border bg-background px-2 py-1.5 text-sm text-text-primary select-text disabled:opacity-60";

/** Centered explanation for an empty or unavailable view. */
export function Message({ children }: { children: ReactNode }) {
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 p-6 text-center text-sm text-text-secondary">
      {children}
    </div>
  );
}
