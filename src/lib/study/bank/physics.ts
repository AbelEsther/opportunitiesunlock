import { generated, near, past, show, written, type Template } from "./make";
import pastPapers from "./past/physics.json";
import why from "./past/why/physics.json";

const templates: Template[] = [
  {
    topic: "Motion",
    kind: "velocity",
    make: ({ int }) => {
      const [u, a, t] = [int(0, 10), int(2, 6), int(3, 10)];
      const v = u + a * t;
      return {
        prompt: `A car moving at ${u} m/s accelerates at ${a} m/s² for ${t} s. Find its final velocity.`,
        ...near(v, [a * t - u, u + a + t, (u + a) * t], " m/s"),
        why: `v = u + at = ${u} + ${a} × ${t} = ${v} m/s.`,
      };
    },
  },
  {
    topic: "Motion",
    kind: "distance",
    make: ({ int }) => {
      const [a, t] = [int(1, 5) * 2, int(2, 9)];
      const s = 0.5 * a * t * t;
      return {
        prompt: `A body starts from rest and accelerates at ${a} m/s² for ${t} s. How far does it travel?`,
        ...near(s, [s * 2, a * t, s / 2], " m"),
        why: `s = ut + ½at² = 0 + ½ × ${a} × ${t}² = ${s} m.`,
      };
    },
  },
  {
    topic: "Forces and energy",
    kind: "force",
    make: ({ int }) => {
      const [m, a] = [int(2, 15), int(2, 9)];
      return {
        prompt: `What force gives a mass of ${m} kg an acceleration of ${a} m/s²?`,
        ...near(m * a, [m + a, m * a * 10, m / a], " N"),
        why: `F = ma = ${m} × ${a} = ${m * a} N.`,
      };
    },
  },
  {
    topic: "Forces and energy",
    kind: "kinetic",
    make: ({ int }) => {
      const [m, v] = [int(1, 6) * 2, int(2, 10)];
      const energy = 0.5 * m * v * v;
      return {
        prompt: `Find the kinetic energy of a ${m} kg body moving at ${v} m/s.`,
        ...near(energy, [energy * 2, m * v, energy / 2], " J"),
        why: `Kinetic energy = ½mv² = ½ × ${m} × ${v}² = ${energy} J.`,
      };
    },
  },
  {
    topic: "Forces and energy",
    kind: "potential",
    make: ({ int }) => {
      const [m, h] = [int(2, 12), int(2, 15)];
      return {
        prompt: `A ${m} kg box is lifted ${h} m. Find the gain in potential energy. (g = 10 m/s²)`,
        ...near(m * h * 10, [m * h, m * h * 5, m * h * 20], " J"),
        why: `Potential energy = mgh = ${m} × 10 × ${h} = ${m * h * 10} J.`,
      };
    },
  },
  {
    topic: "Heat and matter",
    kind: "heat",
    make: ({ int }) => {
      const [m, rise] = [int(1, 6), int(1, 9) * 5];
      const heat = m * 4200 * rise;
      return {
        prompt: `How much heat raises the temperature of ${m} kg of water by ${rise} °C? (Specific heat capacity of water = 4200 J/kg °C)`,
        ...near(heat, [heat * 10, heat / 2, heat * 2], " J"),
        why: `Q = mcΔθ = ${m} × 4200 × ${rise} = ${heat} J.`,
      };
    },
  },
  {
    topic: "Heat and matter",
    kind: "density",
    make: ({ int }) => {
      const [density, volume] = [int(2, 12), int(5, 30)];
      return {
        prompt: `A solid of mass ${density * volume} g has a volume of ${volume} cm³. Find its density.`,
        ...near(density, [density * 2, density * volume * volume, density + 1], " g/cm³"),
        why: `Density = mass ÷ volume = ${density * volume} ÷ ${volume} = ${density} g/cm³.`,
      };
    },
  },
  {
    topic: "Waves and light",
    kind: "wave",
    make: ({ int }) => {
      const [f, length] = [int(2, 20) * 5, int(2, 9)];
      return {
        prompt: `A wave has a frequency of ${f} Hz and a wavelength of ${length} m. Find its speed.`,
        ...near(f * length, [f / length, f + length, f * length * 2], " m/s"),
        why: `v = fλ = ${f} × ${length} = ${f * length} m/s.`,
      };
    },
  },
  {
    topic: "Waves and light",
    kind: "echo",
    make: ({ int }) => {
      const t = int(1, 6) * 2;
      const d = (330 * t) / 2;
      return {
        prompt: `A boy shouts and hears the echo from a cliff ${t} s later. How far away is the cliff? (Speed of sound = 330 m/s)`,
        ...near(d, [d * 2, d / 2, 330 / t], " m"),
        why: `The sound travels there and back, so distance = 330 × ${t} ÷ 2 = ${d} m.`,
      };
    },
  },
  {
    topic: "Electricity",
    kind: "ohm",
    make: ({ int }) => {
      const [current, r] = [int(2, 8), int(2, 15)];
      return {
        prompt: `What current flows through a ${r} Ω resistor connected to a ${current * r} V supply?`,
        ...near(current, [current * r * r, current * r - r, current + 2], " A"),
        why: `I = V ÷ R = ${current * r} ÷ ${r} = ${current} A.`,
      };
    },
  },
  {
    topic: "Electricity",
    kind: "parallel",
    make: ({ pick }) => {
      const [a, b] = pick([
        [3, 6],
        [4, 12],
        [6, 12],
        [10, 15],
        [5, 20],
        [12, 24],
        [20, 30],
        [6, 30],
        [10, 40],
        [8, 24],
      ] as const);
      const total = (a * b) / (a + b);
      return {
        prompt: `Resistors of ${a} Ω and ${b} Ω are connected in parallel. Find their combined resistance.`,
        ...near(total, [a + b, a * b, (a + b) / 2], " Ω"),
        why: `R = (${a} × ${b}) ÷ (${a} + ${b}) = ${a * b} ÷ ${a + b} = ${show(total)} Ω.`,
      };
    },
  },
  {
    topic: "Electricity",
    kind: "power",
    make: ({ int }) => {
      const [v, current] = [int(1, 12) * 20, int(2, 8)];
      return {
        prompt: `Find the power of a device that draws ${current} A from a ${v} V supply.`,
        ...near(v * current, [v / current, v + current, v * current * current], " W"),
        why: `P = IV = ${current} × ${v} = ${v * current} W.`,
      };
    },
  },
  {
    topic: "Modern physics",
    kind: "half-life",
    make: ({ int, pick }) => {
      const life = int(2, 12);
      const count = int(2, 4);
      const start = pick([80, 160, 320, 400, 640, 800]);
      const left = start / 2 ** count;
      return {
        prompt: `A radioactive substance has a half-life of ${life} days. How much of ${start} g is left after ${life * count} days?`,
        ...near(left, [left * 2, left / 2, start / count], " g"),
        why: `${life * count} days is ${count} half-lives. Halving ${start} g ${count} times leaves ${show(left)} g.`,
      };
    },
  },
];

export const questions = [
  ...generated("phy", templates, 10),
  ...written("phy", "Motion", [
    [
      "Which of these is a vector quantity?",
      "Velocity",
      "Speed",
      "Mass",
      "Temperature",
      "Velocity has both size and direction.",
    ],
    [
      "The slope of a velocity–time graph gives",
      "acceleration",
      "distance",
      "speed",
      "force",
      "Slope is the change in velocity divided by time.",
    ],
    [
      "At the highest point of its flight, a ball thrown straight up has a velocity of",
      "zero",
      "10 m/s",
      "its starting speed",
      "half its starting speed",
      "It stops for an instant before falling.",
    ],
  ]),
  ...written("phy", "Forces and energy", [
    [
      "The SI unit of work is the",
      "joule",
      "newton",
      "watt",
      "pascal",
      "Work = force × distance. One newton metre is one joule.",
    ],
    [
      "A body stays at rest or moves uniformly unless acted on by a resultant force. This is",
      "Newton's first law",
      "Newton's second law",
      "Newton's third law",
      "Hooke's law",
      "It is also called the law of inertia.",
    ],
  ]),
  ...written("phy", "Heat and matter", [
    [
      "Heat travels from the Sun to the Earth by",
      "radiation",
      "conduction",
      "convection",
      "evaporation",
      "Radiation does not need a medium, so it can pass through empty space.",
    ],
    [
      "Which instrument measures atmospheric pressure?",
      "Barometer",
      "Thermometer",
      "Hydrometer",
      "Ammeter",
      "A barometer measures atmospheric pressure.",
    ],
    [
      "0 °C is equal to",
      "273 K",
      "0 K",
      "100 K",
      "373 K",
      "Add 273 to change degrees Celsius to kelvin.",
    ],
  ]),
  ...written("phy", "Waves and light", [
    [
      "Sound cannot travel through",
      "a vacuum",
      "water",
      "steel",
      "air",
      "Sound needs a material medium.",
    ],
    [
      "The image formed by a plane mirror is",
      "virtual and upright",
      "real and upright",
      "real and inverted",
      "smaller than the object",
      "It is also the same size as the object and as far behind the mirror.",
    ],
    [
      "The bending of light as it passes from air into glass is",
      "refraction",
      "reflection",
      "diffraction",
      "dispersion",
      "Light changes speed as it enters the glass, so it bends.",
    ],
    [
      "Short-sightedness is corrected with a",
      "concave lens",
      "convex lens",
      "plane mirror",
      "convex mirror",
      "A concave lens spreads the light so that it focuses on the retina.",
    ],
  ]),
  ...written("phy", "Modern physics", [
    [
      "Which radiation is the most penetrating?",
      "Gamma rays",
      "Alpha particles",
      "Beta particles",
      "Cathode rays",
      "Gamma rays can pass through several centimetres of lead.",
    ],
    [
      "An alpha particle is the same as a nucleus of",
      "helium",
      "hydrogen",
      "lithium",
      "carbon",
      "It has two protons and two neutrons.",
    ],
    [
      "The emission of electrons from a metal when light falls on it is",
      "the photoelectric effect",
      "thermionic emission",
      "nuclear fission",
      "radioactivity",
      "Light gives electrons enough energy to escape.",
    ],
    [
      "The splitting of a heavy nucleus into lighter ones is",
      "nuclear fission",
      "nuclear fusion",
      "ionisation",
      "beta decay",
      "Fission is used in nuclear power stations.",
    ],
    [
      "Atoms of the same element with different numbers of neutrons are",
      "isotopes",
      "isobars",
      "ions",
      "molecules",
      "They have the same number of protons.",
    ],
  ]),
  ...past("phy", pastPapers, { why }),
];
