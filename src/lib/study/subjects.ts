import { READING_TOPIC } from "../jamb/reading-text";
import type { Question } from "./types";

/** Names match the student records in the database, so results can be saved to accounts later. */
export const ENGLISH = "Use of English";

type Subject = {
  name: string;
  slug: string;
  /** In JAMB, Use of English has 60 questions and every other subject has 40. */
  questions: number;
  minutes: number;
  /** How many questions we have. A test checks it, so change it when you add questions. */
  inBank: number;
  topics: readonly string[];
  load: () => Promise<{ questions: Question[] }>;
};

const other = { questions: 40, minutes: 27 } as const;

export const subjects: readonly Subject[] = [
  {
    name: ENGLISH,
    slug: "use-of-english",
    inBank: 2045,
    questions: 60,
    minutes: 40,
    topics: [
      "Comprehension",
      "Synonyms",
      "Antonyms",
      "Concord",
      "Sentence structure",
      "Idioms and meaning",
      "Oral English",
      READING_TOPIC,
    ],
    load: () => import("./bank/english"),
  },
  {
    name: "Mathematics",
    slug: "mathematics",
    inBank: 653,
    ...other,
    topics: [
      "Number and numeration",
      "Indices and logarithms",
      "Algebra",
      "Sequences and series",
      "Geometry and mensuration",
      "Trigonometry",
      "Statistics and probability",
      "Calculus",
    ],
    load: () => import("./bank/mathematics"),
  },
  {
    name: "Physics",
    slug: "physics",
    inBank: 618,
    ...other,
    topics: [
      "Motion",
      "Forces and energy",
      "Heat and matter",
      "Waves and light",
      "Electricity",
      "Modern physics",
    ],
    load: () => import("./bank/physics"),
  },
  {
    name: "Chemistry",
    slug: "chemistry",
    inBank: 482,
    ...other,
    topics: [
      "Atomic structure",
      "Periodic table and bonding",
      "Moles and stoichiometry",
      "Gas laws",
      "Acids, bases and salts",
      "Organic chemistry",
      "Electrolysis and redox",
      "Energy, rates and equilibrium",
      "Metals and non-metals",
      "Separation, water and the environment",
    ],
    load: () => import("./bank/chemistry"),
  },
  {
    name: "Biology",
    slug: "biology",
    inBank: 860,
    ...other,
    topics: [
      "Cells",
      "Nutrition",
      "Transport and respiration",
      "Reproduction and growth",
      "Genetics and evolution",
      "Ecology",
      "Coordination and excretion",
      "Variety of organisms",
    ],
    load: () => import("./bank/biology"),
  },
  {
    name: "Economics",
    slug: "economics",
    inBank: 770,
    ...other,
    topics: [
      "Basic concepts",
      "Demand and supply",
      "Production and costs",
      "Markets and business",
      "Money and banking",
      "National income, tax and trade",
    ],
    load: () => import("./bank/economics"),
  },
  {
    name: "Government",
    slug: "government",
    inBank: 1481,
    ...other,
    topics: [
      "Basic concepts",
      "Systems of government",
      "Constitution and organs of government",
      "Pre-colonial and colonial Nigeria",
      "Nigeria since nationalism",
      "International relations",
    ],
    load: () => import("./bank/government"),
  },
  {
    name: "Literature in English",
    slug: "literature-in-english",
    inBank: 115,
    ...other,
    topics: ["Figures of speech", "Sound and rhythm", "Poetry", "Drama", "Prose", "Literary terms"],
    load: () => import("./bank/literature"),
  },
  {
    name: "Principles of Accounts",
    slug: "principles-of-accounts",
    inBank: 200,
    ...other,
    topics: [
      "Books of accounts and basic concepts",
      "Final accounts and control accounts",
      "Company and partnership accounts",
      "Branches, departments, clubs and manufacturing",
      "Government accounting",
    ],
    load: () => import("./bank/principles-of-accounts"),
  },
  {
    name: "Commerce",
    slug: "commerce",
    inBank: 269,
    ...other,
    topics: [
      "Introduction to commerce and production",
      "Business organisation",
      "Trade",
      "Finance, banking and the stock exchange",
      "Insurance, transport, warehousing and communication",
      "Marketing and advertising",
      "Management, law and computers",
    ],
    load: () => import("./bank/commerce"),
  },
  {
    name: "Christian Religious Studies",
    slug: "christian-religious-studies",
    inBank: 579,
    ...other,
    topics: [
      "Creation, the patriarchs and the Exodus",
      "Judges, Samuel and the kings",
      "The prophets",
      "The birth and ministry of Jesus",
      "The death and resurrection of Jesus",
      "The early church and Christian living",
    ],
    load: () => import("./bank/christian-religious-studies"),
  },
];

export const findSubject = (name: string) => subjects.find((subject) => subject.name === name);
export const findBySlug = (slug: string) => subjects.find((subject) => subject.slug === slug);

export type Bank = Record<string, Question[]>;

/** Downloads only the subjects a student needs, which keeps pages light on slow connections. */
export async function loadBank(names: readonly string[]): Promise<Bank> {
  const entries = await Promise.all(
    names.map(async (name) => [name, (await findSubject(name)?.load())?.questions ?? []] as const),
  );
  return Object.fromEntries(entries);
}
