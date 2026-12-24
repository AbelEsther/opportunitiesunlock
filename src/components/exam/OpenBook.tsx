/** Our own drawing of a book whose pages fly away as birds. It is not the cover, which belongs to JAMB. */
export function OpenBook({ className }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="An open book with its pages flying up as birds"
      viewBox="0 0 440 340"
      className={className}
    >
      <circle cx="220" cy="172" r="128" fill="var(--primary)" opacity="0.45" />
      <circle cx="220" cy="172" r="88" fill="var(--sky)" opacity="0.4" />
      <g fill="#ffe3bf">
        <circle cx="66" cy="70" r="3" />
        <circle cx="384" cy="112" r="3" />
        <circle cx="40" cy="186" r="2.5" />
        <circle cx="404" cy="214" r="2.5" />
        <circle cx="128" cy="30" r="2.5" />
      </g>
      {/* Loose pages on the way up */}
      <path d="M176 196l34-10 6 30-34 10Z" fill="white" opacity="0.95" />
      <path d="M184 202l19-6m-17 13 19-6" stroke="#9db7e8" strokeWidth="3" strokeLinecap="round" />
      <path d="M246 164l30 9-8 27-30-9Z" fill="#ffd9a8" />
      <path
        d="M252 173l16 5m-18 3 16 5"
        stroke="var(--cta)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Bird x={150} y={128} size={1.25} colour="white" />
      <Bird x={300} y={104} size={1.5} colour="var(--cta)" />
      <Bird x={214} y={70} size={1.05} colour="#ffd9a8" />
      <Bird x={352} y={46} size={0.85} colour="white" />
      <Bird x={92} y={52} size={0.8} colour="var(--cta)" />
      {/* The book */}
      <path
        d="M62 250c56-24 114-20 158 10 44-30 102-34 158-10v52c-56-20-114-16-158 12-44-28-102-32-158-12Z"
        fill="var(--cta)"
      />
      <path d="M74 238c52-20 104-14 146 16v44c-42-26-94-30-146-14Z" fill="white" />
      <path d="M366 238c-52-20-104-14-146 16v44c42-26 94-30 146-14Z" fill="#eaf4fd" />
      <path d="M220 254v44" stroke="#b9cdec" strokeWidth="3" />
      <path
        d="M96 248c34-9 68-6 100 10M96 262c34-9 68-6 100 10M344 248c-34-9-68-6-100 10M344 262c-34-9-68-6-100 10"
        stroke="#9db7e8"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

const Bird = ({ x, y, size, colour }: { x: number; y: number; size: number; colour: string }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} fill={colour}>
    <path d="M0 6C-8-10-24-16-36-10c10 1 18 7 22 16-6 0-10 2-14 6 10 2 20 0 28-6Z" />
    <path d="M0 6C4-10 16-20 30-18c-10 4-14 12-16 22 4 0 8 2 12 5-8 3-18 2-26-3Z" />
  </g>
);
