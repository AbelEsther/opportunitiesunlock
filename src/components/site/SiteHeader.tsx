import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

import { navLinks, site } from "@/lib/site";

import { buttonClass } from "./buttons";
import { Logo } from "./Logo";

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b bg-background print:hidden">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-deep focus:px-4 focus:py-2 focus:text-deep-foreground"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link to="/" className="shrink-0 rounded-md" aria-label={`${site.shortName} home`}>
          <Logo eager />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => (
            <a
              key={item.hash}
              href={`/#${item.hash}`}
              className="rounded-full px-2.5 py-2 font-medium hover:bg-secondary xl:px-4"
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/practice"
            className="rounded-full px-2.5 py-2 font-medium hover:bg-secondary xl:px-4"
          >
            {site.practiceLabel}
          </Link>
          <Link
            to="/study-tutor"
            className="rounded-full px-2.5 py-2 font-medium hover:bg-secondary xl:px-4"
          >
            {site.tutorLabel}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/login" className={buttonClass("ghost", "hidden min-h-11 px-4 sm:inline-flex")}>
            {site.loginLabel}
          </Link>
          <Link to="/join" className={buttonClass("cta", "header-join min-h-11 px-4 sm:px-5")}>
            {site.joinLabel}
          </Link>
          <button
            type="button"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {open ? (
        <nav id="mobile-menu" aria-label="Main" className="border-t bg-background lg:hidden">
          <ul className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
            {navLinks.map((item) => (
              <li key={item.hash}>
                <a
                  href={`/#${item.hash}`}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-3 text-lg font-medium hover:bg-secondary"
                >
                  {item.label}
                </a>
              </li>
            ))}
            <li>
              <Link
                to="/practice"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-3 text-lg font-medium hover:bg-secondary"
              >
                {site.practiceLabel}
              </Link>
            </li>
            <li>
              <Link
                to="/study-tutor"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-3 text-lg font-medium hover:bg-secondary"
              >
                {site.tutorLabel}
              </Link>
            </li>
            <li className="mt-2 border-t pt-2 sm:hidden">
              <Link
                to="/join"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-3 text-lg font-medium hover:bg-secondary"
              >
                {site.joinLabel}
              </Link>
              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-3 text-lg font-medium hover:bg-secondary"
              >
                {site.loginLabel}
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
