import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { resourceLinks, site } from "@/lib/site";

import { buttonClass } from "./buttons";
import { Wordmark } from "./Logo";

const wideLink = "whitespace-nowrap rounded-full px-2 py-2 text-[0.9375rem] font-medium hover:bg-secondary";
const phoneLink = "block rounded-lg px-3 py-3 text-lg font-medium hover:bg-secondary";

/** The Resources button and its list on wide screens. */
function ResourcesMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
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
        aria-controls="resources-menu"
        onClick={() => setOpen((value) => !value)}
        className={`${wideLink} inline-flex items-center gap-1`}
      >
        {site.resourcesLabel}
        <ChevronDown
          className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <ul
          id="resources-menu"
          className="absolute left-0 top-full mt-2 w-max min-w-64 rounded-2xl border bg-background p-2 shadow-lg"
        >
          {resourceLinks.map((item) => (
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
        </ul>
      ) : null}
    </div>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [resources, setResources] = useState(false);
  const close = () => setOpen(false);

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
        <Link
          to="/"
          className="shrink-0 rounded-md"
          aria-label={`${site.name} ${site.byline.toLowerCase()}, home`}
        >
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="hidden items-center xl:flex">
          <Link to="/" className={wideLink}>
            {site.homeLabel}
          </Link>
          <Link to="/practice" className={wideLink}>
            {site.practiceLabel}
          </Link>
          <Link to="/quizzes" className={wideLink}>
            {site.quizzesLabel}
          </Link>
          <Link to="/live-classes" className={wideLink}>
            {site.classesLabel}
          </Link>
          <Link to="/study-tutor" className={wideLink}>
            {site.tutorLabel}
          </Link>
          <ResourcesMenu />
          <a href="/#for-mentors" className={wideLink}>
            {site.mentorsLabel}
          </a>
          <Link to="/for-schools" className={wideLink}>
            {site.schoolsLabel}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className={buttonClass(
              "ghost",
              "hidden min-h-11 whitespace-nowrap px-3 sm:inline-flex xl:px-2",
            )}
          >
            {site.loginLabel}
          </Link>
          <Link
            to="/join"
            className={buttonClass("cta", "header-join min-h-11 whitespace-nowrap px-4 xl:px-5")}
          >
            {site.joinLabel}
          </Link>
          <button
            type="button"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground xl:hidden"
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
        <nav
          id="mobile-menu"
          aria-label="Main"
          className="max-h-[calc(100dvh-5rem)] overflow-y-auto border-t bg-background xl:hidden"
        >
          <ul className="mx-auto max-w-6xl px-4 pt-3 pb-24 sm:px-6">
            <li>
              <Link to="/" onClick={close} className={phoneLink}>
                {site.homeLabel}
              </Link>
            </li>
            <li>
              <Link to="/practice" onClick={close} className={phoneLink}>
                {site.practiceLabel}
              </Link>
            </li>
            <li>
              <Link to="/quizzes" onClick={close} className={phoneLink}>
                {site.quizzesLabel}
              </Link>
            </li>
            <li>
              <Link to="/live-classes" onClick={close} className={phoneLink}>
                {site.classesLabel}
              </Link>
            </li>
            <li>
              <Link to="/study-tutor" onClick={close} className={phoneLink}>
                {site.tutorLabel}
              </Link>
            </li>
            <li>
              <button
                type="button"
                aria-expanded={resources}
                aria-controls="mobile-resources"
                onClick={() => setResources((value) => !value)}
                className={`${phoneLink} flex w-full items-center justify-between text-left`}
              >
                {site.resourcesLabel}
                <ChevronDown
                  className={`size-5 transition-transform ${resources ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {resources ? (
                <ul id="mobile-resources" className="ml-3 border-l-2 pl-2">
                  {resourceLinks.map((item) => (
                    <li key={item.to}>
                      <Link to={item.to} onClick={close} className={phoneLink}>
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
            <li>
              <a href="/#for-mentors" onClick={close} className={phoneLink}>
                {site.mentorsLabel}
              </a>
            </li>
            <li>
              <Link to="/for-schools" onClick={close} className={phoneLink}>
                {site.schoolsLabel}
              </Link>
            </li>
            <li className="mt-2 border-t pt-2 sm:hidden">
              <Link to="/join" onClick={close} className={phoneLink}>
                {site.joinLabel}
              </Link>
              <Link to="/login" onClick={close} className={phoneLink}>
                {site.loginLabel}
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
