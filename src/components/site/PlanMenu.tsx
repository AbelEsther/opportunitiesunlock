import { Link } from "@tanstack/react-router";

import { useStaff, type Staff } from "@/lib/account/staff";
import { planLinks, site } from "@/lib/site";

import { DropMenu } from "./DropMenu";

/** "Study plan" in the menu. A mentor gets their students’ plans there, and has the Game room after Live quizzes. Other staff get the Game room. */
export function PlanMenu({
  className,
  open,
  active,
}: {
  className: string;
  open?: string;
  active?: string;
}) {
  const staff = useStaff();
  return staff ? (
    <StaffLink staff={staff} className={className} active={active} />
  ) : (
    <DropMenu label={site.planLabel} links={planLinks} className={open ?? className} />
  );
}

/** The Game room, where staff set up competitions. `active` is how it looks on the page itself. */
export const GameLink = ({
  className,
  active,
  onClick,
}: {
  className: string;
  active?: string | undefined;
  onClick?: () => void;
}) => (
  <Link
    to="/game-room"
    className={className}
    {...(active ? { activeProps: { className: active } } : {})}
    {...(onClick ? { onClick } : {})}
  >
    {site.gamesLabel}
  </Link>
);

export function StaffLink({
  staff,
  className,
  active,
  onClick,
}: {
  staff: Staff;
  className: string;
  active?: string | undefined;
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
    <GameLink className={className} active={active} {...click} />
  );
}
