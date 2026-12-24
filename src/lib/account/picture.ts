import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

import { site } from "@/lib/site";
import { useAdminAccess } from "./security";
import { useAccount, type Account } from "./use-account";

/** `own` is false for the photo from a mentor’s application, which is there until they add another. */
export type Picture = {
  image: string | null;
  own: boolean;
  /** Only for administrators. Missing until docs/database/admin-names.sql is applied. */
  name?: string | null;
};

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

type Who = { name: string; role: string; logo: boolean };
/** The name and kind of account under the picture. Null before the account is finished. Never an email. */
export function whoIs(account: Account, named?: string | null, owner = false): Who | null {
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
    case "new": {
      if (!account.admin) return null;
      const role = owner ? "Super Admin" : "Administrator";
      return {
        // The Super Admin’s account stands for the whole organisation, unless they add another name.
        name: named ?? (owner ? site.owner : (account.mentor?.full_name ?? "")),
        role: account.mentor ? `${role} and mentor` : role,
        logo: owner,
      };
    }
    default:
      return null;
  }
}

/** Who is logged in, with their picture. */
export function useWho() {
  const account = useAccount();
  const admin = account.status === "new" && account.admin;
  const access = useAdminAccess(admin);
  const picture = usePicture(
    account.status === "loading" || !("email" in account) || (account.status === "new" && !admin)
      ? ""
      : account.email,
  );
  return {
    who: whoIs(account, picture.data?.name, access.data?.super === true),
    picture: picture.data,
    /** An administrator’s name comes a moment later. */
    ready: !admin || (!access.isPending && !picture.isPending),
  };
}
export const saveAdminName = (p_name: string) => call<null>("set_admin_name", { p_name });
