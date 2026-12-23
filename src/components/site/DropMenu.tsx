import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import type { MenuLinks } from "@/lib/site";
import { cn } from "@/lib/utils";

/** A menu button that opens a short list of pages. */
export function DropMenu({
  label,
  links = [],
  children,
  className,
}: {
  label: ReactNode;
  links?: MenuLinks | readonly [];
  /** Other rows for the list. They call the function to close it. */
  children?: (close: () => void) => ReactNode;
  className: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  // Lines the list up with the right of the button when it would not fit on the screen otherwise.
  const [right, setRight] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const list = box.current?.querySelector("ul");
    const left = box.current?.getBoundingClientRect().left ?? 0;
    setRight(left + (list?.offsetWidth ?? 0) > document.documentElement.clientWidth - 8);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onLeave = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onLeave);
    document.addEventListener("focusin", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onLeave);
      document.removeEventListener("focusin", onLeave);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className={cn(className, "inline-flex items-center gap-0.5")}
      >
        {label}
        <ChevronDown
          className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <ul
          id={id}
          className={cn(
            "absolute top-full z-50 mt-2 w-max min-w-52 rounded-2xl border bg-background p-2 shadow-lg",
            right ? "right-0" : "left-0",
          )}
        >
          {links.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2.5 font-medium hover:bg-secondary"
              >
                {item.label}
              </Link>
            </li>
          ))}
          {children?.(() => setOpen(false))}
        </ul>
      ) : null}
    </div>
  );
}
