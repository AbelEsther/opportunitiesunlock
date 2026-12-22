import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";

import { site } from "@/lib/site";

import { Logo } from "./Logo";

const linkClass = "rounded underline-offset-4 hover:underline";

export function SiteFooter() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.2fr_1fr] md:items-start">
        <div>
          <Logo />
          <p className="mt-4 max-w-md text-muted-foreground">
            {site.name}. {site.independence}
          </p>
        </div>
        <nav aria-label="Footer" className="md:justify-self-end">
          <ul className="grid gap-3 font-medium">
            <li>
              <Link to="/install" className={linkClass}>
                {site.installLabel}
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
