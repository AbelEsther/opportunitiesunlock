import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";

import { planLinks, site } from "@/lib/site";

import { Logo, Wordmark } from "./Logo";

const linkClass = "rounded underline-offset-4 hover:underline";
const titleClass = "mb-4 font-display text-lg font-bold";

export function SiteFooter() {
  return (
    <footer className="on-colour bg-deep text-deep-foreground [--border:oklch(1_0_0/0.3)] [--muted-foreground:oklch(0.9_0.025_255)] [--primary:oklch(0.84_0.09_235)] print:hidden">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-24 pt-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:items-start">
        <div>
          <h2 className={titleClass}>About {site.name}</h2>
          <Wordmark />
          <p className="mt-3 font-semibold">{site.tagline}</p>
          <p className="mt-4 max-w-md text-muted-foreground">{site.independence}</p>
          <Logo className="mt-6 h-16 rounded-lg bg-white p-2 md:h-16" />
        </div>
        <nav aria-label="Explore">
          <h2 className={titleClass}>Explore</h2>
          <ul className="grid gap-3 font-medium">
            <li>
              <Link to="/" className={linkClass}>
                {site.homeLabel}
              </Link>
            </li>
            <li>
              <Link to="/practice" className={linkClass}>
                {site.practiceLabel}
              </Link>
            </li>
            <li>
              <Link to="/study-plan" className={linkClass}>
                {site.planLabel}
              </Link>
              <ul className="mt-3 grid gap-3 border-l pl-3">
                {planLinks
                  .filter((item) => item.to !== "/study-plan")
                  .map((item) => (
                    <li key={item.to}>
                      <Link to={item.to} className={linkClass}>
                        {item.label}
                      </Link>
                    </li>
                  ))}
              </ul>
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
            <li>
              <Link to="/study-tutor" className={linkClass}>
                {site.tutorLabel}
              </Link>
            </li>
            <li>
              <a href="#footer-resources" className={linkClass}>
                {site.resourcesLabel}
              </a>
            </li>
            <li>
              <Link to="/" hash="for-mentors" className={linkClass}>
                {site.mentorsLabel}
              </Link>
            </li>
            <li>
              <Link to="/for-schools" className={linkClass}>
                {site.schoolsLabel}
              </Link>
            </li>
            <li>
              <Link to="/contact" className={linkClass}>
                {site.contactLabel}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label={site.resourcesLabel} id="footer-resources">
          <h2 className={titleClass}>{site.resourcesLabel}</h2>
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
