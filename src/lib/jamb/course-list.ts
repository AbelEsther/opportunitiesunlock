import { jambSubjects } from "@/lib/account/details";

import type { CourseEntry } from "./courses";

/**
 * Read from JAMB's own online brochure (IBASS), one entry at a time, on 24 December 2026. The O'level lines are
 * in our own words. Check them all again when JAMB updates its brochure, and change `CHECKED`.
 *
 * Left out on purpose, because the brochure's wording is unclear: Economics at the University of Ibadan.
 */
const CHECKED = "2026-12-24";
/** The owner asked for these on this day, and puts them live herself when she publishes the site. */
const APPROVED = "Site owner, 24 December 2026";

const at = (university: string, id: number, school: string) => ({
  university,
  checked: CHECKED,
  approvedBy: APPROVED,
  source: {
    name: `JAMB brochure, ${university}`,
    url: `https://ibass.jamb.gov.ng/brochure-courses?id=${id}&school=${encodeURIComponent(school)}`,
  },
});
const lagos = at("University of Lagos", 494, "UNIVERSITY OF LAGOS, LAGOS STATE");
const ibadan = at("University of Ibadan", 392, "UNIVERSITY OF IBADAN, IBADAN, OYO STATE");
const nsukka = at(
  "University of Nigeria, Nsukka",
  805,
  "UNIVERSITY OF NIGERIA, NSUKKA, ENUGU STATE",
);
const ife = at(
  "Obafemi Awolowo University",
  620,
  "OBAFEMI AWOLOWO UNIVERSITY, ILE-IFE, OSUN STATE",
);
const benin = at("University of Benin", 101, "UNIVERSITY OF BENIN, BENIN CITY, EDO STATE");
const ilorin = at("University of Ilorin", 423, "UNIVERSITY OF ILORIN, ILORIN, KWARA STATE");

const ACCOUNTS = "Principles of Accounts";
const LITERATURE = "Literature in English";
/** Subjects that are plainly an Arts, a Social Science or a Science subject. The rest go in `unsure`. */
const arts = [
  LITERATURE,
  "History",
  "Christian Religious Studies",
  "Islamic Studies",
  "French",
  "Arabic",
  "Hausa",
  "Igbo",
  "Yoruba",
];
const social = ["Government", "Economics", "Geography"];
const science = ["Biology", "Chemistry", "Physics", "Mathematics", "Agricultural Science"];
const artsOrSocial = {
  words: "Arts or Social Science subjects",
  from: [...arts, ...social],
  unsure: ["Commerce", ACCOUNTS, "Fine Arts", "Music"],
};
const anySocial = {
  count: 1,
  words: "the other Social Science subjects",
  from: ["Government", "Geography"],
  unsure: ["Commerce", ACCOUNTS],
};

const health = {
  required: ["Biology", "Chemistry", "Physics"],
  choose: null,
  oLevel: "Five credits: English Language, Mathematics, Biology, Chemistry and Physics.",
  special: null,
};
const engineering = { required: ["Mathematics", "Physics", "Chemistry"], choose: null };

export const courseEntries: readonly CourseEntry[] = [
  { ...lagos, course: "Medicine and Surgery", ...health },
  { ...lagos, course: "Nursing Science", ...health },
  { ...lagos, course: "Pharmacy", ...health },
  {
    ...lagos,
    course: "Law",
    required: [],
    choose: {
      count: 3,
      words: "Arts or Social Science subjects",
      from: [...arts, ...social, "Commerce", ACCOUNTS],
      onlyOne: ["Economics", "Commerce", ACCOUNTS],
    },
    oLevel:
      "Five credits, including English Language, Mathematics and Literature in English. The other two are Arts or Social Science subjects, and one may be Principles of Accounts. Civic Education is not accepted.",
    special:
      "Only one of Economics, Commerce or Principles of Accounts counts. Music and Fine Arts are not accepted.",
  },
  {
    ...lagos,
    course: "Accounting",
    required: ["Mathematics", "Economics"],
    choose: { count: 1, from: [ACCOUNTS, "Geography", "Government", "Biology"] },
    oLevel:
      "Five credits, including English Language, Mathematics and Economics. The other two come from Geography, Further Mathematics, Accounting, Government, Business Management, Data Processing or Computer Studies, and Biology.",
    special: null,
  },
  {
    ...lagos,
    course: "Economics",
    required: ["Economics", "Mathematics"],
    choose: { count: 1, words: "any other subject", from: [...jambSubjects] },
    oLevel:
      "Five credits at one sitting, including English Language, Economics and Mathematics, and any other two.",
    special: null,
  },
  {
    ...lagos,
    ...engineering,
    course: "Civil Engineering",
    oLevel:
      "Five credits: English Language, Mathematics, Further Mathematics, Physics and Chemistry.",
    special: null,
  },

  { ...ibadan, course: "Medicine and Surgery", ...health },
  { ...ibadan, course: "Nursing Science", ...health },
  {
    ...ibadan,
    course: "Pharmacy",
    ...health,
    oLevel:
      "Five credits at one sitting: English Language, Mathematics, Physics, Chemistry and Biology.",
  },
  {
    ...ibadan,
    course: "Law",
    required: [],
    choose: {
      count: 3,
      words: "Arts, Social Science or Science subjects",
      from: [...arts, ...social, ...science],
      unsure: [
        ...artsOrSocial.unsure,
        "Computer Studies",
        "Home Economics",
        "Physical and Health Education",
      ],
    },
    oLevel:
      "Five subjects at one sitting, or six at two sittings, including English Language and Literature in English.",
    special: null,
  },
  {
    ...ibadan,
    ...engineering,
    course: "Civil Engineering",
    oLevel:
      "Five subjects at one sitting, or six at two sittings, including English Language, Physics, Chemistry and Mathematics. The rest come from Biology, Agricultural Science, Further Mathematics, Technical Drawing, Economics, Geography, Metal Work and Wood Work.",
    special: null,
  },
  {
    ...ibadan,
    ...engineering,
    course: "Computer Science",
    oLevel:
      "Five credits at one sitting, or six at two sittings, including English Language, Mathematics, Chemistry, Physics and one other Science subject. Agricultural Science does not count.",
    special: null,
  },

  { ...nsukka, course: "Medicine and Surgery", ...health },
  { ...nsukka, course: "Nursing Science", ...health },
  {
    ...nsukka,
    course: "Law",
    required: [LITERATURE],
    choose: { count: 2, ...artsOrSocial },
    oLevel:
      "Five credits in no more than two sittings, including English Language, Literature in English, and Mathematics or a Science subject that the university approves.",
    special: null,
  },
  {
    ...nsukka,
    course: "Accounting",
    required: ["Mathematics", "Economics"],
    choose: anySocial,
    oLevel: "Five credits, including English Language, Mathematics, Economics and any other two.",
    special: null,
  },

  { ...ife, course: "Medicine and Surgery", ...health },

  {
    ...benin,
    course: "Law",
    required: [],
    choose: { count: 3, ...artsOrSocial },
    oLevel: "Five credits, including English Language, Literature in English and Mathematics.",
    special: null,
  },
  {
    ...benin,
    course: "Accounting",
    required: ["Mathematics", "Economics"],
    choose: anySocial,
    oLevel:
      "Five credits, including English Language, Mathematics, Economics and two other relevant subjects.",
    special: null,
  },
  {
    ...benin,
    ...engineering,
    course: "Civil Engineering",
    oLevel:
      "Five credits: Physics, Chemistry, Mathematics, English Language and one Science subject.",
    special: null,
  },

  { ...ilorin, course: "Medicine and Surgery", ...health },
  { ...ilorin, course: "Nursing Science", ...health },
  {
    ...ilorin,
    course: "Law",
    required: [LITERATURE],
    choose: { count: 2, ...artsOrSocial },
    oLevel:
      "Five credits, including English Language, Literature in English and three other Arts or Social Science subjects.",
    special:
      "This is the course that the brochure lists as Common Law. Common and Islamic Law has its own entry there.",
  },
];
