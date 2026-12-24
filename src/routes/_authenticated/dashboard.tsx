import { createFileRoute } from "@tanstack/react-router";
import { AccountDashboard } from "@/components/account/AccountDashboard";
import { openIn } from "@/components/site/Mailbox";
import { dashboardSections, type DashboardSection } from "@/lib/account/dashboard-sections";
import { site } from "@/lib/site";
export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { section?: DashboardSection; open?: string } => {
    const open = openIn(search["open"]);
    const section = dashboardSections.find((name) => name === search["section"]);
    return {
      ...(section && section !== "overview" ? { section } : {}),
      ...(open ? { open } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: `My dashboard | ${site.name}` },
      { name: "description", content: "Your subjects, mentor status and next steps." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: `My dashboard | ${site.name}` },
      { property: "og:description", content: "Your subjects, mentor status and next steps." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  return <AccountDashboard section={Route.useSearch().section ?? "overview"} />;
}
