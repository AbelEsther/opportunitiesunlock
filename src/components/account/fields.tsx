import type { ComponentProps, ReactNode } from "react";

const fieldClass =
  "mt-2 min-h-12 w-full rounded-xl border-2 border-input bg-background px-4 font-normal";

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & ComponentProps<"input">) {
  return (
    <label className="block font-semibold">
      {label}
      {hint ? <span className="block font-normal text-muted-foreground">{hint}</span> : null}
      <input className={fieldClass} {...input} />
    </label>
  );
}

export function SelectField({
  label,
  children,
  ...select
}: { label: string; children: ReactNode } & ComponentProps<"select">) {
  return (
    <label className="block font-semibold">
      {label}
      <select className={fieldClass} {...select}>
        {children}
      </select>
    </label>
  );
}

export function FormError({ children }: { children: string }) {
  return (
    <p role="alert" className="font-semibold text-destructive empty:hidden">
      {children}
    </p>
  );
}
