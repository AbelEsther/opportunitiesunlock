import { createFileRoute, Link } from "@tanstack/react-router";

import { AdminOffers } from "@/components/admin/AdminOffers";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAdminAccess } from "@/lib/account/security";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const title = `Administrator invitation | ${site.name}`;
const description = "For people who have been invited to help run the site.";

export const Route = createFileRoute("/admin-invite")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <StudyPage title="Administrator invitation">
      <Body />
    </StudyPage>
  ),
});

function Body() {
  const account = useAccount();
  const access = useAdminAccess("email" in account);
  if (account.status === "signed-out")
    return (
      <div className="max-w-2xl text-lg">
        <p>
          Join or log in with the exact email that was invited. If you are new, choose Admin on the
          join page. Your invitation shows after you confirm your email.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/join" search={{ as: "school" }} className={buttonClass("cta")}>
            {site.joinLabel}
          </Link>
          <Link to="/login" search={{ as: "school" }} className={buttonClass("outline")}>
            {site.loginLabel}
          </Link>
        </div>
      </div>
    );
  if (account.status === "loading" || access.isPending) return <Loading />;
  if ("admin" in account && account.admin)
    return (
      <div className="text-lg">
        <p>You are an administrator.</p>
        <Link to="/admin" className={buttonClass("cta", "mt-6")}>
          Open the admin pages
        </Link>
      </div>
    );
  if (access.data?.invited_by || access.data?.can_claim) return <AdminOffers />;
  return (
    <p className="max-w-2xl text-lg">
      There is no invitation for{" "}
      {"email" in account ? <strong className="break-all">{account.email}</strong> : "this account"}
      . It may not be approved yet, or it may have run out. Ask the person who invited you.
    </p>
  );
}
