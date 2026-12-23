import { Download, FileSpreadsheet } from "lucide-react";
import { useId, useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { readMentors, SHEET_TYPES, type MentorRow } from "@/lib/account/spreadsheet";

import { FormError } from "./fields";

/** Chooses and reads a spreadsheet. It stays on this device: only what the person sends later leaves it. */
export function SheetUpload({
  label,
  template,
  onRead,
}: {
  label: string;
  template: string;
  onRead: (rows: MentorRow[]) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const read = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      onRead(await readMentors(file));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not open this file.");
    }
    setBusy(false);
  };
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <label
          htmlFor={id}
          className={buttonClass(
            "outline",
            "cursor-pointer bg-background has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
          )}
        >
          <FileSpreadsheet className="size-5" aria-hidden="true" />
          {busy ? "Reading…" : label}
          <input
            id={id}
            type="file"
            accept={SHEET_TYPES}
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              void read(event.target.files?.[0]);
              // So that the same file can be chosen again after it is corrected.
              event.target.value = "";
            }}
          />
        </label>
        <a href={template} download className={buttonClass("ghost")}>
          <Download className="size-5" aria-hidden="true" />
          Get the template
        </a>
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}
