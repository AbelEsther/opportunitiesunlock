import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthLayout } from "@/components/account/AuthLayout";
import { Loading } from "@/components/study/StudyPage";
import { buttonClass } from "@/components/site/buttons";
import { useSessionUser } from "@/lib/account/session";
import { site } from "@/lib/site";
export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { as?: string } => typeof search["as"] === "string" ? { as: search["as"] } : {},
  head: () => ({ meta: [{ title: `Continue to your account | ${site.name}` }, { name: "description", content: "Continue after confirming your email or signing in." }, { property: "og:title", content: `Your account | ${site.name}` }, { property: "og:description", content: "Securely continue to your account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Callback,
});
function Callback() {
  const user = useSessionUser();
  const mentor = Route.useSearch().as === "mentor";
  const navigate = useNavigate();
  useEffect(() => { if (user) void navigate({ to: mentor ? "/become-a-mentor" : "/dashboard", replace: true }); }, [user, navigate, mentor]);
  return <AuthLayout title="Continue to your account">{user === undefined || user ? <Loading /> : <div className="grid gap-4"><p>Log in to continue. If you have just joined, open your email confirmation link first.</p><Link to="/login" className={buttonClass("cta")}>{site.loginLabel}</Link></div>}</AuthLayout>;
}
