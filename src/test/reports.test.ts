import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { reports } from "@/lib/account/support";
import { toExcel, toPage } from "@/lib/report-files";

describe("reports", () => {
  it("starts every report without contact details", () => {
    const contact = Object.values(reports).flatMap(({ columns }) =>
      columns.filter((one) => /email|whatsapp|guardian/.test(one.key)),
    );
    expect(contact.length).toBeGreaterThan(0);
    expect(contact.every((one) => one.contact)).toBe(true);
  });
  it("writes names into Excel as text, never as formulas", () => {
    const file = unzipSync(
      toExcel([
        ["Name", "Score"],
        ["=1+1 <Ada> & Co", 80],
      ]),
    );
    const sheet = strFromU8(file["xl/worksheets/sheet1.xml"]!);
    expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;Ada&gt; &amp; Co');
    expect(sheet).toContain('<c r="B2"><v>80</v></c>');
    expect(sheet).not.toContain("<f>");
  });
  it("does not let a name add anything to the printed page", () => {
    const page = toPage(
      { title: "Report", facts: [], tables: [{ rows: [["<script>alert(1)</script>"]] }] },
      "/logo.jpg",
    );
    expect(page).not.toContain("<script>");
  });
});
