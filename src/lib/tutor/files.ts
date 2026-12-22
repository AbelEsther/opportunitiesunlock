import { MAX_MATERIAL, type Section } from "./schema";

export const MAX_FILE_MB = 10;
export const FILE_TYPES = ".pdf,.docx,.pptx,image/jpeg,image/png,image/webp";
export const FILE_TYPES_TEXT =
  "PDF, Word (.docx), PowerPoint (.pptx) or a photo (JPG, PNG or WebP)";

/** The message is written for the student. */
export class FileProblem extends Error {}

const UNREADABLE =
  "We could not read any text in this file. If it is a scan, take a clear photo of the page instead.";

const tidy = (text: string) =>
  text
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** A page with only a few stray characters, such as a page number, has not really been read. */
function checked(sections: Section[]) {
  const kept = sections
    .map(({ label, text }) => ({ label, text: tidy(text) }))
    .filter(({ text }) => text.length > 0);
  if (kept.reduce((sum, { text }) => sum + text.length, 0) < 40) throw new FileProblem(UNREADABLE);
  return kept;
}

async function readPdf(data: Uint8Array) {
  // The legacy build also runs on older phones.
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const file = await pdfjs.getDocument({ data }).promise;
  const sections: Section[] = [];
  for (let number = 1; number <= Math.min(file.numPages, 200); number += 1) {
    const { items } = await (await file.getPage(number)).getTextContent();
    const text = items
      .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
      .join("");
    sections.push({ label: `Page ${number}`, text });
  }
  return sections;
}

const paragraphs = (xml: string, tag: "w" | "a") => {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  return [...document.getElementsByTagName(`${tag}:p`)]
    .map((paragraph) =>
      [...paragraph.getElementsByTagName(`${tag}:t`)].map((run) => run.textContent).join(""),
    )
    .filter((text) => text.trim());
};

/** Word files do not store page numbers, so long ones are split into numbered parts. */
export function splitParts(lines: readonly string[], size = 1800): Section[] {
  const parts: string[] = [];
  let part = "";
  for (const line of lines) {
    if (part && part.length + line.length > size) {
      parts.push(part);
      part = "";
    }
    part += `${line}\n`;
  }
  if (part) parts.push(part);
  return parts.map((text, index) => ({ label: `Part ${index + 1}`, text }));
}

const numberIn = (name: string) => Number(/(\d+)\.xml$/.exec(name)?.[1] ?? 0);

async function readOffice(data: Uint8Array, kind: "docx" | "pptx") {
  const { unzipSync, strFromU8 } = await import("fflate");
  const wanted = kind === "docx" ? /^word\/document\.xml$/ : /^ppt\/slides\/slide\d+\.xml$/;
  let total = 0;
  const files = unzipSync(data, {
    filter: ({ name, originalSize }) => {
      if (!wanted.test(name)) return false;
      total += originalSize;
      if (total > 60_000_000) throw new FileProblem("This file is too big to open.");
      return true;
    },
  });
  if (kind === "docx") {
    const xml = files["word/document.xml"];
    return xml ? splitParts(paragraphs(strFromU8(xml), "w")) : [];
  }
  return Object.entries(files)
    .sort(([a], [b]) => numberIn(a) - numberIn(b))
    .map(([name, xml]) => ({
      label: `Slide ${numberIn(name)}`,
      text: paragraphs(strFromU8(xml), "a").join("\n"),
    }));
}

/** Shrinks a photo in the browser, which saves data and removes details such as location. */
export async function preparePhoto(file: Blob) {
  const picture = await createImageBitmap(file).catch(() => {
    throw new FileProblem("We could not open this photo. Try taking it again as a JPG.");
  });
  const scale = Math.min(1, 1800 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new FileProblem("This browser cannot open photos.");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export const isPhoto = (file: File) => /^image\/(jpeg|png|webp)$/.test(file.type);

export function checkSize(file: File) {
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new FileProblem(`This file is bigger than ${MAX_FILE_MB} MB. Choose a smaller one.`);
  }
}

/** Reads a document in the browser. The file itself never leaves the student's device. */
export async function readDocument(file: File): Promise<Section[]> {
  checkSize(file);
  const kind = /\.(pdf|docx|pptx)$/i.exec(file.name)?.[1]?.toLowerCase();
  if (!kind) throw new FileProblem(`We can read ${FILE_TYPES_TEXT}. This is a different type.`);
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    return checked(kind === "pdf" ? await readPdf(data) : await readOffice(data, kind as "docx"));
  } catch (error) {
    if (error instanceof FileProblem) throw error;
    throw new FileProblem(
      "We could not open this file. It may be damaged or locked with a password.",
    );
  }
}

const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);

/** Chooses the sections that match the question best, up to the most the tutor can take. */
export function pickSections(sections: readonly Section[], query: string) {
  const wanted = words(query);
  const ranked = sections
    .map((section, index) => {
      const found = words(`${section.label} ${section.text}`);
      return { section, index, score: [...wanted].filter((word) => found.has(word)).length };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index);
  const picked: { section: Section; index: number }[] = [];
  let room = MAX_MATERIAL;
  let partial = false;
  for (const { section, index } of ranked) {
    if (room < 200 || picked.length === 80) {
      partial = true;
      break;
    }
    const text = section.text.slice(0, room);
    partial ||= text.length < section.text.length;
    picked.push({ section: { ...section, text }, index });
    room -= text.length;
  }
  picked.sort((a, b) => a.index - b.index);
  return { sections: picked.map(({ section }) => section), partial };
}
