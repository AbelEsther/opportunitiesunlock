import { createFileRoute, Navigate } from "@tanstack/react-router";

import { Settings } from "@/components/account/Settings";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const title = `${site.settingsLabel} | ${site.name}`;
const description = "Your details, password and display choices.";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title },
      { name: "robots", content: "noindex" },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const account = useAccount();
  // Students and mentors have all of this on their dashboard. Schools and administrators do not.
  if (account.status === "student" || account.status === "mentor")
    return (
      <Navigate
        to="/dashboard"
        search={{ section: account.status === "student" ? "profile" : "details" }}
        replace
      />
    );
  return (
    <StudyPage title={site.settingsLabel}>
      {"email" in account ? (
        <Settings account={account} />
      ) : account.status === "unreachable" ? (
        <div>
          <p className="text-lg">We could not load your account. Check your connection.</p>
          <button type="button" className={buttonClass("cta", "mt-6")} onClick={account.retry}>
            Try again
          </button>
        </div>
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}
