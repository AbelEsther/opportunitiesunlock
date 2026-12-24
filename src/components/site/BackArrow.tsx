import { useCanGoBack, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { useSessionUser } from "@/lib/account/session";

/** Where to go when there is no earlier page, for example after opening a link from a message. */
const above = (path: string, user: boolean) =>
  (["/game-room", "/live-classes", "/live-quizzes"] as const).find((part) =>
    path.startsWith(`${part}/`),
  ) ?? (user && path !== "/dashboard" && path !== "/admin" ? "/dashboard" : "/");

/** Goes back to the page the person was on before. */
export function BackArrow() {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const user = useSessionUser();
  const path = useRouterState({ select: ({ location }) => location.pathname });
  return (
    <button
      type="button"
      className="-ml-3 mb-3 inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold hover:bg-secondary print:hidden"
      onClick={() => {
        if (canGoBack) router.history.back();
        else void navigate({ to: above(path, Boolean(user)) });
      }}
    >
      <ArrowLeft className="size-5" aria-hidden="true" />
      Back
    </button>
  );
}
