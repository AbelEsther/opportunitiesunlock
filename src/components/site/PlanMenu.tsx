import { Link } from "@tanstack/react-router";

import { useStaff, type Staff } from "@/lib/account/staff";
import { planLinks, site } from "@/lib/site";

import { DropMenu } from "./DropMenu";

/** "Study plan" in the menu. A mentor gets their students’ plans there, and other staff the Game room. */
export function PlanMenu({ className, open }: { className: string; open?: string }) {
  const staff = useStaff();
  return staff ? (
    <StaffLink staff={staff} className={className} />
  ) : (
    <DropMenu label={site.planLabel} links={planLinks} className={open ?? className} />
  );
}

export function StaffLink({
  staff,
  className,
  onClick,
}: {
  staff: Staff;
  className: string;
  onClick?: () => void;
}) {
  const click = onClick ? { onClick } : {};
  return staff === "mentor" ? (
    <Link
      to="/dashboard"
      search={{ section: "plans" }}
      activeProps={{}}
      className={className}
      {...click}
    >
      {site.studentPlansLabel}
    </Link>
  ) : (
    <Link to="/game-room" className={className} {...click}>
      {site.gamesLabel}
    </Link>
  );
}
