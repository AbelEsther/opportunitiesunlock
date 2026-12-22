import { generated, near, show, type Template } from "./make";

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

export const questions = generated("mat", templates, 12);
