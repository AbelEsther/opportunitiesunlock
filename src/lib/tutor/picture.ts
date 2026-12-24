import { z } from "zod";

/** The longest drawing we show. Bigger ones are slow on a phone, and too crowded to read. */
const MAX_SVG = 20_000;

/**
 * Checks a drawing the tutor wrote as SVG. It is only ever shown inside an <img>, where a browser runs no
 * scripts and loads nothing from elsewhere. This refuses such things as well, and returns null for them.
 */
export function cleanSvg(text: string): string | null {
  const svg = text
    .trim()
    .replace(/^```(?:svg|xml)?\s*|\s*```$/g, "")
    // A bare "&" would stop the whole drawing from showing.
    .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/gi, "&amp;");
  if (svg.length > MAX_SVG || !/^<svg\s[^>]*>/i.test(svg) || !/<\/svg>$/i.test(svg)) return null;
  if (
    /<(?!\/?(?:svg|g|defs|marker|path|line|rect|circle|ellipse|polyline|polygon|text|tspan)\b)/i.test(
      svg,
    )
  )
    return null;
  if (/\son\w+\s*=|href\s*=|style\s*=|(?:javascript|data):|url\((?!\s*['"]?#)/i.test(svg))
    return null;
  const top = /^<svg\s[^>]*>/i.exec(svg)?.[0] ?? "";
  if (!/\sviewBox\s*=/.test(top)) return null;
  // It fills the space it is given, whatever size the tutor wrote down.
  const start = top.replace(/\s(?:width|height|xmlns)\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");
  return start.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"') + svg.slice(top.length);
}

export type Picture = { title: string; alt: string; svg: string };

/** A drawing, "failed" for one we could not use, or null when there is none. It never spoils the answer. */
export const picture = z
  .unknown()
  .optional()
  .default(null)
  .transform((given): Picture | "failed" | null => {
    if (given === null || given === undefined || given === "") return null;
    const read = z
      .object({
        title: z.string().trim().min(1).max(200),
        alt: z.string().trim().min(1).max(1000),
        svg: z.string(),
      })
      .safeParse(given);
    const svg = read.success ? cleanSvg(read.data.svg) : null;
    return read.success && svg ? { ...read.data, svg } : "failed";
  });

export const pictureUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
