import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { AuthLayout } from "@/components/account/AuthLayout";
import { mentorWith } from "@/components/account/WithSchool";
import { Loading } from "@/components/study/StudyPage";
import { buttonClass } from "@/components/site/buttons";
import { useSessionUser } from "@/lib/account/session";
import { enterAs, kinds } from "@/lib/account/kind";
import { mentorTimes } from "@/lib/account/mentor-time";
import { site } from "@/lib/site";
export const Route = createFileRoute("/auth")({
  validateSearch: z.object({
    as: z.enum(kinds).optional().catch(undefined),
    apply: z.literal(true).optional().catch(undefined),
    with: z.enum(mentorWith).optional().catch(undefined),
    time: z.enum(mentorTimes).optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: `Continue to your account | ${site.name}` },
      { name: "description", content: "Continue after confirming your email or signing in." },
      { property: "og:title", content: `Your account | ${site.name}` },
      { property: "og:description", content: "Securely continue to your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Callback,
});
function Callback() {
  const user = useSessionUser();
  const { as, with: school, time, apply } = Route.useSearch();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const checking = useRef(false);
  useEffect(() => {
    if (!user || checking.current) return;
    checking.current = true;
    void enterAs(as).then((entry) => {
      if (entry.error !== undefined) return setError(entry.error);
      const to = apply ? "/become-a-mentor" : entry.to;
      return navigate({
        to,
        search: to === "/become-a-mentor" ? { with: school, time } : {},
        replace: true,
      });
    });
  }, [user, navigate, as, school, time, apply]);
  return (
    <AuthLayout title="Continue to your account">
      {!error && (user === undefined || user || checking.current) ? (
        <Loading />
      ) : (
        <div className="grid gap-4">
          <p role={error ? "alert" : undefined} className="text-lg">
            {error ||
              "Log in to continue. If you have just joined, open your email confirmation link first."}
          </p>
          <Link
            to="/login"
            search={apply ? { apply } : as && as !== "student" ? { as } : {}}
            className={buttonClass("cta")}
          >
            {site.loginLabel}
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
