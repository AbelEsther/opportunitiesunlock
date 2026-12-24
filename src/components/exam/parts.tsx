import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const linkClass = "font-semibold text-primary underline underline-offset-4";

/** Buttons that jump to each part of a long page. */
export const JumpTo = ({ parts }: { parts: readonly (readonly [id: string, name: string])[] }) => (
  <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2">
    {parts.map(([id, name]) => (
      <a
        key={id}
        href={`#${id}`}
        className="inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-4 text-base font-semibold hover:bg-secondary"
      >
        {name}
      </a>
    ))}
  </nav>
);

export function Part({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-6", className)}>
      <h2 id={`${id}-title`} className="text-3xl font-bold md:text-4xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export const Badge = ({ icon: Icon, className }: { icon: LucideIcon; className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "arch grid h-14 w-11 shrink-0 place-content-center bg-primary pt-1 text-primary-foreground",
      className,
    )}
  >
    <Icon className="size-6" />
  </span>
);

/** Things to do, each with its own small door. */
export function Todo({ items }: { items: readonly (readonly [LucideIcon, ReactNode])[] }) {
  return (
    <ul className="mt-6 grid gap-5">
      {items.map(([icon, text], index) => (
        <li key={index} className="flex items-center gap-4">
          <Badge icon={icon} />
          <span className="min-w-0">{text}</span>
        </li>
      ))}
    </ul>
  );
}
