import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { useSessionUser } from "@/lib/account/session";
import { planLinks, resourceLinks, site, type MenuLinks } from "@/lib/site";
import { cn } from "@/lib/utils";

import { AccountItems, AccountMenu } from "./AccountMenu";
import { buttonClass } from "./buttons";
import { DropMenu } from "./DropMenu";
import { Wordmark } from "./Logo";

const wideLink =
  "whitespace-nowrap rounded-full px-1 py-2 text-sm min-[1400px]:text-[0.9375rem] font-medium hover:bg-secondary";
const phoneLink = "block rounded-lg px-3 py-3 text-lg font-medium hover:bg-secondary";

/** The same kind of list inside the phone menu. */
function PhoneMenu({
  label,
  links,
  onChoose,
}: {
  label: string;
  links: MenuLinks;
  onChoose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className={`${phoneLink} flex w-full items-center justify-between text-left`}
      >
        {label}
        <ChevronDown
          className={`size-5 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <ul id={id} className="ml-3 border-l-2 pl-2">
          {links.map((item) => (
            <li key={item.to}>
              <Link to={item.to} onClick={onChoose} className={phoneLink}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function SiteHeader() {
  const user = useSessionUser();
  const [open, setOpen] = useState(false);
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
      <div className="mx-auto flex h-20 max-w-[84rem] items-center justify-between gap-2 px-4 sm:px-6">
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
          <DropMenu label={site.planLabel} links={planLinks} className={wideLink} />
          <Link to="/live-classes" className={wideLink}>
            {site.classesLabel}
          </Link>
          <Link to="/live-quizzes" className={wideLink}>
            {site.liveQuizzesLabel}
          </Link>
          <Link to="/study-tutor" className={wideLink}>
            {site.tutorLabel}
          </Link>
          <DropMenu label={site.resourcesLabel} links={resourceLinks} className={wideLink} />
          <a href="/#for-mentors" className={wideLink}>
            {site.mentorsLabel}
          </a>
          <Link to="/for-schools" className={wideLink}>
            {site.schoolsLabel}
          </Link>
          <Link to="/contact" className={wideLink}>
            {site.contactLabel}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <AccountMenu
            icon={false}
            className={buttonClass(
              user ? "cta" : "ghost",
              cn("min-h-11 whitespace-nowrap px-3 xl:px-1", user ? "xl:px-4" : "max-sm:hidden"),
            )}
          />
          {user ? null : (
            <Link
              to="/join"
              className={buttonClass("cta", "header-join min-h-11 whitespace-nowrap px-4")}
            >
              {site.joinLabel}
            </Link>
          )}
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
            <PhoneMenu label={site.planLabel} links={planLinks} onChoose={close} />
            <li>
              <Link to="/live-classes" onClick={close} className={phoneLink}>
                {site.classesLabel}
              </Link>
            </li>
            <li>
              <Link to="/live-quizzes" onClick={close} className={phoneLink}>
                {site.liveQuizzesLabel}
              </Link>
            </li>
            <li>
              <Link to="/study-tutor" onClick={close} className={phoneLink}>
                {site.tutorLabel}
              </Link>
            </li>
            <PhoneMenu label={site.resourcesLabel} links={resourceLinks} onChoose={close} />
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
            <li>
              <Link to="/contact" onClick={close} className={phoneLink}>
                {site.contactLabel}
              </Link>
            </li>
            <li className="mt-2 border-t pt-2 sm:hidden">
              <p className="px-3 pt-2 font-display text-xl font-bold">{site.accountLabel}</p>
              <ul>
                <AccountItems onChoose={close} className={`${phoneLink} w-full text-left`} />
              </ul>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
