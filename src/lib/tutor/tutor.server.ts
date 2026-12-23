import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

import { isApproved } from "@/lib/account/review";
import { DAILY_LIMIT, type Problem, type Reply } from "./schema";
import { nextUse, nigerianDay, readUse } from "./use";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
/**
 * An OpenAI model on purpose. Google's Gemini API terms do not allow it in apps that
 * under-18s are likely to use, and many of our students are under 18.
 */
const MODEL = "openai/gpt-6.1-terra";

type Prompt = { system: string; user: string };
type Account = { userId: string; supabase: SupabaseClient<Database> };

/**
 * Under-18s need recorded consent from a parent or guardian before using the tutor.
 * Administrators can use it too, to check what students see. They have the same daily limit.
 */
async function checkAccess({ userId, supabase }: Account): Promise<Problem | null> {
  const [student, profile] = await Promise.all([
    // Everything, because asking for review_status by name fails until review-sign-ups.sql is applied.
    supabase.from("students").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("suspended").eq("user_id", userId).maybeSingle(),
  ]);
  if (student.error || profile.error) throw student.error ?? profile.error;
  if (!profile.data) return "no_account";
  if (profile.data.suspended) return "suspended";
  const admin = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (admin.error) throw admin.error;
  if (admin.data) return null;
  if (!student.data) return "no_account";
  if (!isApproved(student.data)) return "review";
  return student.data.consent_status === "pending" ? "consent" : null;
}

/**
 * Counts today's requests in the account's app_metadata, which only the server can change.
 * Returns how many are left, or null if there are none.
 */
async function changeCount(userId: string, by: 1 | -1): Promise<number | null> {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error) throw error;
  const now = new Date();
  const old: unknown = data.user.app_metadata["tutor"];
  const used = readUse(old)?.days[nigerianDay(now)] ?? 0;
  if (by === 1 && used >= DAILY_LIMIT) return null;
  const next = Math.max(0, used + by);
  const saved = await supabaseAdmin.auth.admin.updateUserById(userId, {
    app_metadata: { tutor: nextUse(old, next, by, now) },
  });
  if (saved.error) throw saved.error;
  return DAILY_LIMIT - next;
}

type Asked<T> = { ok: true; data: T } | { ok: false; problem: Problem };

/** Sends one prompt and checks the reply. An answer in the wrong shape is never shown. */
export async function ask<T>(
  key: string,
  prompt: Prompt,
  schema: z.ZodType<T>,
  image?: string,
): Promise<Asked<T>> {
  const response = await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: prompt.system },
        {
          role: "user",
          content: image
            ? [
                { type: "text", text: prompt.user },
                { type: "image_url", image_url: { url: image } },
              ]
            : prompt.user,
        },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (response.status === 402) return { ok: false, problem: "credits" };
  if (response.status === 429) return { ok: false, problem: "busy" };
  if (!response.ok) {
    console.error(`[tutor] The AI gateway replied ${response.status}`);
    return { ok: false, problem: "failed" };
  }
  const body = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
  const content = body.choices?.[0]?.message?.content;
  let reply: unknown;
  try {
    reply = JSON.parse(String(content).replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    console.error("[tutor] The reply was not JSON");
    return { ok: false, problem: "failed" };
  }
  const status = (reply as { status?: unknown } | null)?.status;
  if (status === "support" || status === "off_topic") return { ok: false, problem: status };
  const checked = schema.safeParse(reply);
  if (!checked.success) {
    console.error("[tutor] The reply had the wrong shape");
    return { ok: false, problem: "failed" };
  }
  return { ok: true, data: checked.data };
}

/** Checks the account and the daily limit, asks, and gives the request back if it failed. */
export async function tutorRequest<T>(
  account: Account,
  prompt: Prompt,
  schema: z.ZodType<T>,
  image?: string,
): Promise<Reply<T>> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return { ok: false, problem: "not_ready" };
  const blocked = await checkAccess(account);
  if (blocked) return { ok: false, problem: blocked };
  const left = await changeCount(account.userId, 1);
  if (left === null) return { ok: false, problem: "limit" };
  let asked: Asked<T>;
  try {
    asked = await ask(key, prompt, schema, image);
  } catch (error) {
    console.error("[tutor] The request did not finish", error);
    asked = { ok: false, problem: "failed" };
  }
  if (asked.ok) return { ...asked, left };
  if (asked.problem !== "off_topic" && asked.problem !== "support") {
    await changeCount(account.userId, -1).catch(() => undefined);
  }
  return asked;
}

/** Keeps only references to sections that were really sent. */
export function realRefs<T extends { refs: string[]; from: string }>(
  reply: Reply<T>,
  sections: readonly { label: string }[],
): Reply<T> {
  if (!reply.ok) return reply;
  const labels = new Set(sections.map(({ label }) => label));
  const refs = [...new Set(reply.data.refs)].filter((ref) => labels.has(ref));
  const from = labels.size === 0 ? "general" : reply.data.from;
  return { ...reply, data: { ...reply.data, refs, from } };
}
