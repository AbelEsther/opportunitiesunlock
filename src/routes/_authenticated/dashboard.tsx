import { createFileRoute } from "@tanstack/react-router";
import { AccountDashboard } from "@/components/account/AccountDashboard";
import { site } from "@/lib/site";
export const Route = createFileRoute("/_authenticated/dashboard")({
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
  component: AccountDashboard,
});
