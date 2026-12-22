import { useQuery } from "@tanstack/react-query";

import { loadBank } from "@/lib/study/subjects";

/** The questions for these subjects. `retry` lets a student on a weak connection try again. */
export function useBank(names: readonly string[]) {
  const query = useQuery({
    queryKey: ["question-bank", ...names],
    queryFn: () => loadBank(names),
    enabled: names.length > 0,
    staleTime: Infinity,
    networkMode: "always",
  });
  return { bank: query.data, failed: query.isError, retry: () => void query.refetch() };
}
