import { generated, near, past, show, type Template, written } from "./make";
import pastPapers from "./past/chemistry.json";
import why from "./past/why/chemistry.json";

const compounds = [
  ["H₂O", 18],
  ["CO₂", 44],
  ["NaOH", 40],
  ["CaCO₃", 100],
  ["NH₃", 17],
  ["H₂SO₄", 98],
  ["CH₄", 16],
  ["NaCl", 58.5],
] as const;

const templates: Template[] = [
  {
    topic: "Atomic structure",
    kind: "neutrons",
    make: ({ pick }) => {
      const [name, z, a] = pick([
        ["sodium", 11, 23],
        ["chlorine", 17, 35],
        ["aluminium", 13, 27],
        ["phosphorus", 15, 31],
        ["potassium", 19, 39],
        ["iron", 26, 56],
        ["fluorine", 9, 19],
        ["argon", 18, 40],
      ] as const);
      return {
        prompt: `An atom of ${name} has atomic number ${z} and mass number ${a}. How many neutrons does it have?`,
        ...near(a - z, [z, a, a + z]),
        why: `Neutrons = mass number − atomic number = ${a} − ${z} = ${a - z}.`,
      };
    },
  },
  {
    topic: "Moles and stoichiometry",
    kind: "moles",
    make: ({ pick }) => {
      const [formula, molar] = pick(compounds);
      const n = pick([0.5, 2, 3, 0.25, 4]);
      return {
        prompt: `How many moles are in ${show(molar * n)} g of ${formula}? (Molar mass = ${molar} g/mol)`,
        ...near(n, [n * 2, n / 2, n + 1], " mol"),
        why: `Moles = mass ÷ molar mass = ${show(molar * n)} ÷ ${molar} = ${n}.`,
      };
    },
  },
  {
    topic: "Moles and stoichiometry",
    kind: "gas-volume",
    make: ({ pick, int }) => {
      const gas = pick(["oxygen", "hydrogen", "nitrogen", "carbon dioxide"]);
      const n = int(1, 8) / 2;
      return {
        prompt: `What volume does ${n} mol of ${gas} occupy at s.t.p.? (Molar volume = 22.4 dm³)`,
        ...near(n * 22.4, [n * 44.8, n * 11.2, 22.4 + n], " dm³"),
        why: `Volume = moles × 22.4 = ${n} × 22.4 = ${show(n * 22.4)} dm³.`,
      };
    },
  },
  {
    topic: "Moles and stoichiometry",
    kind: "concentration",
    make: ({ pick }) => {
      const n = pick([0.1, 0.2, 0.5, 1, 2]);
      const v = pick([0.25, 0.5, 2, 4]);
      return {
        prompt: `${n} mol of a salt is dissolved to make ${v} dm³ of solution. Find the concentration.`,
        ...near(n / v, [n * v, v / n, n + v], " mol/dm³"),
        why: `Concentration = moles ÷ volume = ${n} ÷ ${v} = ${show(n / v)} mol/dm³.`,
      };
    },
  },
  {
    topic: "Gas laws",
    kind: "boyle",
    make: ({ int, pick }) => {
      const [p, v] = [int(1, 4), int(2, 9) * 10];
      const factor = pick([2, 5]);
      return {
        prompt: `A gas occupies ${v} cm³ at ${p} atm. Find its volume at ${p * factor} atm if the temperature does not change.`,
        ...near(v / factor, [v * factor, v, v - factor], " cm³"),
        why: `P₁V₁ = P₂V₂. The pressure is multiplied by ${factor}, so the volume is divided by ${factor}.`,
      };
    },
  },
  {
    topic: "Gas laws",
    kind: "charles",
    make: ({ int, pick }) => {
      const v = int(2, 12) * 10;
      const t = pick([200, 250, 300]);
      return {
        prompt: `A gas occupies ${v} cm³ at ${t} K. Find its volume at ${t * 2} K if the pressure does not change.`,
        ...near(v * 2, [v / 2, v, v * 4], " cm³"),
        why: `V ÷ T is constant. The kelvin temperature doubles, so the volume doubles.`,
      };
    },
  },
  {
    topic: "Acids, bases and salts",
    kind: "ph",
    make: ({ int, pick }) => {
      const n = int(1, 5);
      const acid = pick(["hydrochloric acid", "nitric acid"]);
      const concentration = (10 ** -n).toFixed(n);
      return {
        prompt: `Find the pH of ${concentration} mol/dm³ ${acid}, which is fully ionised.`,
        ...near(n, [14 - n, n + 1, n + 2]),
        why: `[H⁺] is 10 to the power −${n}, and pH = −log[H⁺] = ${n}.`,
      };
    },
  },
  {
    topic: "Organic chemistry",
    kind: "alkane",
    make: ({ int, pick }) => {
      const n = int(2, 9);
      const [family, extra] = pick([
        ["alkane", 2],
        ["alkene", 0],
        ["alkyne", -2],
      ] as const);
      const sub = (x: number) =>
        String(x)
          .split("")
          .map((digit) => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)])
          .join("");
      const formula = (h: number) => `C${sub(n)}H${sub(h)}`;
      const h = 2 * n + extra;
      const others = [2 * n + 2, 2 * n, 2 * n - 2, 2 * n + 1].filter((x) => x !== h);
      return {
        prompt: `What is the molecular formula of the ${family} with ${n} carbon atoms?`,
        correct: formula(h),
        wrong: others.map(formula),
        why: `The general formula of ${family}s is CₙH₂ₙ${extra === 2 ? "₊₂" : extra === 0 ? "" : "₋₂"}, so with ${n} carbon atoms there are ${h} hydrogen atoms.`,
      };
    },
  },
];

export const questions = [
  ...generated("che", templates, 8),
  ...written("che", "Atomic structure", [
    [
      "The electronic configuration of sodium (atomic number 11) is",
      "2, 8, 1",
      "2, 8, 2",
      "2, 9",
      "8, 2, 1",
      "The shells fill in order: two, then eight, then the last electron.",
    ],
    [
      "Which particle has a negative charge?",
      "Electron",
      "Proton",
      "Neutron",
      "Nucleus",
      "Protons are positive and neutrons have no charge.",
    ],
    [
      "The atomic number of an element is the number of",
      "protons in its atom",
      "neutrons in its atom",
      "protons and neutrons in its atom",
      "shells in its atom",
      "The mass number counts both protons and neutrons.",
    ],
    [
      "Carbon-12 and carbon-14 are",
      "isotopes",
      "allotropes",
      "isomers",
      "polymers",
      "They have the same number of protons but different numbers of neutrons.",
    ],
    [
      "The nucleus of an atom was discovered through the gold foil experiment linked with",
      "Rutherford",
      "Dalton",
      "Thomson",
      "Faraday",
      "Most alpha particles passed through, but a few bounced back.",
    ],
  ]),
  ...written("che", "Periodic table and bonding", [
    [
      "Elements in the same group of the periodic table have the same number of",
      "outer electrons",
      "shells",
      "neutrons",
      "protons",
      "This is why they have similar chemical properties.",
    ],
    [
      "The bond in sodium chloride is",
      "ionic",
      "covalent",
      "metallic",
      "hydrogen",
      "Sodium gives an electron to chlorine.",
    ],
    [
      "The bond formed when atoms share electrons is",
      "covalent",
      "ionic",
      "metallic",
      "electrostatic",
      "Sharing electrons gives a covalent bond.",
    ],
    [
      "Which of these is a noble gas?",
      "Neon",
      "Nitrogen",
      "Oxygen",
      "Chlorine",
      "Neon has a full outer shell.",
    ],
    [
      "Across a period from left to right, atomic size generally",
      "decreases",
      "increases",
      "stays the same",
      "doubles",
      "The nuclear charge rises and pulls the electrons closer.",
    ],
    [
      "Which element is a halogen?",
      "Chlorine",
      "Sodium",
      "Calcium",
      "Argon",
      "The halogens are the elements of group 7 (group 17).",
    ],
    [
      "Metals conduct electricity because they have",
      "free-moving electrons",
      "free-moving protons",
      "shared electron pairs",
      "charged neutrons",
      "The outer electrons can move through the metal.",
    ],
  ]),
  ...written("che", "Gas laws", [
    [
      "At constant temperature, the volume of a fixed mass of gas is inversely proportional to its pressure. This is",
      "Boyle's law",
      "Charles's law",
      "Graham's law",
      "Avogadro's law",
      "PV is constant for a fixed mass at constant temperature.",
    ],
    [
      "Which gas diffuses fastest under the same conditions?",
      "Hydrogen",
      "Oxygen",
      "Nitrogen",
      "Carbon dioxide",
      "By Graham's law, the lightest gas diffuses fastest.",
    ],
  ]),
  ...written("che", "Acids, bases and salts", [
    [
      "An acid turns blue litmus paper",
      "red",
      "green",
      "yellow",
      "colourless",
      "Acids turn blue litmus red; alkalis turn red litmus blue.",
    ],
    [
      "The reaction of an acid with a base gives",
      "salt and water",
      "salt and hydrogen",
      "water and oxygen",
      "carbon dioxide only",
      "This is neutralisation.",
    ],
    [
      "Dilute acid reacts with a carbonate to give a salt, water and",
      "carbon dioxide",
      "hydrogen",
      "oxygen",
      "ammonia",
      "The carbon dioxide turns limewater milky.",
    ],
    [
      "A solution with a pH of 7 is",
      "neutral",
      "strongly acidic",
      "strongly alkaline",
      "weakly acidic",
      "Below 7 is acidic; above 7 is alkaline.",
    ],
    [
      "Which of these is a weak acid?",
      "Ethanoic acid",
      "Hydrochloric acid",
      "Nitric acid",
      "Sulfuric acid",
      "Ethanoic acid ionises only partly in water.",
    ],
  ]),
  ...written("che", "Organic chemistry", [
    [
      "Which test shows that a hydrocarbon is unsaturated?",
      "It decolourises bromine water",
      "It turns limewater milky",
      "It turns litmus red",
      "It dissolves in water",
      "The carbon-to-carbon double or triple bond reacts with bromine.",
    ],
    [
      "The functional group of alkanols (alcohols) is",
      "–OH",
      "–COOH",
      "–CHO",
      "–NH₂",
      "The hydroxyl group is found in all alkanols.",
    ],
    [
      "The reaction between an alkanoic acid and an alkanol gives",
      "an ester and water",
      "a soap and water",
      "an alkane and oxygen",
      "a salt and hydrogen",
      "The reaction is called esterification.",
    ],
    [
      "Making alcohol from sugar with yeast is called",
      "fermentation",
      "cracking",
      "hydrogenation",
      "vulcanisation",
      "Enzymes in yeast change sugar to ethanol and carbon dioxide.",
    ],
  ]),
  ...written("che", "Acids, bases and salts", [
    [
      "A solution with a pH of 2 is",
      "Acidic",
      "Neutral",
      "Alkaline",
      "Always pure water",
      "On the usual aqueous pH scale, values below 7 are acidic.",
    ],
    [
      "Which gas is released when dilute hydrochloric acid reacts with zinc?",
      "Hydrogen",
      "Oxygen",
      "Nitrogen",
      "Chlorine",
      "Zinc reacts with dilute hydrochloric acid to form zinc chloride and hydrogen: Zn + 2HCl → ZnCl₂ + H₂.",
    ],
  ]),
  ...written("che", "Atomic structure", [
    [
      "Isotopes of an element have the same number of",
      "protons",
      "neutrons",
      "nucleons",
      "neutron shells",
      "Isotopes share an atomic number but differ in neutron number.",
    ],
    [
      "An atom has 11 protons and 12 neutrons. What is its mass number?",
      "23",
      "11",
      "12",
      "1",
      "Mass number is the total of protons and neutrons.",
    ],
    [
      "Which particle has no electric charge?",
      "Neutron",
      "Proton",
      "Electron",
      "Sodium ion",
      "A neutron is electrically neutral.",
    ],
  ]),
  ...past("che", pastPapers, { why }),
];
