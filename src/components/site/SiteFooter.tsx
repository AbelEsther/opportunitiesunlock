import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";

import { site } from "@/lib/site";

import { Logo, Wordmark } from "./Logo";

const linkClass = "rounded underline-offset-4 hover:underline";

export function SiteFooter() {
  return (
    <footer className="border-t bg-background print:hidden">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-24 pt-12 sm:grid-cols-2 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] md:items-start">
        <div className="sm:col-span-2 md:col-span-1">
          <Wordmark />
          <p className="mt-3 font-semibold">{site.tagline}</p>
          <p className="mt-4 max-w-md text-muted-foreground">{site.independence}</p>
          <Logo className="mt-6 h-12 md:h-12" />
        </div>
        <nav aria-label="Guides">
          <ul className="grid gap-3 font-medium">
            <li>
              <Link to="/key-dates" className={linkClass}>
                Key dates
              </Link>
            </li>
            <li>
              <Link to="/reading-text" className={linkClass}>
                JAMB 2027 reading text
              </Link>
            </li>
            <li>
              <Link to="/course-checker" className={linkClass}>
                Course and subject checker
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
              <Link to="/contact" className={linkClass}>
                Contact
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
      </div>
    </footer>
  );
}
