import { Lock } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { isOpen, nextPlace, places, type PlaceId } from "@/lib/games/campus";
import { cn } from "@/lib/utils";

/** Where each place stands, in percent: on a phone, then on a wide screen. */
const spots: Record<PlaceId, readonly [number, number, number, number]> = {
  gate: [27, 8.5, 10, 76],
  library: [72, 19, 23, 40],
  cafeteria: [27, 31, 37, 78],
  theatre: [72, 42.5, 49, 40],
  sports: [27, 54, 62, 79],
  hostel: [72, 65.5, 74, 44],
  senate: [27, 77, 88, 76],
  hall: [70, 89, 90, 26],
};
const windows = (xs: readonly number[], ys: readonly number[], fill = "#fef3c7", w = 9, h = 11) =>
  ys.flatMap((y) =>
    xs.map((x) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="1.5" fill={fill} />),
  );

/** Our own drawings. They are not of any real university. */
const drawings: Record<PlaceId, ReactNode> = {
  gate: (
    <>
      <rect x="14" y="34" width="20" height="54" rx="3" fill="#f7941d" />
      <rect x="86" y="34" width="20" height="54" rx="3" fill="#f7941d" />
      <path d="M10 36C24 8 96 8 110 36Z" fill="#1f2a6b" />
      <rect x="10" y="32" width="100" height="8" rx="3" fill="#facc15" />
      <path
        d="M40 44v44M50 44v44M70 44v44M80 44v44M36 60h48"
        stroke="#1f2a6b"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
  library: (
    <>
      <rect x="12" y="38" width="96" height="50" rx="3" fill="#8b5cf6" />
      <path d="M8 38 60 12l52 26Z" fill="#5b21b6" />
      <path d="M46 30q7-5 14 0 7-5 14 0v-9q-7-5-14 0-7-5-14 0Z" fill="#fff" />
      {windows([20, 34, 77, 91], [46, 66])}
      <rect x="50" y="58" width="20" height="30" rx="2" fill="#facc15" />
    </>
  ),
  cafeteria: (
    <>
      <rect x="12" y="44" width="96" height="44" rx="3" fill="#fb7185" />
      <path
        d="M8 32h104v12q-6.500 9-13 0-6.500 9-13 0-6.500 9-13 0-6.500 9-13 0-6.500 9-13 0-6.500 9-13 0-6.500 9-13 0-6.500 9-13 0Z"
        fill="#fff"
      />
      <path
        d="M8 32h13v14q-6 6-13 0ZM34 32h13v14q-6 6-13 0ZM60 32h13v14q-6 6-13 0ZM86 32h13v14q-6 6-13 0Z"
        fill="#e11d48"
      />
      <path
        d="M50 26q-4-5 0-9t0-9M62 26q-4-5 0-9t0-9"
        stroke="#fff"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="22" y="58" width="42" height="16" rx="2" fill="#fef3c7" />
      <rect x="76" y="56" width="20" height="32" rx="2" fill="#881337" />
    </>
  ),
  theatre: (
    <>
      <path d="M10 88V46Q60 6 110 46v42Z" fill="#0d9488" />
      <path d="M10 46Q60 6 110 46l-6 6Q60 18 16 52Z" fill="#134e4a" />
      <rect x="30" y="46" width="60" height="22" rx="3" fill="#134e4a" />
      <path
        d="M36 62l9-8 9 5 10-9 11 7 9-5"
        stroke="#facc15"
        strokeWidth="3"
        fill="none"
        strokeLinejoin="round"
      />
      <rect x="42" y="74" width="16" height="14" fill="#fef3c7" />
      <rect x="62" y="74" width="16" height="14" fill="#fef3c7" />
    </>
  ),
  sports: (
    <>
      <rect x="6" y="46" width="108" height="42" rx="21" fill="#ea580c" />
      <rect
        x="14"
        y="53"
        width="92"
        height="28"
        rx="14"
        fill="#22c55e"
        stroke="#fff"
        strokeWidth="2"
      />
      <path d="M60 53v28" stroke="#fff" strokeWidth="2" />
      <circle cx="60" cy="67" r="7" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M22 60v14M98 60v14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M60 46V12" stroke="#1f2a6b" strokeWidth="3" strokeLinecap="round" />
      <path d="M61 13q12-6 24 1v15q-12-7-24-1Z" fill="#facc15" />
    </>
  ),
  hostel: (
    <>
      <rect x="16" y="24" width="40" height="64" rx="3" fill="#38bdf8" />
      <rect x="60" y="36" width="44" height="52" rx="3" fill="#0ea5e9" />
      <path d="M12 24h48v-7H12ZM56 36h52v-7H56Z" fill="#0c4a6e" />
      {windows([22, 38], [32, 48, 64])}
      {windows([66, 88], [44, 60])}
      <rect x="74" y="72" width="14" height="16" fill="#facc15" />
    </>
  ),
  senate: (
    <>
      <rect x="38" y="8" width="44" height="80" rx="3" fill="#1d4ed8" />
      <rect x="12" y="52" width="96" height="36" rx="3" fill="#3b82f6" />
      <rect x="34" y="4" width="52" height="7" rx="2" fill="#f7941d" />
      {windows([44, 67], [18, 34])}
      {windows([18, 93], [60])}
      <path d="M36 60h48v-6H36Z" fill="#fff" />
      <path d="M41 60v28M52 60v28M68 60v28M79 60v28" stroke="#fff" strokeWidth="5" />
    </>
  ),
  hall: (
    <>
      <path d="M22 50a38 38 0 0 1 76 0Z" fill="#facc15" />
      <path d="M60 14V3" stroke="#1f2a6b" strokeWidth="3" />
      <path d="M61 3q9-3 18 1v8q-9-4-18-1Z" fill="#ec4899" />
      <rect x="10" y="50" width="100" height="38" rx="3" fill="#ec4899" />
      <rect x="6" y="47" width="108" height="8" rx="3" fill="#fff" />
      <path d="M20 55v33M34 55v33M86 55v33M100 55v33" stroke="#fff" strokeWidth="6" />
      <path d="M46 88V72a14 14 0 0 1 28 0v16Z" fill="#831843" />
      <path d="M44 34l16-7 16 7-16 7Z" fill="#1f2a6b" />
      <path d="M52 38v6q8 5 16 0v-6" fill="#1f2a6b" />
    </>
  ),
};

/** The ground, the sky and the road, with the stretch already travelled in orange. */
function Ground({ wide, opened }: { wide: boolean; opened: number }) {
  const [w, h] = wide ? [1000, 560] : [360, 960];
  const at = places.map(({ id }) => {
    const [x, y, wx, wy] = spots[id];
    return wide ? [(wx / 100) * w, (wy / 100) * h + 20] : [(x / 100) * w, (y / 100) * h + 20];
  }) as [number, number][];
  const road = at.slice(1).map(([x, y], i) => {
    const [a, b] = at[i]!;
    return wide
      ? `M${a} ${b}C${(a + x) / 2 + 20} ${b} ${(a + x) / 2 - 20} ${y} ${x} ${y}`
      : `M${a} ${b}C${a} ${(b + y) / 2 + 14} ${x} ${(b + y) / 2 - 14} ${x} ${y}`;
  });
  const trees = wide
    ? [
        [60, 300],
        [230, 410],
        [370, 320],
        [490, 410],
        [620, 310],
        [740, 430],
        [960, 330],
        [250, 520],
        [500, 520],
        [780, 520],
      ]
    : [
        [330, 60],
        [40, 210],
        [330, 300],
        [30, 420],
        [330, 520],
        [40, 640],
        [330, 730],
        [40, 850],
      ];
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("absolute inset-0 size-full", wide ? "hidden md:block" : "md:hidden")}
    >
      <rect width={w} height={h} fill="#bae6fd" />
      {wide ? (
        <>
          <circle cx="70" cy="70" r="34" fill="#fde047" />
          <path d="M0 210Q180 90 380 190T760 150T1000 90V560H0Z" fill="#86efac" />
          <path d="M0 330Q260 230 520 320T1000 250V560H0Z" fill="#4ade80" />
          <g fill="#fff">
            <path d="M230 70a20 20 0 0 1 38-8 16 16 0 0 1 26 12 12 12 0 0 1-4 22h-56a13 13 0 0 1-4-26Z" />
            <path d="M590 56a18 18 0 0 1 34-7 15 15 0 0 1 24 11 11 11 0 0 1-4 20h-50a12 12 0 0 1-4-24Z" />
          </g>
        </>
      ) : (
        <>
          <path d="M0 40Q90 0 200 36T360 20V960H0Z" fill="#86efac" />
          <path d="M0 330Q120 270 360 340V960H0Z" fill="#4ade80" />
          <path d="M0 680Q200 620 360 690V960H0Z" fill="#34d399" />
        </>
      )}
      {road.map((d, i) => (
        <g key={d} fill="none" strokeLinecap="round">
          <path d={d} stroke="#fff" strokeWidth="30" />
          <path d={d} stroke={i < opened ? "#f7941d" : "#cbd5e1"} strokeWidth="20" />
          <path d={d} stroke="#fff" strokeWidth="3" strokeDasharray="10 12" />
        </g>
      ))}
      {trees.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x! - 3} y={y} width="6" height="16" fill="#92400e" />
          <circle cx={x} cy={y! - 6} r="15" fill="#15803d" />
          <circle cx={x! - 5} cy={y! - 11} r="6" fill="#22c55e" />
        </g>
      ))}
    </svg>
  );
}

export function CampusMap({
  opened,
  chosen,
  fresh,
  onChoose,
}: {
  opened: readonly string[];
  chosen: PlaceId;
  /** The place they have just opened. */
  fresh: PlaceId | null;
  onChoose: (place: PlaceId) => void;
}) {
  const next = nextPlace(opened)?.id;
  return (
    <div className="relative aspect-[360/960] w-full max-w-md overflow-hidden rounded-3xl border-4 border-deep text-[oklch(0.24_0.09_280)] md:aspect-[1000/560] md:max-w-none">
      <Ground wide={false} opened={opened.length} />
      <Ground wide opened={opened.length} />
      <ol>
        {places.map(({ id, name }, index) => {
          const [x, y, wx, wy] = spots[id];
          const open = isOpen(id, opened);
          return (
            <li
              key={id}
              style={
                {
                  "--x": `${x}%`,
                  "--y": `${y}%`,
                  "--wx": `${wx}%`,
                  "--wy": `${wy}%`,
                } as CSSProperties
              }
              className="absolute left-[var(--x)] top-[var(--y)] w-[46%] -translate-x-1/2 -translate-y-1/2 md:left-[var(--wx)] md:top-[var(--wy)] md:w-[17%]"
            >
              <button
                type="button"
                aria-pressed={chosen === id}
                className="group grid w-full justify-items-center rounded-2xl focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.3_0.12_280)]"
                onClick={() => onChoose(id)}
              >
                <span
                  style={{ "--i": index } as CSSProperties}
                  className={cn(
                    "relative block w-4/5 max-w-36 transition-transform group-hover:scale-105",
                    fresh === id ? "game-pop" : id === next && !fresh ? "game-pulse" : "",
                  )}
                >
                  <svg
                    viewBox="0 0 120 92"
                    aria-hidden="true"
                    className={cn("w-full drop-shadow-lg", open ? "" : "brightness-110 grayscale")}
                  >
                    {drawings[id]}
                  </svg>
                  {open ? null : (
                    <span
                      className={cn(
                        "absolute inset-0 m-auto grid size-10 place-content-center rounded-full border-2 border-white text-white",
                        id === next ? "bg-[#c2410c]" : "bg-[#1f2a6b]",
                      )}
                    >
                      <Lock className="size-5" aria-hidden="true" />
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "mt-1 rounded-full border-2 px-2.5 py-0.5 text-center text-sm font-bold leading-tight",
                    chosen === id
                      ? "border-[#1f2a6b] bg-[#1f2a6b] text-white"
                      : "border-white bg-white",
                  )}
                >
                  {name}
                  <span className="sr-only">
                    {open ? ", open" : id === next ? ", next to unlock" : ", locked"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
