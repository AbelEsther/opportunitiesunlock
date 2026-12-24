import { useAccount } from "./use-account";

/** Mentors and schools help students study. They have no study plan or readiness test of their own. */
export function useStaff(): "mentor" | "school" | null {
  const { status } = useAccount();
  return status === "mentor" || status === "school" ? status : null;
}

/** Pages that only make sense for someone who is studying. */
export const isStudentPage = (path: string) =>
  /^\/(study-plan|my-progress|readiness-test|get-started|weekly-quiz)(\/|$)/.test(path);
