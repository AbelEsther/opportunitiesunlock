import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

import type { Account } from "./use-account";

/** `own` is false for the photo from a mentor’s application, which is there until they add another. */
export type Picture = { image: string | null; own: boolean };

/** The person’s own picture, or their school’s logo. Null until docs/database/profile-pictures.sql is applied. */
export const usePicture = (who: string) =>
  useQuery({
    queryKey: ["account", "picture", who],
    enabled: who !== "",
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: async (): Promise<Picture | null> => {
      try {
        return await call<Picture>("my_picture");
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },
  });

export const savePicture = (p_image: string | null) => call<null>("set_my_picture", { p_image });

/** For a sign-up form. If only the picture fails, they still join, and can add it on My details. */
export const thenPicture =
  <T extends { error: unknown }>(image: string, join: () => PromiseLike<T>) =>
  async () => {
    const result = await join();
    if (!result.error && image) await savePicture(image).catch(() => undefined);
    return result;
  };

/** The name and kind of account under the picture. Null before the account is finished. */
export function whoIs(account: Account): { name: string; role: string; logo: boolean } | null {
  switch (account.status) {
    case "student":
      return { name: account.student.preferred_name, role: "Student", logo: false };
    case "mentor":
      return { name: account.mentor.full_name, role: "Mentor", logo: false };
    case "school": {
      const kind =
        (account.school as { kind?: string }).kind === "organisation" ? "Organisation" : "School";
      return {
        name: account.school.name,
        role: `${kind} admin${account.mentor ? " and mentor" : ""}`,
        logo: true,
      };
    }
    case "new":
      return account.admin
        ? {
            name: account.mentor?.full_name ?? account.email,
            role: account.mentor ? "Administrator and mentor" : "Administrator",
            logo: false,
          }
        : null;
    default:
      return null;
  }
}
