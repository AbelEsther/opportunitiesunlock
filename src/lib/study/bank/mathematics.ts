import { generated, near, past, show, written, type Row, type Template } from "./make";
import pastPapers from "./past/mathematics.json";
import why from "./past/why/mathematics.json";

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const fraction = (top: number, bottom: number) => {
  const by = gcd(top, bottom);
  return bottom / by === 1 ? String(top / by) : `${top / by}/${bottom / by}`;
};
const signed = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);
const triples = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [6, 8, 10],
  [9, 12, 15],
  [20, 21, 29],
] as const;
const power = (n: number) =>
  String(n)
    .split("")
    .map((digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)])
    .join("");

/** Three wrong fractions that differ from the answer and from each other. */
function fractions(answer: string, slips: string[]) {
  const spare = ["1/2", "1/3", "2/3", "1/4", "3/4", "2/5"];
  return [...new Set([...slips, ...spare])].filter((item) => item !== answer).slice(0, 3);
}

const templates: Template[] = [
  {
    topic: "Number and numeration",
    kind: "base-to-ten",
    make: ({ int }) => {
      const n = int(9, 62);
      return {
        prompt: `Convert ${n.toString(2)} in base two to base ten.`,
        ...near(n, [n + 2, n - 1, n * 2]),
        why: `Multiply each digit by its place value (1, 2, 4, 8, ...) and add. The total is ${n}.`,
      };
    },
  },
  {
    topic: "Number and numeration",
    kind: "percentage",
    make: ({ int }) => {
      const cost = int(4, 40) * 100;
      const percent = int(1, 8) * 5;
      const sale = (cost * (100 + percent)) / 100;
      return {
        prompt: `A trader buys a bag for ₦${cost} and sells it for ₦${sale}. What is the percentage profit?`,
        ...near(percent, [percent + 5, percent - 2, percent * 2], "%"),
        why: `Profit is ₦${sale - cost}. Then ${sale - cost} ÷ ${cost} × 100 = ${percent}%.`,
      };
    },
  },
  {
    topic: "Number and numeration",
    kind: "interest",
    make: ({ int }) => {
      const principal = int(2, 20) * 1000;
      const rate = int(2, 12);
      const years = int(2, 5);
      const interest = (principal * rate * years) / 100;
      const result = near(interest, [interest * 2, principal + interest, interest / years]);
      return {
        prompt: `Find the simple interest on ₦${principal} for ${years} years at ${rate}% per year.`,
        correct: `₦${result.correct}`,
        wrong: result.wrong.map((item) => `₦${item}`),
        why: `Interest = P × R × T ÷ 100 = ${principal} × ${rate} × ${years} ÷ 100 = ₦${interest}.`,
      };
    },
  },
  {
    topic: "Indices and logarithms",
    kind: "indices",
    make: ({ int, pick }) => {
      const base = pick([2, 3, 5]);
      const a = int(4, 9);
      const b = int(2, 5);
      const c = a + b - int(1, 3);
      const value = base ** (a + b - c);
      return {
        prompt: `Simplify ${base}${power(a)} × ${base}${power(b)} ÷ ${base}${power(c)}.`,
        ...near(value, [value * base, base * (a + b - c + 1), value + base]),
        why: `Add the powers when multiplying and subtract when dividing: ${a} + ${b} − ${c} = ${a + b - c}, and ${base}${power(a + b - c)} = ${value}.`,
      };
    },
  },
  {
    topic: "Indices and logarithms",
    kind: "log",
    make: ({ int, pick }) => {
      const base = pick([2, 3, 4, 5, 10]);
      const answer = int(2, base === 2 ? 7 : 4);
      return {
        prompt: `Find the value of log ${base ** answer} to base ${base}.`,
        ...near(answer, [answer + 1, answer - 1, base ** answer / base]),
        why: `${base}${power(answer)} = ${base ** answer}, so the logarithm is ${answer}.`,
      };
    },
  },
  {
    topic: "Indices and logarithms",
    kind: "index-equation",
    make: ({ int, pick }) => {
      const base = pick([2, 3, 5]);
      const shift = int(1, 4);
      const x = int(1, 4);
      const value = base ** (x + shift);
      return {
        prompt: `If ${base} is raised to the power (x + ${shift}) to give ${value}, find x.`,
        ...near(x, [x + shift, x + 1, x - 1]),
        why: `${value} = ${base}${power(x + shift)}, so x + ${shift} = ${x + shift} and x = ${x}.`,
      };
    },
  },
  {
    topic: "Algebra",
    kind: "linear",
    make: ({ int }) => {
      const a = int(2, 9);
      const x = int(2, 12);
      const b = int(3, 20);
      return {
        prompt: `Solve ${a}x + ${b} = ${a * x + b}.`,
        ...near(x, [x + 1, x - 1, a * x]),
        why: `Subtract ${b} from both sides to get ${a}x = ${a * x}, then divide by ${a}.`,
      };
    },
  },
  {
    topic: "Algebra",
    kind: "quadratic",
    make: ({ int }) => {
      const p = int(1, 6);
      const q = p + int(1, 5);
      return {
        prompt: `Solve x² − ${p + q}x + ${p * q} = 0.`,
        correct: `x = ${p} or ${q}`,
        wrong: [`x = −${p} or −${q}`, `x = −${p} or ${q}`, `x = ${p} or −${q}`],
        why: `Two numbers that multiply to ${p * q} and add to ${p + q} are ${p} and ${q}, so (x − ${p})(x − ${q}) = 0.`,
      };
    },
  },
  {
    topic: "Algebra",
    kind: "simultaneous",
    make: ({ int }) => {
      const y = int(1, 9);
      const x = y + int(1, 8);
      return {
        prompt: `If x + y = ${x + y} and x − y = ${x - y}, find x.`,
        ...near(x, [y, x + 1, x + y]),
        why: `Add the equations: 2x = ${2 * x}, so x = ${x}.`,
      };
    },
  },
  {
    topic: "Sequences and series",
    kind: "ap-term",
    make: ({ int }) => {
      const a = int(1, 10);
      const d = int(2, 7);
      const n = int(8, 20);
      const term = a + (n - 1) * d;
      return {
        prompt: `Find the ${n}th term of the arithmetic progression ${a}, ${a + d}, ${a + 2 * d}, ...`,
        ...near(term, [a + n * d, term - d, n * d]),
        why: `The nth term is a + (n − 1)d = ${a} + ${n - 1} × ${d} = ${term}.`,
      };
    },
  },
  {
    topic: "Sequences and series",
    kind: "gp-term",
    make: ({ int, pick }) => {
      const a = int(1, 6);
      const r = pick([2, 3]);
      const n = int(4, 6);
      const term = a * r ** (n - 1);
      return {
        prompt: `Find the ${n}th term of the geometric progression ${a}, ${a * r}, ${a * r * r}, ...`,
        ...near(term, [term * r, term / r, a + (n - 1) * r]),
        why: `The nth term is a × r to the power (n − 1) = ${a} × ${r}${power(n - 1)} = ${term}.`,
      };
    },
  },
  {
    topic: "Sequences and series",
    kind: "ap-sum",
    make: ({ int }) => {
      const a = int(1, 6);
      const d = int(1, 5);
      const n = int(4, 10) * 2;
      const sum = (n / 2) * (2 * a + (n - 1) * d);
      return {
        prompt: `An arithmetic progression has first term ${a} and common difference ${d}. Find the sum of its first ${n} terms.`,
        ...near(sum, [(n / 2) * (2 * a + n * d), sum * 2, a + (n - 1) * d]),
        why: `Sum = n/2 × [2a + (n − 1)d] = ${n / 2} × [${2 * a} + ${(n - 1) * d}] = ${sum}.`,
      };
    },
  },
  {
    topic: "Geometry and mensuration",
    kind: "polygon",
    make: ({ pick }) => {
      const [name, sides] = pick([
        ["a pentagon", 5],
        ["a hexagon", 6],
        ["a heptagon", 7],
        ["an octagon", 8],
        ["a nonagon", 9],
        ["a decagon", 10],
      ] as const);
      const sum = (sides - 2) * 180;
      return {
        prompt: `Find the sum of the interior angles of ${name}.`,
        ...near(sum, [sum + 180, sum - 180, sides * 180 + 180], "°"),
        why: `Sum = (n − 2) × 180° = ${sides - 2} × 180° = ${sum}°.`,
      };
    },
  },
  {
    topic: "Geometry and mensuration",
    kind: "circle",
    make: ({ int }) => {
      const r = int(1, 6) * 7;
      const area = (22 / 7) * r * r;
      return {
        prompt: `Find the area of a circle of radius ${r} cm. (Take π = 22/7)`,
        ...near(area, [(44 / 7) * r, area * 2, area / 2], " cm²"),
        why: `Area = πr² = 22/7 × ${r} × ${r} = ${show(area)} cm².`,
      };
    },
  },
  {
    topic: "Geometry and mensuration",
    kind: "cylinder",
    make: ({ int, pick }) => {
      const r = pick([7, 14]);
      const h = int(3, 15);
      const volume = (22 / 7) * r * r * h;
      return {
        prompt: `Find the volume of a cylinder of radius ${r} cm and height ${h} cm. (Take π = 22/7)`,
        ...near(volume, [volume / 2, (44 / 7) * r * h, volume * 2], " cm³"),
        why: `Volume = πr²h = 22/7 × ${r} × ${r} × ${h} = ${show(volume)} cm³.`,
      };
    },
  },
  {
    topic: "Trigonometry",
    kind: "ratio",
    make: ({ pick }) => {
      const [a, b, c] = pick(triples);
      const [given, top, wanted, answerTop] = pick([
        ["sin", a, "cos", b],
        ["cos", b, "sin", a],
        ["sin", b, "cos", a],
        ["cos", a, "sin", b],
      ] as const);
      const answer = fraction(answerTop, c);
      return {
        prompt: `If ${given} θ = ${fraction(top, c)} and θ is acute, find ${wanted} θ.`,
        correct: answer,
        wrong: fractions(answer, [fraction(top, c), fraction(a, b), fraction(b, a)]),
        why: `The sides form a right-angled triangle ${a}, ${b}, ${c}, so ${wanted} θ = ${answer}.`,
      };
    },
  },
  {
    topic: "Trigonometry",
    kind: "ladder",
    make: ({ pick, int }) => {
      const [a, b, c] = pick(triples);
      const [foot, height] = int(0, 1) ? [a, b] : [b, a];
      return {
        prompt: `A ladder ${c} m long leans against a vertical wall with its foot ${foot} m from the wall. How high up the wall does it reach?`,
        ...near(height, [c - foot, foot, c + 1], " m"),
        why: `By Pythagoras, height² = ${c}² − ${foot}² = ${height * height}, so the height is ${height} m.`,
      };
    },
  },
  {
    topic: "Statistics and probability",
    kind: "mean",
    make: ({ int }) => {
      const mean = int(6, 20);
      const [p, q] = [int(1, 5), int(1, 5)];
      const values = [mean - p, mean + p, mean - q, mean + q, mean];
      return {
        prompt: `Find the mean of ${values.join(", ")}.`,
        ...near(mean, [mean + 1, mean - 1, mean + 2]),
        why: `The total is ${mean * 5}, and ${mean * 5} ÷ 5 = ${mean}.`,
      };
    },
  },
  {
    topic: "Statistics and probability",
    kind: "median",
    make: ({ int }) => {
      const sorted = [int(2, 5), int(6, 9), int(10, 14), int(15, 19), int(20, 30)] as const;
      const [a, b, m, d, e] = sorted;
      return {
        prompt: `Find the median of ${[d, a, m, e, b].join(", ")}.`,
        ...near(m, [b, d, e - a]),
        why: `In order, the numbers are ${sorted.join(", ")}. The middle one is ${m}.`,
      };
    },
  },
  {
    topic: "Statistics and probability",
    kind: "probability",
    make: ({ int }) => {
      const red = int(2, 8);
      const blue = int(2, 9);
      const answer = fraction(red, red + blue);
      return {
        prompt: `A bag holds ${red} red balls and ${blue} blue balls. One ball is picked at random. What is the probability that it is red?`,
        correct: answer,
        wrong: fractions(answer, [
          fraction(blue, red + blue),
          fraction(red, red + blue + 1),
          fraction(1, red),
        ]),
        why: `There are ${red} red balls out of ${red + blue}, so the probability is ${answer}.`,
      };
    },
  },
  {
    topic: "Calculus",
    kind: "differentiate",
    make: ({ int }) => {
      const a = int(2, 6);
      const b = int(2, 9);
      const c = int(1, 9);
      return {
        prompt: `Differentiate y = ${a}x² + ${b}x + ${c} with respect to x.`,
        correct: `${2 * a}x + ${b}`,
        wrong: [`${2 * a}x + ${b + c}`, `${a}x + ${b}`, `${2 * a}x² + ${b}`],
        why: `Bring down the power and reduce it by one. The constant ${c} becomes zero.`,
      };
    },
  },
  {
    topic: "Calculus",
    kind: "gradient",
    make: ({ int }) => {
      const a = int(1, 5);
      const b = int(-6, 6) || 2;
      const x = int(1, 4);
      const slope = 2 * a * x + b;
      return {
        prompt: `Find the gradient of the curve y = ${a === 1 ? "" : a}x² ${signed(b)}x at the point where x = ${x}.`,
        ...near(slope, [a * x * x + b * x, a * x + b, slope + 2 * a]),
        why: `dy/dx = ${2 * a}x ${signed(b)}. At x = ${x} this is ${show(slope)}.`,
      };
    },
  },
  {
    topic: "Calculus",
    kind: "integrate",
    make: ({ int }) => {
      const a = int(2, 9);
      const b = int(2, 9);
      return {
        prompt: `Integrate ${2 * a}x + ${b} with respect to x.`,
        correct: `${a}x² + ${b}x + c`,
        wrong: [`${2 * a}x² + ${b}x + c`, `${2 * a} + c`, `${a}x² + ${b} + c`],
        why: `Raise each power by one and divide by the new power, then add the constant c.`,
      };
    },
  },
];

/** One shared kind per topic, so that a test does not fill up with these easier questions. */
const basics = (topic: string, rows: readonly Row[]) =>
  written("mat", topic, rows).map((question) => ({ ...question, kind: `mat-basics-${topic}` }));

export const questions = [
  ...generated("mat", templates, 12),
  ...basics("Algebra", [
    [
      "Solve: 3x + 5 = 20.",
      "5",
      "3",
      "7",
      "15",
      "Subtract 5 from both sides: 3x = 15. Divide by 3: x = 5.",
    ],
    [
      "Find the roots of x² − 5x + 6 = 0.",
      "2 and 3",
      "1 and 6",
      "−2 and −3",
      "−1 and −6",
      "Factorise: (x − 2)(x − 3) = 0. Therefore x = 2 or x = 3.",
    ],
    [
      "Solve 2x − 7 = 9.",
      "8",
      "1",
      "−8",
      "16",
      "Adding 7 gives 2x = 16; dividing by 2 gives x = 8.",
    ],
    [
      "Factorise x² − 9.",
      "(x − 3)(x + 3)",
      "(x − 9)(x + 1)",
      "(x − 3)²",
      "(x + 3)²",
      "This is a difference of two squares.",
    ],
    ["Solve 5x = 3x + 14.", "7", "14", "2", "−7", "Subtract 3x to obtain 2x = 14."],
    ["Evaluate 2a² − b when a = 3 and b = 4.", "14", "8", "32", "10", "2 × 9 − 4 = 14."],
    [
      "If y = 4x + 1, find y when x = −2.",
      "−7",
      "9",
      "−9",
      "7",
      "Substitution gives 4(−2) + 1 = −7.",
    ],
    [
      "Simplify 3x + 2y − x + 5y.",
      "2x + 7y",
      "4x + 7y",
      "2x − 3y",
      "3x + 6y",
      "Collect like terms: 3x − x = 2x and 2y + 5y = 7y.",
    ],
    ["Solve x/4 + 3 = 8.", "20", "5", "44", "12", "Subtract 3 then multiply by 4."],
  ]),
  ...basics("Number and numeration", [
    [
      "A book costs ₦2,000. What is its price after a 15% discount?",
      "₦1,700",
      "₦1,500",
      "₦1,850",
      "₦2,300",
      "15% of ₦2,000 is ₦300. Subtract the discount: ₦2,000 − ₦300 = ₦1,700.",
    ],
    ["Find 25% of 240.", "60", "40", "80", "96", "One quarter of 240 is 60."],
    [
      "Express 0.375 as a fraction in its lowest terms.",
      "3/8",
      "3/4",
      "5/8",
      "1/3",
      "375/1000 simplifies to 3/8.",
    ],
    [
      "Find the highest common factor of 18 and 24.",
      "6",
      "3",
      "12",
      "72",
      "6 is the greatest number dividing both 18 and 24.",
    ],
    [
      "Find the lowest common multiple of 6 and 8.",
      "24",
      "48",
      "14",
      "2",
      "24 is the smallest positive multiple common to both.",
    ],
    [
      "A price rises from ₦800 to ₦1,000. Find the percentage increase.",
      "25%",
      "20%",
      "40%",
      "80%",
      "The increase is 200; 200/800 × 100 = 25%.",
    ],
    [
      "Divide ₦600 in the ratio 2:3. What is the smaller share?",
      "₦240",
      "₦360",
      "₦200",
      "₦300",
      "The smaller share is 2/5 × 600 = 240.",
    ],
    [
      "Calculate the simple interest on ₦5,000 at 8% per year for 2 years.",
      "₦800",
      "₦400",
      "₦5,800",
      "₦1,000",
      "I = PRT/100 = 5000 × 8 × 2/100.",
    ],
    [
      "Evaluate 3/4 + 1/6.",
      "11/12",
      "4/10",
      "5/12",
      "7/12",
      "Use denominator 12: 9/12 + 2/12 = 11/12.",
    ],
    [
      "Write 0.00072 in standard form.",
      "7.2 × 10⁻⁴",
      "7.2 × 10⁴",
      "72 × 10⁻⁴",
      "0.72 × 10⁻³",
      "The coefficient must be at least 1 and less than 10.",
    ],
    [
      "A trader buys for ₦1,200 and sells for ₦1,500. Find the percentage profit on cost.",
      "25%",
      "20%",
      "30%",
      "15%",
      "Profit is 300; 300/1200 × 100 = 25%.",
    ],
  ]),
  ...basics("Geometry and mensuration", [
    [
      "Find the area of a triangle with base 12 cm and perpendicular height 5 cm.",
      "30 cm²",
      "60 cm²",
      "17 cm²",
      "34 cm²",
      "Area = half × base × perpendicular height.",
    ],
    [
      "Find the perimeter of a rectangle measuring 8 cm by 3 cm.",
      "22 cm",
      "24 cm",
      "11 cm",
      "16 cm",
      "Perimeter = 2(8 + 3) = 22 cm.",
    ],
    [
      "Two angles of a triangle are 45° and 65°. Find the third.",
      "70°",
      "110°",
      "80°",
      "60°",
      "Triangle angles sum to 180°; subtract 110°.",
    ],
    [
      "Find the volume of a cube with edge 4 cm.",
      "64 cm³",
      "16 cm³",
      "48 cm³",
      "12 cm³",
      "A cube has volume side cubed: 4³ = 64.",
    ],
    [
      "A right triangle has shorter sides 6 cm and 8 cm. Find its hypotenuse.",
      "10 cm",
      "14 cm",
      "12 cm",
      "7 cm",
      "Pythagoras gives √(36 + 64) = 10.",
    ],
    [
      "Find the circumference of a circle of radius 7 cm, using π = 22/7.",
      "44 cm",
      "22 cm",
      "154 cm",
      "49 cm",
      "Circumference = 2πr = 44 cm.",
    ],
    [
      "A straight line makes adjacent angles x and 120°. Find x.",
      "60°",
      "120°",
      "30°",
      "240°",
      "Adjacent angles on a straight line sum to 180°.",
    ],
    [
      "Find the volume of a cuboid measuring 5 cm by 4 cm by 3 cm.",
      "60 cm³",
      "47 cm³",
      "12 cm³",
      "120 cm³",
      "Volume = length × width × height.",
    ],
  ]),
  ...basics("Statistics and probability", [
    [
      "Find the mean of 2, 4, 6 and 8.",
      "5",
      "4",
      "6",
      "20",
      "The sum 20 divided by four observations is 5.",
    ],
    [
      "Find the median of 3, 7, 8, 10 and 12.",
      "8",
      "7",
      "10",
      "9",
      "The middle observation in order is 8.",
    ],
    ["Find the mode of 2, 3, 3, 4, 5.", "3", "2", "4", "5", "3 occurs most frequently."],
    [
      "Find the range of 4, 9, 11 and 15.",
      "11",
      "19",
      "7",
      "15",
      "Range = largest − smallest = 15 − 4.",
    ],
    [
      "A fair die is rolled once. What is the probability of an even number?",
      "1/2",
      "1/3",
      "1/6",
      "2/3",
      "Three of the six equally likely outcomes are even.",
    ],
    [
      "A bag has 3 red and 2 blue balls. Find the probability of selecting a blue ball.",
      "2/5",
      "3/5",
      "1/2",
      "2/3",
      "There are two blue outcomes among five equally likely balls.",
    ],
    [
      "Two fair coins are tossed. Find the probability of two heads.",
      "1/4",
      "1/2",
      "3/4",
      "1",
      "The four equally likely outcomes are HH, HT, TH and TT.",
    ],
    ["Find the mean of 5, 5, 8 and 10.", "7", "8", "6", "28", "The sum is 28; 28/4 = 7."],
    [
      "A fair die is rolled once. Find the probability of a number greater than 4.",
      "1/3",
      "1/2",
      "2/3",
      "1/6",
      "Only 5 and 6 qualify: 2/6 = 1/3.",
    ],
    [
      "Find the median of 2, 4, 6 and 10.",
      "5",
      "6",
      "4",
      "7",
      "With four observations, average the middle two: (4 + 6)/2.",
    ],
  ]),
  ...past("mat", pastPapers, { why }),
];
