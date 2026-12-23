import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { Impact } from "@/components/admin/Impact";
import { Applications } from "@/components/admin/Applications";
import { People } from "@/components/admin/People";
import { TutorUse } from "@/components/admin/TutorUse";
import { CreateQuizHere } from "@/components/live/HostTools";
import { SetUpGame } from "@/components/games/SetUpGame";
import { Schools } from "@/components/admin/Schools";
import { Cases } from "@/components/admin/Cases";
import { ClassDesk } from "@/components/admin/ClassDesk";
import { Finished } from "@/components/admin/Finished";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAdminData, type AdminData } from "@/lib/account/admin";
import {
  adminSections,
  caseTabs,
  classTabs,
  finishedTabs,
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
    return {
      ...(section && section !== "overview" ? { section } : {}),
      ...(show ? { show } : {}),
    };
  },
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.rpc("has_role", {
      _user_id: context.user.id,
      _role: "admin",
    });
    if (error || !data) throw redirect({ to: "/dashboard" });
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
  const query = useAdminData(admin);
  // The router keeps a value that `validateSearch` leaves out, such as a section that has been removed.
  const asked = Route.useSearch().section;
  const section = adminSections.find((name) => name === asked) ?? "overview";

  return (
    <StudyPage title="Admin">
      {account.status === "loading" ? (
        <Loading />
      ) : !admin ? (
        <div>
          <p className="text-lg">This page is only for administrators.</p>
          <Link to="/account" className={buttonClass("cta", "mt-6")}>
            Go to your account
          </Link>
        </div>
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
        <Sections
          data={query.data}
          section={section}
          who={"email" in account ? account.email : ""}
        />
      )}
    </StudyPage>
  );
}

function Sections({ data, section, who }: { data: AdminData; section: AdminSection; who: string }) {
  const wanted = Route.useSearch().show;
  const waiting = useWaiting(true, who);
  return (
    <>
      {section === "schedule" ? (
        <ClassDesk tab={classTabs.find((name) => name === wanted) ?? "form"} />
      ) : section === "quiz" ? (
        <CreateQuizHere />
      ) : section === "game" ? (
        <SetUpGame />
      ) : section === "applications" ? (
        <Applications
          key={signUpTabs.find((name) => name === wanted) ?? "students"}
          data={data}
          tab={signUpTabs.find((name) => name === wanted) ?? "students"}
        />
      ) : section === "schools" ? (
        <Schools data={data} />
      ) : section === "tutor" ? (
        <TutorUse data={data} />
      ) : section === "messages" ? (
        <Cases tab={caseTabs.find((name) => name === wanted) ?? "new"} />
      ) : section === "reports" ? (
        <Finished tab={finishedTabs.find((name) => name === wanted) ?? "quizzes"} />
      ) : section === "impact" ? (
        <Impact data={data} />
      ) : (
        <People key={section} data={data} section={section} consent={waiting.consent} />
      )}
    </>
  );
}
