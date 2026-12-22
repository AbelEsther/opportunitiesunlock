import { ExternalLink } from "lucide-react";

/** A link to JAMB or a university, clearly marked as leaving our site. */
export function OfficialLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
      <ExternalLink className="ml-1 inline size-4" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
