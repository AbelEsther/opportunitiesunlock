import { FileText, Search, X } from "lucide-react";
import { useState, type FormEvent } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Choice } from "@/components/study/Choice";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { addStudied, setLesson } from "@/lib/study/store";
import {
  checkSize,
  FILE_TYPES_TEXT,
  FileProblem,
  isPhoto,
  MAX_FILE_MB,
  pickSections,
  preparePhoto,
  readDocument,
} from "@/lib/tutor/files";
import { EXAMPLES, STYLES, type Section } from "@/lib/tutor/schema";
import { tutorSubjects, tutorTopics } from "@/lib/tutor/topics";
import { explainTopic, readPhoto } from "@/lib/tutor/tutor.functions";

import { attempt, TroubleNote, type Trouble } from "./problems";

const fieldClass = "mt-2 min-h-12 w-full rounded-xl border-2 border-input bg-background px-4";
const WHOLE_FILE = "The main ideas in my material";
type Material = { name: string; sections: Section[] };

export function StartLesson({
  subject: firstSubject,
  topic: firstTopic,
  onStarted,
}: {
  subject?: string | undefined;
  topic?: string | undefined;
  onStarted: () => void;
}) {
  const [upload, setUpload] = useState(false);
  const [subject, setSubject] = useState(firstSubject ?? tutorSubjects[0] ?? "");
  const [topic, setTopic] = useState(firstTopic ?? "");
  const [style, setStyle] = useState<(typeof STYLES)[number]>("Simple");
  const [example, setExample] = useState<(typeof EXAMPLES)[number]>("No theme");
  const [material, setMaterial] = useState<Material | null>(null);
  const [error, setError] = useState("");
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTrouble(null);
    if (upload && !material) return setError("Add a file or photo first.");
    const wanted = topic.trim() || (upload ? WHOLE_FILE : "");
    if (!wanted) return setError("Choose a topic, or type one.");
    setError("");
    setBusy(true);
    const own = upload ? material : null;
    const base = { subject, topic: wanted, style, example };
    const result = await attempt(() =>
      explainTopic({
        data: {
          ...base,
          material: own ? pickSections(own.sections, `${subject} ${wanted}`) : null,
        },
      }),
    );
    setBusy(false);
    if ("trouble" in result) return setTrouble(result.trouble);
    setLesson({
      ...base,
      id: crypto.randomUUID(),
      material: own,
      explanation: result.data,
      turns: [],
      quiz: null,
    });
    addStudied(subject, wanted === WHOLE_FILE && own ? own.name : wanted, new Date());
    onStarted();
  };

  return (
    <form onSubmit={(event) => void start(event)} className="grid max-w-3xl gap-10" noValidate>
      <fieldset>
        <legend className="font-display text-2xl font-bold">What do you want to study?</legend>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Choice type="radio" name="start" checked={!upload} onChange={() => setUpload(false)}>
            Choose a topic
          </Choice>
          <Choice type="radio" name="start" checked={upload} onChange={() => setUpload(true)}>
            Use my own material
          </Choice>
        </div>
      </fieldset>

      <div className="grid gap-6">
        <label className="font-semibold">
          Subject
          <select
            className={fieldClass}
            value={subject}
            onChange={(event) => {
              setSubject(event.target.value);
              if (!upload) setTopic("");
            }}
          >
            {tutorSubjects.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        {upload ? (
          <MaterialPicker material={material} onChange={setMaterial} />
        ) : (
          <TopicPicker subject={subject} topic={topic} onChange={setTopic} />
        )}
        {upload ? (
          <label className="font-semibold">
            What should the tutor explain?
            <input
              className={fieldClass}
              value={topic}
              maxLength={200}
              placeholder={WHOLE_FILE}
              onChange={(event) => setTopic(event.target.value)}
            />
          </label>
        ) : null}
      </div>

      <fieldset>
        <legend className="font-display text-2xl font-bold">How should it be explained?</legend>
        <div className="mt-4 flex flex-wrap gap-3">
          {STYLES.map((name) => (
            <Choice
              key={name}
              type="radio"
              name="style"
              checked={style === name}
              onChange={() => setStyle(name)}
            >
              {name}
            </Choice>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-display text-2xl font-bold">Use examples from</legend>
        <div className="mt-4 flex flex-wrap gap-3">
          {EXAMPLES.map((name) => (
            <Choice
              key={name}
              type="radio"
              name="example"
              checked={example === name}
              onChange={() => setExample(name)}
            >
              {name}
            </Choice>
          ))}
        </div>
      </fieldset>

      <div>
        <p role="alert" className="font-semibold text-destructive empty:hidden">
          {error}
        </p>
        <TroubleNote trouble={trouble} />
        <button
          type="submit"
          disabled={busy}
          className={buttonClass("cta", "mt-4 min-h-14 px-7 text-lg disabled:opacity-60")}
        >
          {busy ? "Preparing your lesson…" : "Explain it to me"}
        </button>
        <p role="status" className="mt-3 text-muted-foreground">
          {busy ? "This can take up to a minute. Keep this page open." : ""}
        </p>
      </div>
    </form>
  );
}

function TopicPicker({
  subject,
  topic,
  onChange,
}: {
  subject: string;
  topic: string;
  onChange: (topic: string) => void;
}) {
  const all = tutorTopics[subject] ?? [];
  const typed = topic.trim().toLowerCase();
  const chosen = all.some((name) => name.toLowerCase() === typed);
  const shown = chosen ? all : all.filter((name) => name.toLowerCase().includes(typed));
  return (
    <div>
      <label className="font-semibold">
        Topic
        <span className="relative mt-2 block">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            className="min-h-12 w-full rounded-xl border-2 border-input bg-background pl-12 pr-4 font-normal"
            placeholder="Search, or type any topic"
            value={topic}
            maxLength={200}
            onChange={(event) => onChange(event.target.value)}
          />
        </span>
      </label>
      {shown.length ? (
        <div className="mt-3 flex max-h-72 flex-wrap gap-2 overflow-y-auto rounded-xl bg-tint p-3">
          {shown.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name.toLowerCase() === typed}
              onClick={() => onChange(name)}
              className="min-h-11 rounded-lg bg-background px-3 font-medium hover:bg-secondary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {name}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-muted-foreground">
          This is not in our list, but you can still ask for it.
        </p>
      )}
      <p className="mt-3 text-muted-foreground">
        Check what you need to know in the{" "}
        <a
          href={site.syllabusUrl}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-primary underline underline-offset-4"
        >
          official JAMB syllabus
        </a>
        .
      </p>
    </div>
  );
}

function MaterialPicker({
  material,
  onChange,
}: {
  material: Material | null;
  onChange: (material: Material | null) => void;
}) {
  const [status, setStatus] = useState("");
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState("");
  const [trouble, setTrouble] = useState<Trouble | null>(null);

  const read = async (file: File) => {
    setProblem("");
    setTrouble(null);
    setStatus(`Reading ${file.name}…`);
    try {
      if (isPhoto(file)) {
        checkSize(file);
        const image = await preparePhoto(file);
        const result = await attempt(() => readPhoto({ data: { image } }));
        if ("trouble" in result) return setTrouble(result.trouble);
        if (!result.data.readable || result.data.text.trim().length < 20) {
          return setProblem(
            "We could not read study notes in this photo. Take it again in good light, straight above the page.",
          );
        }
        onChange({ name: file.name, sections: [{ label: "Photo", text: result.data.text }] });
      } else {
        onChange({ name: file.name, sections: await readDocument(file) });
      }
    } catch (error) {
      setProblem(
        error instanceof FileProblem ? error.message : "We could not read this file. Try another.",
      );
    } finally {
      setStatus("");
    }
  };

  return (
    <div>
      <p className="font-semibold">Your material</p>
      {material ? (
        <div className="mt-2 rounded-xl border-2 border-primary px-4 py-3">
          <div className="flex items-center gap-3">
            <FileText className="size-6 shrink-0 text-primary" aria-hidden="true" />
            <p className="min-w-0 flex-1 break-words font-medium">{material.name}</p>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 font-semibold hover:bg-secondary"
              onClick={() => onChange(null)}
            >
              <X className="size-5" aria-hidden="true" />
              Remove
            </button>
          </div>
          <details className="mt-1">
            <summary className="cursor-pointer py-2 font-semibold text-primary">
              Check what we read
            </summary>
            <div className="max-h-72 overflow-y-auto whitespace-pre-line break-words">
              {material.sections.map(({ label, text }) => (
                <div key={label} className="mb-4">
                  <strong>{label}</strong>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </details>
        </div>
      ) : (
        <label
          onDragOver={(event) => {
            // Without this, the browser opens the file in place of the page.
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            const file = event.dataTransfer.files[0];
            if (file && status === "") void read(file);
          }}
          className={cn(
            "mt-2 flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-input bg-tint px-4 py-6 text-center has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
            over && "border-primary bg-secondary",
          )}
        >
          <span className="font-semibold text-primary underline underline-offset-4">
            {status || "Choose a file or take a photo"}
          </span>
          <span className="text-muted-foreground">
            {FILE_TYPES_TEXT}, up to {MAX_FILE_MB} MB
          </span>
          <input
            type="file"
            className="sr-only"
            disabled={status !== ""}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void read(file);
            }}
          />
        </label>
      )}
      <p role="status" className="mt-2 font-medium empty:hidden">
        {status}
      </p>
      <p role="alert" className="mt-2 font-semibold text-destructive empty:hidden">
        {problem}
      </p>
      <TroubleNote trouble={trouble} />
      <p className="mt-3 text-muted-foreground">
        Add study material only. Do not add personal documents, such as an ID card, a result slip or
        anything with a password or PIN. Only the text is sent to the tutor, and it is kept on this
        device until you remove it. Reading a photo counts as one request.
      </p>
    </div>
  );
}
