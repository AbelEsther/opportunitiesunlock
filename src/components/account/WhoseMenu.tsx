import { Link } from "@tanstack/react-router";

import { usePicture, whoIs } from "@/lib/account/picture";
import { useAccount } from "@/lib/account/use-account";

import { Face } from "./ProfilePicture";

/** The person’s picture, or their school’s logo, with the name under it. It opens My details. */
export function WhoseMenu() {
  const account = useAccount();
  const who = whoIs(account);
  const email = "email" in account ? account.email : "";
  const { data } = usePicture(who ? email : "");
  if (!who) return null;
  const inside =
    account.status === "student" ? "profile" : account.status === "mentor" ? "details" : null;
  const body = (
    <>
      <Face image={data?.image} name={who.name} logo={who.logo} />
      <span className="max-w-full [overflow-wrap:anywhere] font-display text-lg font-bold leading-tight">
        {who.name}
      </span>
      <span className="text-sm text-muted-foreground">{who.role}</span>
      <span className="sr-only">. Open your details</span>
    </>
  );
  const look =
    "mb-5 grid grid-cols-1 justify-items-center gap-1.5 rounded-xl px-2 py-2 text-center hover:bg-secondary";
  return inside ? (
    <Link to="/dashboard" search={{ section: inside }} activeProps={{}} className={look}>
      {body}
    </Link>
  ) : (
    <Link to="/settings" activeProps={{}} className={look}>
      {body}
    </Link>
  );
}
