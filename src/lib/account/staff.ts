import { useAccount } from "./use-account";

export type Staff = "mentor" | "school" | "admin";
/**
 * Mentors, schools and administrators help students study. They have no practice, study plan or readiness
 * test of their own in the menus. An administrator who mentors gets a mentor’s menu.
 */
export function useStaff(): Staff | null {
  const account = useAccount();
  if (account.status === "new") return account.admin ? (account.mentor ? "mentor" : "admin") : null;
  return account.status === "mentor" || account.status === "school" ? account.status : null;
}

/** Pages that only make sense for someone who is studying. */
export const isStudentPage = (path: string) =>
  /^\/(study-plan|my-progress|my-notes|readiness-test|get-started|weekly-quiz|mock-exam)(\/|$)/.test(
    path,
  );
