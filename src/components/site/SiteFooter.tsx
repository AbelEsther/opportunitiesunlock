import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";

import { site } from "@/lib/site";

import { useStaff } from "@/lib/account/staff";

import { cn } from "@/lib/utils";

import { ContactLink } from "./ContactLink";
import { Logo, Wordmark } from "./Logo";
import { GameLink, StaffLink } from "./PlanMenu";

const linkClass = "rounded underline-offset-4 hover:underline";
const titleClass = "mb-4 font-display text-lg font-bold";

/** `beside` is for a page with a side menu, or one that may have. `menu`: it has one now, and the footer starts to the right of it. */
export function SiteFooter({ beside = false, menu = false }: { beside?: boolean; menu?: boolean }) {
  const staff = useStaff();
  return (
    <footer
      className={cn(
        "on-colour text-deep-foreground [--border:oklch(1_0_0/0.3)] [--muted-foreground:oklch(0.9_0.025_255)] [--primary:oklch(0.84_0.09_235)] print:hidden",
        beside
          ? "relative before:absolute before:-inset-x-[100vw] before:inset-y-0 before:-z-10 before:bg-deep"
          : "bg-deep",
        menu && "lg:before:-left-5 lg:before:rounded-tl-3xl",
      )}
    >
      <div
        className={cn(
          "mx-auto grid max-w-6xl gap-x-8 gap-y-6 pb-5 pt-10 max-sm:text-center sm:grid-cols-2 lg:items-start",
          beside
            ? "xl:grid-cols-[1.4fr_1fr_1fr_1fr]"
            : "px-4 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]",
        )}
      >
        {/* On phones everything is centred, with the logo first. The bigger letters stand on the same line as the headings beside them. */}
        <div className="max-sm:flex max-sm:flex-col max-sm:items-center sm:-mt-2">
          <Wordmark />
          <p className="mt-3 font-semibold">{site.tagline}</p>
          <p className="mt-4 max-w-md text-muted-foreground">{site.independence}</p>
          <Logo className="h-16 rounded-lg max-sm:order-first max-sm:mb-5 sm:mt-6 bg-white p-2 md:h-16" />
        </div>
        <nav aria-label="Explore">
          <h2 className={titleClass}>Explore</h2>
          <ul className="grid gap-3 font-medium">
            <li>
              <Link to="/" className={linkClass}>
                {site.homeLabel}
              </Link>
            </li>
            {staff ? null : (
              <li>
                <Link to="/practice" className={linkClass}>
                  {site.practiceLabel}
                </Link>
              </li>
            )}
            <li>
              {staff ? (
                <StaffLink staff={staff} className={linkClass} />
              ) : (
                <Link to="/study-plan" className={linkClass}>
                  {site.planLabel}
                </Link>
              )}
            </li>
            <li>
              <Link to="/live-classes" className={linkClass}>
                {site.classesLabel}
              </Link>
            </li>
            <li>
              <Link to="/live-quizzes" className={linkClass}>
                {site.liveQuizzesLabel}
              </Link>
            </li>
            {staff === "mentor" ? (
              <li>
                <GameLink className={linkClass} />
              </li>
            ) : null}
            {staff ? null : (
              <li>
                <Link to="/study-tutor" className={linkClass}>
                  {site.tutorLabel}
                </Link>
              </li>
            )}
            <li>
              <ContactLink className={linkClass} />
            </li>
          </ul>
        </nav>
        <nav aria-label={site.resourcesLabel}>
          <h2 className={titleClass}>{site.resourcesLabel}</h2>
          <ul className="grid gap-3 font-medium">
            <li>
              <Link to="/key-dates" className={linkClass}>
                {site.datesLabel}
              </Link>
            </li>
            <li>
              <Link to="/reading-text" className={linkClass}>
                JAMB 2027 reading text
              </Link>
            </li>
            <li>
              <Link to="/exam-day" className={linkClass}>
                Exam-day guide
              </Link>
            </li>
            <li>
              <Link to="/after-jamb" className={linkClass}>
                After JAMB
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Footer">
          <h2 className={titleClass}>Information</h2>
          <ul className="grid gap-3 font-medium">
            <li>
              <Link to="/install" className={linkClass}>
                {site.installLabel}
              </Link>
            </li>
            <li>
              <Link to="/for-schools" className={linkClass}>
                {site.schoolsLabel}
              </Link>
            </li>
            <li>
              <Link to="/privacy" className={linkClass}>
                Privacy
              </Link>
            </li>
            <li>
              <Link to="/terms" className={linkClass}>
                Terms
              </Link>
            </li>
            <li>
              <a
                href={site.syllabusUrl}
                target="_blank"
                rel="noreferrer"
                className={`${linkClass} inline-flex items-center gap-1.5`}
              >
                Official JAMB syllabus
                <ExternalLink className="size-4" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </nav>
        {/* On smaller screens the space at the sides keeps it clear of the round accessibility button. */}
        <p className="col-span-full border-t px-14 pt-4 text-center text-sm text-muted-foreground sm:text-base xl:px-0">
          <span className="inline-block">
            © {site.built} {site.owner}.
          </span>{" "}
          <span className="inline-block">
            Built by{" "}
            <a
              href={site.builder.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-deep-foreground underline underline-offset-4"
            >
              {site.builder.name}
              <span className="sr-only"> on LinkedIn (opens in a new tab)</span>
            </a>
          </span>
        </p>
      </div>
    </footer>
  );
}
