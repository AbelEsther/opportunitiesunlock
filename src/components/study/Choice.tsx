import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A radio button or tick box drawn as a large, easy-to-tap button. */
export function Choice({
  type,
  name,
  checked,
  disabled,
  onChange,
  children,
}: {
  type: "checkbox" | "radio";
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-center font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
        disabled ? (checked ? "" : "opacity-45") : "cursor-pointer",
        !checked && !disabled && "hover:bg-secondary",
      )}
    >
      <input
        type={type}
        name={name}
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      {children}
    </label>
  );
}
