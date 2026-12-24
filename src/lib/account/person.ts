import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

/** docs/database/person-details.sql has the same rules. Only the person and administrators can read these. */
export const genders = [
  ["female", "Female"],
  ["male", "Male"],
  ["undisclosed", "Prefer not to say"],
] as const;
export const socialSites = [
  {
    site: "linkedin",
    name: "LinkedIn",
    example: "linkedin.com/in/your-name",
    at: /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/\S+$/i,
  },
  {
    site: "facebook",
    name: "Facebook",
    example: "facebook.com/your.name",
    at: /^https:\/\/([a-z]+\.)?(facebook|fb)\.com\/\S+$/i,
  },
  {
    site: "instagram",
    name: "Instagram",
    example: "instagram.com/yourname",
    at: /^https:\/\/(www\.)?instagram\.com\/\S+$/i,
  },
  {
    site: "twitter",
    name: "X (Twitter)",
    example: "x.com/yourname",
    at: /^https:\/\/((www|mobile)\.)?(twitter|x)\.com\/\S+$/i,
  },
] as const;
export type SocialSite = (typeof socialSites)[number]["site"];
export type Social = { site: SocialSite | ""; url: string };
export type Person = { age: string; gender: string; whatsapp: string; socials: Social[] };
export type SavedPerson = {
  age: number;
  age_on: string;
  gender: (typeof genders)[number][0];
  whatsapp: string | null;
  socials: { site: SocialSite; url: string }[];
};
export const nobody: Person = { age: "", gender: "", whatsapp: "", socials: [] };
export const toPerson = (saved: SavedPerson): Person => ({
  age: String(saved.age),
  gender: saved.gender,
  whatsapp: saved.whatsapp ?? "",
  socials: saved.socials,
});

export type PersonRules = {
  /** The youngest age that may use this form. */
  from: number;
  /** Students may not have a phone of their own. */
  whatsappOptional?: boolean;
};

/** Ready to send, or what to put right. */
export function readPerson(
  { age, gender, whatsapp, socials }: Person,
  { from, whatsappOptional = false }: PersonRules,
): { person: Record<string, unknown>; problem?: never } | { person?: never; problem: string } {
  const years = Number(age);
  if (!/^\d{1,3}$/.test(age.trim()) || years < 10 || years > 100)
    return { problem: "Enter your age in years." };
  if (years < from) return { problem: `You must be at least ${from} for this type of account.` };
  if (!genders.some(([value]) => value === gender)) return { problem: "Choose your gender." };
  const phone = whatsapp.replace(/[\s().-]/g, "");
  if (!phone && !whatsappOptional) return { problem: "Enter your WhatsApp number." };
  if (phone && !/^\+?\d{8,15}$/.test(phone))
    return { problem: "Check your WhatsApp number. For example, 0803 123 4567." };
  const ready: { site: string; url: string }[] = [];
  for (const { site, url } of socials) {
    const typed = url.trim();
    if (!site && !typed) continue;
    const place = socialSites.find((one) => one.site === site);
    if (!place) return { problem: "Choose which social media your link is for." };
    if (!typed) return { problem: `Add your ${place.name} link, or remove it.` };
    const full = `https://${typed.replace(/^https?:\/\//i, "")}`;
    if (!place.at.test(full) || /[<>"]/.test(full) || full.length > 200)
      return { problem: `Check your ${place.name} link. It looks like ${place.example}` };
    if (ready.some((one) => one.site === site))
      return { problem: `You have added ${place.name} twice.` };
    ready.push({ site: place.site, url: full });
  }
  return { person: { age: years, gender, whatsapp: phone || null, socials: ready } };
}

/** Quietly does nothing until the database part is there, so that people can still join. */
export async function savePerson(p: Record<string, unknown>) {
  try {
    await call<null>("save_my_details", { p });
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

/** For a form that sends its answers with `useAccountAction`. The details go first, because the age is checked. */
export const withPerson =
  <T extends { error: unknown }>(person: Record<string, unknown>, join: () => PromiseLike<T>) =>
  async () => {
    await savePerson(person);
    return join();
  };

const read = async (name: string, args?: Record<string, unknown>) => {
  try {
    return { on: true, saved: await call<SavedPerson | null>(name, args) };
  } catch (error) {
    if (isMissing(error)) return { on: false, saved: null };
    throw error;
  }
};
export const useMyPerson = () =>
  useQuery({
    queryKey: ["account", "person"],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => read("my_person_details"),
  });
export const usePersonOf = (id: string) =>
  useQuery({
    queryKey: ["admin", "person", id],
    enabled: id !== "",
    retry: false,
    staleTime: 60_000,
    queryFn: () => read("admin_person_details", { p_user: id }),
  });
