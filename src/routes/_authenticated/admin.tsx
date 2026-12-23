import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { Impact } from "@/components/admin/Impact";
import { People } from "@/components/admin/People";
import { TutorUse } from "@/components/admin/TutorUse";
import { CreateQuizHere, ScheduleClassHere } from "@/components/live/HostTools";
import { TutorRoom } from "@/components/tutor/TutorRoom";
import { Schools } from "@/components/admin/Schools";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { Cases, useMessagesWaiting } from "@/components/admin/Cases";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAdminData, type AdminData } from "@/lib/account/admin";
import {
  adminSections,
  caseTabs,
  type AdminSearch,
  type AdminSection,
} from "@/lib/account/admin-sections";
import { useLive } from "@/lib/live/api";
import type { Report } from "@/lib/live/types";
import { useAccount } from "@/lib/account/use-account";
import { supabase } from "@/integrations/supabase/client";
import { site } from "@/lib/site";

const title = `Admin | ${site.name}`;
const description = `For ${site.name} administrators.`;

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (search: Record<string, unknown>): AdminSearch => {
    const section = adminSections.find((name) => name === search["section"]);
    const show = caseTabs.find((name) => name === search["show"]);
    return {
      ...(section && section !== "overview" ? { section } : {}),
      ...(show && (section === "messages" || section === "reports") ? { show } : {}),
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
  const section = Route.useSearch().section ?? "overview";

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
  const show = Route.useSearch().show ?? "new";
  const messages = useMessagesWaiting();
  const reports = useLive<Report[]>("list_reports", {}, { who, often: true });
  const waiting = {
    applications: data.mentors.filter(
      (row) => row.status === "pending" && !data.teachers.has(row.user_id),
    ).length,
    consent: data.students.filter((row) => row.consent_status === "pending").length,
    schools: data.schools.filter(({ status }) => status === "pending").length,
    messages,
    reports: reports.data?.length ?? 0,
  };
  return (
    <AdminMenu current={section} waiting={waiting}>
      {section === "schedule" ? (
        <ScheduleClassHere />
      ) : section === "quiz" ? (
        <CreateQuizHere />
      ) : section === "study-tutor" ? (
        <section>
          <h2 className="mb-6 text-3xl font-bold">{site.tutorLabel}</h2>
          <TutorRoom />
        </section>
      ) : section === "schools" ? (
        <Schools data={data} />
      ) : section === "tutor" ? (
        <TutorUse data={data} />
      ) : section === "messages" ? (
        <Cases key="message" source="message" tab={show} />
      ) : section === "reports" ? (
        <Cases key="report" source="report" tab={show} />
      ) : section === "impact" ? (
        <Impact data={data} />
      ) : (
        <People key={section} data={data} section={section} waiting={waiting} />
      )}
    </AdminMenu>
  );
}
