import { Link } from "@tanstack/react-router";

import { isMember } from "@/lib/account/messages";
import { useAccount } from "@/lib/account/use-account";

/** Opens a new message to us: in Messages for people with a dashboard, and on the Contact page for anyone else. */
export function MessageUs({ children = "Send us a message" }: { children?: string }) {
  const look = "font-semibold text-primary underline underline-offset-4";
  return isMember(useAccount()) ? (
    <Link to="/dashboard" search={{ section: "messages", open: "ask" }} className={look}>
      {children}
    </Link>
  ) : (
    <Link to="/contact" className={look}>
      {children}
    </Link>
  );
}
