import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountTypes } from "@/components/account/AccountTypes";
import { StudyPage, Loading } from "@/components/study/StudyPage";
import { useSessionUser } from "@/lib/account/session";
import { buttonClass } from "@/components/site/buttons";
import { site } from "@/lib/site";
export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: `Your account | ${site.name}` },
      { name: "description", content: "Choose an account or open your dashboard." },
      { property: "og:title", content: `Your account | ${site.name}` },
      { property: "og:description", content: "Your student or mentor account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});
function AccountPage() {
  const user = useSessionUser();
  return (
    <StudyPage title="Your account">
      {user === undefined ? (
        <Loading />
      ) : user ? (
        <Link to="/dashboard" className={buttonClass("cta")}>
          {site.dashboardLabel}
        </Link>
      ) : (
        <AccountTypes />
      )}
    </StudyPage>
  );
}
