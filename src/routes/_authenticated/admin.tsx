import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { Impact } from "@/components/admin/Impact";
import { People } from "@/components/admin/People";
import { Schools } from "@/components/admin/Schools";
import { Reports } from "@/components/admin/Reports";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAdminData } from "@/lib/account/admin";
import { useAccount } from "@/lib/account/use-account";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { site } from "@/lib/site";

const title = `Admin | ${site.name}`;
const description = `For ${site.name} administrators.`;

export const Route = createFileRoute("/_authenticated/admin")({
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
  const [tab, setTab] = useState<"People" | "Schools" | "Reports" | "Impact">("People");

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
        <>
          <div className="mb-8 flex flex-wrap gap-3 print:hidden">
            <Link to="/live-classes/host" className={buttonClass("cta")}>
              Schedule a class
            </Link>
            <Link to="/live-quizzes/host" className={buttonClass("cta")}>
              Create a live quiz
            </Link>
          </div>
          <div
            className="mb-10 inline-flex max-w-full flex-wrap rounded-3xl border-2 border-foreground p-1 print:hidden"
            role="group"
            aria-label="Admin pages"
          >
            {(["People", "Schools", "Reports", "Impact"] as const).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={tab === name}
                onClick={() => setTab(name)}
                className={cn(
                  "min-h-11 rounded-full px-4 font-semibold sm:px-6",
                  tab === name && "bg-foreground text-background",
                )}
              >
                {name}
              </button>
            ))}
          </div>
          {tab === "People" ? (
            <People data={query.data} />
          ) : tab === "Schools" ? (
            <Schools data={query.data} />
          ) : tab === "Reports" ? (
            <Reports who={"email" in account ? account.email : ""} />
          ) : (
            <Impact data={query.data} />
          )}
        </>
      )}
    </StudyPage>
  );
}
