import { strToU8, zipSync } from "fflate";

import logo from "@/assets/logo.jpg.asset.json";
import { toCsv } from "@/lib/account/admin";
import { site } from "@/lib/site";

export type Cells = (string | number)[][];
const escape = (value: string | number) =>
  String(value)
    // Control characters would make the file unreadable.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function save(parts: BlobPart, type: string, name: string) {
  const address = URL.createObjectURL(new Blob([parts], { type }));
  const link = document.createElement("a");
  link.href = address;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(address), 10_000);
}
export const saveCsv = (rows: Cells, name: string) =>
  save(`\ufeff${toCsv(rows)}`, "text/csv", `${name}.csv`);

const letter = (index: number): string =>
  (index >= 26 ? letter(Math.floor(index / 26) - 1) : "") + String.fromCharCode(65 + (index % 26));
/** One plain sheet. Text goes in as text, so nothing in a name can run as a formula. */
export function toExcel(rows: Cells) {
  const sheet = rows
    .map(
      (row, y) =>
        `<row r="${y + 1}">${row
          .map((value, x) => {
            const at = `${letter(x)}${y + 1}`;
            return typeof value === "number"
              ? `<c r="${at}"><v>${value}</v></c>`
              : `<c r="${at}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
          })
          .join("")}</row>`,
    )
    .join("");
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const types = "http://schemas.openxmlformats.org/package/2006";
  const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const kind = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  return zipSync({
    "[Content_Types].xml": strToU8(
      `${xml}<Types xmlns="${types}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${kind}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${kind}.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `${xml}<Relationships xmlns="${types}/relationships"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `${xml}<workbook xmlns="${main}" xmlns:r="${office}"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `${xml}<Relationships xmlns="${types}/relationships"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      `${xml}<worksheet xmlns="${main}"><sheetData>${sheet}</sheetData></worksheet>`,
    ),
  });
}
export const saveExcel = (rows: Cells, name: string) =>
  save(
    toExcel(rows) as Uint8Array<ArrayBuffer>,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    `${name}.xlsx`,
  );

export type Sheet = {
  title: string;
  /** Under the title: the filters, the period and the date it was made. */
  facts: string[];
  tables: { heading?: string; head?: string[]; rows: Cells }[];
  notes?: string[];
  wide?: boolean;
};
export const toPage = (
  { title, facts, tables, notes = [], wide = false }: Sheet,
  picture: string,
) =>
  `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>${escape(title)}</title><style>
@page{size:A4 ${wide ? "landscape" : "portrait"};margin:12mm}
body{font:${wide ? 7 : 11}pt/1.35 Arial,sans-serif;color:#111;margin:0}
img{height:16mm;width:auto}h1{font-size:18pt;margin:4mm 0 1mm}h2{font-size:12pt;margin:6mm 0 2mm}p{margin:0 0 1mm}
table{border-collapse:collapse;width:100%;margin-top:3mm}thead{display:table-header-group}tr{break-inside:avoid}
th,td{border:1px solid #bbb;padding:1mm 1.5mm;text-align:left;vertical-align:top;overflow-wrap:break-word}th{background:#eee}
.notes{margin-top:5mm;color:#444}</style></head><body><img src="${escape(picture)}" alt="${escape(site.owner)}"><h1>${escape(title)}</h1>${facts
    .map((fact) => `<p>${escape(fact)}</p>`)
    .join("")}${tables
    .map(
      ({ heading, head, rows }) =>
        `${heading ? `<h2>${escape(heading)}</h2>` : ""}<table>${head ? `<thead><tr>${head.map((cell) => `<th>${escape(cell)}</th>`).join("")}</tr></thead>` : ""}<tbody>${rows
          .map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`,
    )
    .join(
      "",
    )}<div class="notes">${notes.map((note) => `<p>${escape(note)}</p>`).join("")}</div></body></html>`;

/** Opens the browser’s own print box, where the person chooses “Save as PDF”. */
export function printSheet(sheet: Sheet) {
  const frame = document.createElement("iframe");
  frame.title = sheet.title;
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  frame.srcdoc = toPage(sheet, new URL(logo.url, window.location.origin).href);
  frame.addEventListener("load", () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    // Long enough to finish choosing where to save it.
    window.setTimeout(() => frame.remove(), 5 * 60_000);
  });
  document.body.append(frame);
}
