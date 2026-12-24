import type { PDFDocumentProxy } from "pdfjs-dist";

import { MAX_MATERIAL, type Section } from "./schema";

export const MAX_FILE_MB = 50;
export const FILE_TYPES_TEXT = "PDF, Word (.docx), PowerPoint (.pptx), a text file or a photo";

/** The message is written for the student. */
export class FileProblem extends Error {}

/** A PDF whose pages are pictures, such as a scan. The tutor can read a few pages of it, as it reads photos. */
export class ScannedPdf extends Error {
  constructor(
    readonly pages: number,
    /** Page numbers start at 1. */
    readonly picture: (page: number) => Promise<string>,
  ) {
    super("SCANNED_PDF");
  }
}
/** Each page is one request to the tutor. */
export const MAX_SCAN_PAGES = 5;

const UNREADABLE =
  "We could not read any text in this file. If its pages are pictures, save it as a PDF and add that, or take a clear photo of the page.";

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
  if (letters(kept) < 40) throw new FileProblem(UNREADABLE);
  return kept;
}
const letters = (sections: Section[]) =>
  sections.reduce((sum, { text }) => sum + tidy(text).length, 0);

/** Draws one page as a photo. */
async function drawPage(file: PDFDocumentProxy, number: number) {
  const page = await file.getPage(number);
  const { width, height } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: 1800 / Math.max(width, height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  page.cleanup();
  return canvas.toDataURL("image/jpeg", 0.82);
}

async function readPdf(data: Uint8Array) {
  // The legacy build also runs on older phones.
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  // Some scanners save pictures in ways that need the small programs in public/pdf.
  const file = await pdfjs.getDocument({ data, wasmUrl: `${window.location.origin}/pdf/` }).promise;
  const sections: Section[] = [];
  for (let number = 1; number <= Math.min(file.numPages, 200); number += 1) {
    const { items } = await (await file.getPage(number)).getTextContent();
    const text = items
      .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
      .join("");
    sections.push({ label: `Page ${number}`, text });
  }
  // Scanned pages often have a stray page number or an app’s name on them, and nothing else.
  if (letters(sections) < Math.max(40, sections.length * 25))
    throw new ScannedPdf(file.numPages, (number) => drawPage(file, number));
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

export const isPhoto = (file: File) =>
  file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);

type Kind = "pdf" | "docx" | "pptx" | "text";
/**
 * Goes by what is inside. Phones often leave the ending off a file’s name, and the file chooser is not
 * limited to some types, because several phones then grey out files that are fine.
 */
async function kindOf(data: Uint8Array, name: string): Promise<Kind> {
  const starts = (...bytes: number[]) => bytes.every((byte, index) => data[index] === byte);
  // “%PDF” can come after a few stray characters.
  const top = new TextDecoder("latin1").decode(data.subarray(0, 1024));
  if (top.includes("%PDF-")) return "pdf";
  if (starts(0x50, 0x4b)) {
    const { unzipSync } = await import("fflate");
    let found: Kind | null = null;
    unzipSync(data, {
      filter: ({ name: inside }) => {
        if (inside === "word/document.xml") found = "docx";
        if (inside.startsWith("ppt/slides/")) found = "pptx";
        return false;
      },
    });
    if (found) return found;
  }
  if (starts(0xd0, 0xcf, 0x11, 0xe0))
    throw new FileProblem(
      "This is an older Word or PowerPoint file, or it is locked with a password. Open it, choose Save as, and save it as .docx, .pptx or PDF without a password.",
    );
  if (/\.(txt|md|csv)$/i.test(name) && !data.subarray(0, 4096).includes(0)) return "text";
  throw new FileProblem(`We can read ${FILE_TYPES_TEXT}. This is a different type.`);
}

export function checkSize(file: File) {
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new FileProblem(`This file is bigger than ${MAX_FILE_MB} MB. Choose a smaller one.`);
  }
}

/** Reads a document in the browser. The file itself never leaves the student's device. */
export async function readDocument(file: File): Promise<Section[]> {
  checkSize(file);
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    const kind = await kindOf(data, file.name);
    return checked(
      kind === "pdf"
        ? await readPdf(data)
        : kind === "text"
          ? splitParts(new TextDecoder().decode(data).split("\n"))
          : await readOffice(data, kind),
    );
  } catch (error) {
    if (error instanceof FileProblem || error instanceof ScannedPdf) throw error;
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
