import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Our own drawings, in the site’s colours, so they follow the display choices too. */
function Scene({
  label,
  box,
  className,
  children,
}: {
  label: string;
  box: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg role="img" aria-label={label} viewBox={box} className={cn("block w-full", className)}>
      {children}
    </svg>
  );
}

const Cloud = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} fill="white">
    <circle cx="18" cy="16" r="14" />
    <circle cx="38" cy="11" r="17" />
    <circle cx="58" cy="17" r="13" />
    <rect x="6" y="15" width="64" height="15" rx="7.5" />
  </g>
);
const Palm = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-4 0C-3-32 0-54 6-76l7 2C8-52 5-30 6 0Z" fill="#8a4b22" />
    <g fill="#1f7a5a">
      <path d="M10-76c-18-16-38-12-46 4 16-8 30-7 46-4Z" />
      <path d="M10-76c-10-22-30-28-44-20 18 1 30 8 44 20Z" />
      <path d="M10-76c18-16 38-12 46 4-16-8-30-7-46-4Z" />
      <path d="M10-76c10-22 30-28 44-20-18 1-30 8-44 20Z" />
      <path d="M10-76c-3-16 2-28 10-34 1 14-2 24-10 34Z" />
    </g>
  </g>
);

/** Two students, seen from behind, walking to the centre in the morning. They carry only a slip. */
export const Morning = ({ className }: { className?: string }) => (
  <Scene
    label="Two students walk to the exam centre early in the morning, each holding a slip"
    box="0 0 640 400"
    {...(className ? { className } : {})}
  >
    <rect width="640" height="400" fill="#cfe9fb" />
    <circle cx="140" cy="196" r="92" fill="#ffd9a8" />
    <circle cx="140" cy="196" r="60" fill="var(--cta)" />
    <Cloud x={40} y={48} />
    <Cloud x={250} y={26} size={0.8} />
    <Cloud x={520} y={56} size={0.9} />
    <path d="M0 250c90-46 180-40 270-8s240 30 370-14v172H0Z" fill="#a9dcc4" />
    <path d="M0 290c140-34 300-26 640-4v114H0Z" fill="#7cc6a4" />
    {/* The centre, with the site’s own arched door. */}
    <rect x="262" y="142" width="286" height="150" rx="4" fill="white" />
    <path d="M250 146 405 88l155 58Z" fill="var(--deep)" />
    <rect x="322" y="152" width="166" height="26" rx="13" fill="var(--primary)" />
    <text
      x="405"
      y="170"
      textAnchor="middle"
      fontSize="15"
      fontWeight="700"
      fill="white"
      fontFamily="inherit"
    >
      EXAM CENTRE
    </text>
    <path d="M372 292v-58a33 33 0 0 1 66 0v58Z" fill="var(--deep)" />
    <path d="M379 292v-57a26 26 0 0 1 52 0v57Z" fill="#ffe3bf" />
    <path d="M379 292v-57a26 26 0 0 1 12-22v79Z" fill="var(--cta)" />
    {[290, 470].map((x) => (
      <g key={x}>
        <path d={`M${x} 250v-26a22 22 0 0 1 44 0v26Z`} fill="var(--sky)" />
        <path d={`M${x + 22} 202v48M${x} 228h44`} stroke="white" strokeWidth="3" />
      </g>
    ))}
    <path d="M372 292h66l110 108H262Z" fill="#f6dfc0" />
    <path d="M405 300v12m0 14v16m0 16v20" stroke="white" strokeWidth="5" strokeLinecap="round" />
    <Palm x={222} y={300} size={1.15} />
    <Palm x={592} y={304} size={1.3} />
    <Walker x={330} y={388} dress />
    <Walker x={466} y={392} />
  </Scene>
);

function Walker({ x, y, dress = false }: { x: number; y: number; dress?: boolean }) {
  const skin = dress ? "#7a4526" : "#63361d";
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="0" rx="26" ry="5" fill="black" opacity="0.14" />
      <path d="M-8-40v36M9-40v30" stroke={skin} strokeWidth="9" strokeLinecap="round" />
      <path d="M-13-3h11M5-9h11" stroke="var(--deep)" strokeWidth="7" strokeLinecap="round" />
      <path
        d="M20-84c8 8 11 18 9 28"
        stroke={skin}
        strokeWidth="8"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M-20-84c-7 8-9 18-8 28"
        stroke={skin}
        strokeWidth="8"
        strokeLinecap="round"
        fill="none"
      />
      <rect
        x="21"
        y="-64"
        width="17"
        height="23"
        rx="2"
        fill="white"
        stroke="var(--primary)"
        strokeWidth="2"
      />
      <path d="M25-57h9m-9 5h9m-9 5h6" stroke="var(--primary)" strokeWidth="1.6" />
      <path d="M-20-92c4-8 36-8 40 0l3 16-8 3v31h-30v-31l-8-3Z" fill="white" />
      {dress ? (
        <path d="M-13-90h6v14H7v-14h6v18l8 40h-42l8-40Z" fill="var(--primary)" />
      ) : (
        <path d="M-15-52h30v22H3v-8h-6v8h-12Z" fill="var(--deep)" />
      )}
      <path d="M-5-104H5v12H-5Z" fill={skin} />
      <circle cx="0" cy="-114" r="14" fill={skin} />
      <path d="M-15-112a15 15 0 0 1 30 0c0 7-4 11-9 12H-6c-5-1-9-5-9-12Z" fill="#1c1838" />
      {dress ? <circle cx="0" cy="-131" r="7" fill="#1c1838" /> : null}
    </g>
  );
}

export const Night = () => (
  <Scene
    label="A tidy bedroom at night, with an alarm clock and an exam slip on the table"
    box="0 0 480 320"
  >
    <rect width="480" height="320" fill="#2a2560" />
    <rect y="262" width="480" height="58" fill="#1d1848" />
    <path d="M52 168V88a54 54 0 0 1 108 0v80Z" fill="#6f7bd0" />
    <path d="M60 162V89a46 46 0 0 1 92 0v73Z" fill="#171340" />
    <path d="M118 74a24 24 0 1 0 14 38 20 20 0 0 1-14-38Z" fill="#ffe3bf" />
    <g fill="white">
      <circle cx="78" cy="84" r="2.4" />
      <circle cx="90" cy="142" r="2" />
      <circle cx="140" cy="140" r="2.4" />
      <circle cx="96" cy="62" r="1.8" />
    </g>
    {/* The bed */}
    <rect x="186" y="150" width="16" height="122" rx="6" fill="#8a4b22" />
    <rect x="440" y="184" width="14" height="88" rx="6" fill="#8a4b22" />
    <rect x="196" y="222" width="250" height="34" rx="8" fill="white" />
    <rect x="206" y="188" width="70" height="36" rx="14" fill="white" />
    <circle cx="244" cy="188" r="20" fill="#7a4526" />
    <path d="M222 190c-2-24 34-32 44-8-12-4-30-2-44 8Z" fill="#110e28" />
    <path
      d="M236 192q5 4 10 0"
      stroke="#110e28"
      strokeWidth="2.4"
      fill="none"
      strokeLinecap="round"
    />
    <path d="M262 206c30-20 120-22 184-2v36H262Z" fill="var(--cta)" />
    <path d="M262 206c12-6 26-10 40-12v46h-40Z" fill="#ffd9a8" />
    <g fill="#ffe3bf" fontWeight="700" fontFamily="inherit">
      <text x="284" y="158" fontSize="20">
        z
      </text>
      <text x="304" y="136" fontSize="27">
        z
      </text>
      <text x="330" y="108" fontSize="35">
        z
      </text>
    </g>
    {/* The table */}
    <rect x="38" y="226" width="124" height="10" rx="4" fill="#a8622f" />
    <path d="M52 236v36M148 236v36" stroke="#8a4b22" strokeWidth="8" />
    <circle cx="74" cy="206" r="19" fill="white" stroke="var(--cta)" strokeWidth="6" />
    <path d="M74 196v10l7 5" stroke="#2a2560" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <path d="M60 186l-7-6m35 6 7-6" stroke="var(--cta)" strokeWidth="6" strokeLinecap="round" />
    <g transform="rotate(-6 126 206)">
      <rect x="106" y="186" width="42" height="40" rx="3" fill="white" />
      <path
        d="M113 195h28m-28 8h28m-28 8h16"
        stroke="#4d6fd6"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  </Scene>
);

/** An invented slip. It must never look like a real one. */
export const Slip = () => (
  <Scene label="A printed exam slip with a tick beside it" box="0 0 320 300">
    <g transform="rotate(-5 160 150)">
      <rect
        x="64"
        y="26"
        width="186"
        height="238"
        rx="12"
        fill="white"
        stroke="var(--border)"
        strokeWidth="3"
      />
      <path d="M64 38a12 12 0 0 1 12-12h162a12 12 0 0 1 12 12v30H64Z" fill="var(--primary)" />
      <text
        x="157"
        y="54"
        textAnchor="middle"
        fontSize="17"
        fontWeight="700"
        fill="white"
        fontFamily="inherit"
      >
        MY EXAM SLIP
      </text>
      <rect x="82" y="86" width="50" height="58" rx="6" fill="#cfe9fb" />
      <circle cx="107" cy="107" r="11" fill="#7a4526" />
      <path d="M88 144c2-16 9-22 19-22s17 6 19 22Z" fill="var(--cta)" />
      <g fontSize="13" fontWeight="600" fill="#373070" fontFamily="inherit">
        <text x="146" y="99">
          Name
        </text>
        <text x="146" y="127">
          Date
        </text>
        <text x="82" y="170">
          Time
        </text>
        <text x="82" y="200">
          Centre
        </text>
      </g>
      <path
        d="M146 108h84M146 136h84M126 166h104M136 196h94"
        stroke="#c9d6ee"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M84 222v24m6-24v24m5-24v24m8-24v24m5-24v24m9-24v24m5-24v24m7-24v24m6-24v24"
        stroke="#373070"
        strokeWidth="3"
      />
    </g>
    <circle cx="246" cy="236" r="38" fill="#1f7a5a" stroke="white" strokeWidth="7" />
    <path
      d="m229 237 12 12 22-24"
      stroke="white"
      strokeWidth="8"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Scene>
);

/** An invented question, laid out as a computer test usually is. */
export const Computer = () => (
  <Scene
    label="A computer screen showing an example question with options A to D"
    box="0 0 480 340"
  >
    <path d="M196 268h88l10 38H186Z" fill="#9fb0d6" />
    <rect x="150" y="302" width="180" height="14" rx="7" fill="#8093c2" />
    <rect x="34" y="18" width="412" height="256" rx="18" fill="var(--deep)" />
    <rect x="48" y="32" width="384" height="226" rx="8" fill="white" />
    <path d="M48 40a8 8 0 0 1 8-8h368a8 8 0 0 1 8 8v24H48Z" fill="var(--primary)" />
    <g fontFamily="inherit" fontWeight="700">
      <text x="62" y="54" fontSize="14" fill="white">
        Example question
      </text>
      <text x="418" y="54" fontSize="14" fill="white" textAnchor="end">
        1:42:10 left
      </text>
      <text x="66" y="92" fontSize="17" fill="#373070">
        Which gas do plants take in to
      </text>
      <text x="66" y="113" fontSize="17" fill="#373070">
        make food?
      </text>
      {["Oxygen", "Carbon dioxide", "Nitrogen", "Hydrogen"].map((name, i) => (
        <g key={name}>
          <rect
            x="66"
            y={126 + i * 30}
            width="236"
            height="25"
            rx="12.5"
            fill={i === 1 ? "var(--cta)" : "#eaf4fd"}
          />
          <text x="82" y={143.5 + i * 30} fontSize="14" fill="#1c1838">
            {"ABCD"[i]}. {name}
          </text>
        </g>
      ))}
    </g>
    {Array.from({ length: 20 }, (_, i) => (
      <rect
        key={i}
        x={322 + (i % 5) * 20}
        y={128 + Math.floor(i / 5) * 21}
        width="15"
        height="15"
        rx="4"
        fill={i < 8 ? "#1f7a5a" : i === 8 ? "var(--cta)" : "#d5e2f4"}
      />
    ))}
    <rect x="322" y="218" width="95" height="24" rx="12" fill="#373070" />
    <text
      x="369.5"
      y="235"
      fontSize="13"
      fontWeight="700"
      fill="white"
      textAnchor="middle"
      fontFamily="inherit"
    >
      Next
    </text>
  </Scene>
);

/** The gate of a university that we made up, with two new students arriving. */
export const Campus = ({ className }: { className?: string }) => (
  <Scene
    label="Two students arrive at a university gate, with a clock tower behind it"
    box="0 0 640 400"
    {...(className ? { className } : {})}
  >
    <rect width="640" height="400" fill="#cfe9fb" />
    <circle cx="520" cy="92" r="58" fill="#ffd9a8" />
    <circle cx="520" cy="92" r="36" fill="var(--cta)" />
    <Cloud x={60} y={50} />
    <Cloud x={360} y={30} size={0.8} />
    <path d="M0 262c120-44 260-34 360-8s190 20 280-6v152H0Z" fill="#a9dcc4" />
    {/* Clock tower and halls */}
    <rect x="86" y="180" width="468" height="104" fill="white" />
    <path d="M74 184h492l-22-30H96Z" fill="var(--primary)" />
    <rect x="286" y="78" width="68" height="206" fill="white" />
    <path d="M276 82 320 36l44 46Z" fill="var(--deep)" />
    <circle cx="320" cy="116" r="21" fill="white" stroke="var(--cta)" strokeWidth="6" />
    <path
      d="M320 104v12l9 6"
      stroke="var(--deep)"
      strokeWidth="4"
      fill="none"
      strokeLinecap="round"
    />
    {[112, 170, 228, 376, 434, 492].map((x) => (
      <path key={x} d={`M${x} 262v-32a18 18 0 0 1 36 0v32Z`} fill="var(--sky)" />
    ))}
    <path d="M0 296c160-30 420-26 640-4v108H0Z" fill="#7cc6a4" />
    <path d="M262 290h116l96 110H166Z" fill="#f6dfc0" />
    {/* The gate */}
    <rect x="176" y="222" width="34" height="112" rx="4" fill="var(--deep)" />
    <rect x="430" y="222" width="34" height="112" rx="4" fill="var(--deep)" />
    <path d="M176 238c70-62 218-62 288 0v-22c-70-60-218-60-288 0Z" fill="var(--deep)" />
    <rect x="246" y="176" width="148" height="30" rx="15" fill="var(--cta)" />
    <text
      x="320"
      y="197"
      textAnchor="middle"
      fontSize="17"
      fontWeight="700"
      fill="#1c1838"
      fontFamily="inherit"
    >
      UNIVERSITY
    </text>
    <Palm x={92} y={330} size={1.25} />
    <Palm x={556} y={332} size={1.15} />
    <Walker x={286} y={388} />
    <Walker x={372} y={392} dress />
  </Scene>
);

/** The message that candidates sent in 2026. The reply is left blank, because results differ. */
export const TextMessage = () => (
  <Scene label="A phone showing the message UTMERESULT sent to 55019" box="0 0 260 330">
    <rect x="42" y="10" width="176" height="310" rx="28" fill="var(--deep)" />
    <rect x="52" y="24" width="156" height="282" rx="16" fill="white" />
    <path d="M52 40a16 16 0 0 1 16-16h124a16 16 0 0 1 16 16v28H52Z" fill="var(--primary)" />
    <text
      x="130"
      y="54"
      textAnchor="middle"
      fontSize="17"
      fontWeight="700"
      fill="white"
      fontFamily="inherit"
    >
      To: 55019
    </text>
    <path
      d="M78 92h104a14 14 0 0 1 14 14v26a14 14 0 0 1-14 14h-6l8 12-24-12H78a14 14 0 0 1-14-14v-26a14 14 0 0 1 14-14Z"
      fill="var(--cta)"
    />
    <text
      x="130"
      y="124"
      textAnchor="middle"
      fontSize="14"
      fontWeight="700"
      fill="#1c1838"
      fontFamily="inherit"
    >
      UTMERESULT
    </text>
    <path
      d="M78 178h96a14 14 0 0 1 14 14v62a14 14 0 0 1-14 14H98l-22 12 6-12h-4a14 14 0 0 1-14-14v-62a14 14 0 0 1 14-14Z"
      fill="#e3effb"
    />
    <path
      d="M80 198h88M80 214h88M80 230h70M80 246h44"
      stroke="#9db7e8"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <rect x="106" y="292" width="48" height="5" rx="2.5" fill="#b9cdec" />
  </Scene>
);

/** An invented letter. It must never look like a real one. */
export const OfferLetter = () => (
  <Scene label="An open envelope with an offer letter and a tick" box="0 0 340 290">
    <path d="M40 130 170 44l130 86v132H40Z" fill="#ffd9a8" />
    <rect x="74" y="26" width="192" height="190" rx="10" fill="white" />
    <text
      x="170"
      y="62"
      textAnchor="middle"
      fontSize="19"
      fontWeight="700"
      fill="#373070"
      fontFamily="inherit"
    >
      MY OFFER
    </text>
    <path
      d="M98 84h144M98 104h144M98 124h96"
      stroke="#c9d6ee"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <path
      d="M40 130 170 212 300 130v122a14 14 0 0 1-14 14H54a14 14 0 0 1-14-14Z"
      fill="var(--cta)"
    />
    <path d="M42 262l98-70m60 0 98 70" stroke="#c96a16" strokeWidth="4" strokeLinecap="round" />
    <circle cx="272" cy="70" r="36" fill="#1f7a5a" stroke="white" strokeWidth="7" />
    <path
      d="m256 71 11 11 21-23"
      stroke="white"
      strokeWidth="8"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Scene>
);

export const Signpost = () => (
  <Scene label="A signpost pointing to several different roads" box="0 0 320 300">
    <path d="M0 236c70-30 130-26 190-12s90 10 130-4v80H0Z" fill="#a9dcc4" />
    <path
      d="M150 300c-6-40-60-46-150-52v-14c100 4 160 8 172 34 14-30 70-40 148-50v14c-76 12-118 26-116 68Z"
      fill="#f6dfc0"
    />
    <rect x="154" y="40" width="14" height="216" rx="5" fill="#8a4b22" />
    <g fontFamily="inherit" fontWeight="700" fontSize="16">
      <path d="M150 60h118l24 21-24 21H150Z" fill="var(--primary)" />
      <text x="214" y="87" textAnchor="middle" fill="white">
        University
      </text>
      <path d="M172 116H54L30 137l24 21h118Z" fill="var(--cta)" />
      <text x="108" y="143" textAnchor="middle" fill="#1c1838">
        Polytechnic
      </text>
      <path d="M150 172h112l24 21-24 21H150Z" fill="var(--deep)" />
      <text x="212" y="199" textAnchor="middle" fill="white">
        Diploma
      </text>
    </g>
  </Scene>
);

/** Four subject books on the way through a door marked with a tick. */
export const RightSubjects = ({ className }: { className?: string }) => (
  <Scene
    label="A stack of four subject books beside an open door with a tick above it"
    box="0 0 440 260"
    {...(className ? { className } : {})}
  >
    <ellipse cx="220" cy="240" rx="200" ry="12" fill="black" opacity="0.18" />
    <path d="M272 238v-96a58 58 0 0 1 116 0v96Z" fill="var(--cta)" />
    <path d="M282 238v-95a48 48 0 0 1 96 0v95Z" fill="#ffe3bf" />
    <path d="M282 238v-95a48 48 0 0 1 26-43v138Z" fill="var(--primary)" />
    <circle cx="299" cy="176" r="4" fill="var(--cta)" />
    <circle cx="330" cy="50" r="30" fill="#1f7a5a" stroke="white" strokeWidth="6" />
    <path
      d="m317 51 9 9 18-20"
      stroke="white"
      strokeWidth="7"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M226 160h28m0 0-11-11m11 11-11 11"
      stroke="white"
      strokeWidth="6"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {(
      [
        ["Use of English", "var(--primary)", "white", 44, 198],
        ["Subject 2", "var(--cta)", "#1c1838", 58, 158],
        ["Subject 3", "#a9dcc4", "#1c1838", 40, 118],
        ["Subject 4", "#cfe9fb", "#1c1838", 54, 78],
      ] as const
    ).map(([name, fill, ink, x, y]) => (
      <g key={name}>
        <rect x={x} y={y} width="158" height="38" rx="7" fill={fill} />
        <path d={`M${x + 12} ${y + 31}h142`} stroke="white" strokeWidth="5" opacity="0.75" />
        <text x={x + 14} y={y + 20} fontSize="15" fontWeight="700" fill={ink} fontFamily="inherit">
          {name}
        </text>
      </g>
    ))}
  </Scene>
);
