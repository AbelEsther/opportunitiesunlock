import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { AdminTabs } from "@/components/admin/AdminTabs";
import { Inbox, Oversight } from "@/components/admin/Inbox";
import { RequestsDesk } from "@/components/admin/RequestsDesk";
import { Questions } from "@/components/admin/Questions";
import { Players } from "@/components/admin/Players";
import { Downloads } from "@/components/admin/Downloads";
import { FollowUps } from "@/components/admin/FollowUps";
import { NeedsSupport, Workload } from "@/components/admin/Support";
import { Impact } from "@/components/admin/Impact";
import { Activity } from "@/components/admin/Activity";
import { AdminOffers } from "@/components/admin/AdminOffers";
import { TwoFactorGate } from "@/components/account/TwoFactor";
import { ViewAs } from "@/components/admin/ViewAs";
import { Team } from "@/components/admin/Team";
import { useAdminAccess } from "@/lib/account/security";
import { Applications } from "@/components/admin/Applications";
import { People } from "@/components/admin/People";
import { TutorUse } from "@/components/admin/TutorUse";
import { CreateQuizHere } from "@/components/live/HostTools";
import { SetUpGame } from "@/components/games/SetUpGame";
import { Schools } from "@/components/admin/Schools";
import { Cases } from "@/components/admin/Cases";
import { ClassDesk } from "@/components/admin/ClassDesk";
import { Finished } from "@/components/admin/Finished";
import { openIn } from "@/components/site/Mailbox";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAdminData, type AdminData } from "@/lib/account/admin";
import {
  adminSections,
  caseTabs,
  classTabs,
  finishedTabs,
  itemTabs,
  logTabs,
  signUpKinds,
  signUpTabs,
  tabIn,
  type AdminSearch,
  type AdminSection,
} from "@/lib/account/admin-sections";
import { useWaiting } from "@/lib/account/admin-waiting";
import { useAccount } from "@/lib/account/use-account";
import { supabase } from "@/integrations/supabase/client";
import { site } from "@/lib/site";

const title = `Admin | ${site.name}`;
const description = `For ${site.name} administrators.`;

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (search: Record<string, unknown>): AdminSearch => {
    const section = adminSections.find((name) => name === search["section"]);
    const show = tabIn(section, search["show"]);
    const open = openIn(search["open"]);
    const kind = section === "applications" && signUpKinds.find((name) => name === search["kind"]);
    return {
      ...(section && section !== "overview" ? { section } : {}),
      ...(show ? { show } : {}),
      ...(open ? { open } : {}),
      ...(kind ? { kind } : {}),
    };
  },
  beforeLoad: async ({ context }) => {
    // Not has_role: that says no until two-factor is done, and this page is where they do it.
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.user.id)
      .eq("role", "admin");
    if (error || !data.length) throw redirect({ to: "/dashboard" });
  },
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
  component: AdminPage,
});

function AdminPage() {
  const account = useAccount();
  const admin = "admin" in account && account.admin;
  const access = useAdminAccess("email" in account);
  // Once there is a Super Admin, nothing loads until this login has passed two-factor.
  const locked = access.data?.owner_set === true && !access.data.two_factor_ok;
  const query = useAdminData(admin && !access.isPending && !locked);
  // The router keeps a value that `validateSearch` leaves out, such as a section that has been removed.
  const asked = Route.useSearch().section;
  const section = adminSections.find((name) => name === asked) ?? "overview";

  return (
    <StudyPage title="Admin">
      {account.status === "loading" ? (
        <Loading />
      ) : !admin ? (
        <div>
          <AdminOffers />
          <p className="text-lg">This page is only for administrators.</p>
          <Link to="/account" className={buttonClass("cta", "mt-6")}>
            Go to your account
          </Link>
        </div>
      ) : access.isPending ? (
        <Loading />
      ) : locked ? (
        <TwoFactorGate
          ok={false}
          why="Every administrator needs this. As well as your password, you will need a code from an app on your phone."
        >
          {null}
        </TwoFactorGate>
      ) : query.isError ? (
        <div>
          <p className="text-lg">We could not load the records. Check your connection.</p>
          <button
            type="button"
            className={buttonClass("cta", "mt-6")}
            onClick={() => void query.refetch()}
          >
            Try again
          </button>
        </div>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          <AdminOffers />
          <Sections
            data={query.data}
            section={section}
            who={"email" in account ? account.email : ""}
          />
        </>
      )}
    </StudyPage>
  );
}

function Sections({ data, section, who }: { data: AdminData; section: AdminSection; who: string }) {
  const { show: wanted, kind } = Route.useSearch();
  const waiting = useWaiting(true, who);
  const owner = useAdminAccess().data?.super === true;
  return (
    <>
      <AdminTabs section={section} owner={owner} waiting={waiting} />
      {section === "schedule" ? (
        <ClassDesk tab={classTabs.find((name) => name === wanted) ?? "form"} />
      ) : section === "quiz" ? (
        <CreateQuizHere />
      ) : section === "game" ? (
        <SetUpGame />
      ) : section === "applications" ? (
        <Applications
          data={data}
          tab={signUpTabs.find((name) => name === wanted) ?? "pending"}
          kind={signUpKinds.find((name) => name === kind)}
        />
      ) : section === "schools" ? (
        <Schools data={data} />
      ) : section === "tutor" ? (
        <TutorUse data={data} />
      ) : section === "messages" ? (
        <Cases tab={caseTabs.find((name) => name === wanted) ?? "new"} />
      ) : section === "reports" ? (
        <Finished tab={finishedTabs.find((name) => name === wanted) ?? "quizzes"} />
      ) : section === "requests" ? (
        <RequestsDesk who={who} />
      ) : section === "questions" ? (
        <Questions tab={itemTabs.find((name) => name === wanted) ?? "pending"} />
      ) : section === "players" ? (
        <Players />
      ) : section === "inbox" ? (
        <Inbox who={who} />
      ) : section === "chats" ? (
        <Oversight />
      ) : section === "team" ? (
        <Team />
      ) : section === "view" ? (
        <ViewAs />
      ) : section === "activity" ? (
        <Activity tab={logTabs.find((name) => name === wanted) ?? "log"} who={who} />
      ) : section === "support" ? (
        <NeedsSupport />
      ) : section === "workload" ? (
        <Workload data={data} />
      ) : section === "followups" ? (
        <FollowUps data={data} />
      ) : section === "downloads" ? (
        <Downloads data={data} />
      ) : section === "impact" || section === "partner" ? (
        <Impact key={section} data={data} partner={section === "partner"} />
      ) : (
        <People key={section} data={data} section={section} consent={waiting.consent} />
      )}
    </>
  );
}
