import type { DemoCategory } from "../data";

/** Generated SVG artwork so the demo needs no real product photography. */
export default function ProductArt({
  category,
  colors,
  label,
}: {
  category: DemoCategory;
  colors: [string, string];
  label: string;
}) {
  const gid = `g-${category}-${colors[0].slice(1)}`;
  return (
    <svg
      viewBox="0 0 400 300"
      role="img"
      aria-label={`${label} (illustration)`}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${gid})`} />
      <circle cx="320" cy="60" r="90" fill="#fff" opacity="0.05" />
      <g fill="none" stroke="#f3efe4" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity="0.9">
        {category === "flower" && (
          <>
            <path d="M200 215V120" />
            <path d="M200 150c-28-6-46-24-52-48 28 4 46 22 52 48Z" />
            <path d="M200 150c28-6 46-24 52-48-28 4-46 22-52 48Z" />
            <path d="M200 120c-14-18-14-40 0-62 14 22 14 44 0 62Z" />
          </>
        )}
        {category === "thc_cbd" && (
          <>
            <rect x="170" y="130" width="60" height="90" rx="12" />
            <rect x="184" y="104" width="32" height="26" rx="5" />
            <path d="M200 104V76m0 0c-6 0-10-4-10-8" />
            <path d="M182 170h36" />
          </>
        )}
        {category === "edibles" && (
          <>
            <rect x="150" y="140" width="46" height="46" rx="14" />
            <rect x="204" y="140" width="46" height="46" rx="14" />
            <rect x="177" y="100" width="46" height="46" rx="14" />
          </>
        )}
        {category === "vapes" && (
          <>
            <rect x="188" y="70" width="24" height="150" rx="10" />
            <path d="M188 110h24M188 190h24" />
            <path d="M200 52v18" />
          </>
        )}
        {category === "concentrates" && (
          <>
            <ellipse cx="200" cy="150" rx="56" ry="14" />
            <path d="M144 150v56c0 8 25 16 56 16s56-8 56-16v-56" />
            <path d="M176 120c10-10 38-10 48 0" />
          </>
        )}
        {category === "accessories" && (
          <>
            <circle cx="200" cy="150" r="52" />
            <circle cx="200" cy="150" r="30" />
            <circle cx="200" cy="150" r="6" />
          </>
        )}
        {category === "wellness" && (
          <>
            <path d="M200 200c-40-8-62-36-62-70 30 0 54 18 62 44 8-26 32-44 62-44 0 34-22 62-62 70Z" />
            <path d="M200 174v34" />
          </>
        )}
      </g>
      <text
        x="200"
        y="276"
        textAnchor="middle"
        fontSize="15"
        letterSpacing="5"
        fill="#f3efe4"
        opacity="0.55"
        fontFamily="sans-serif"
      >
        DEMO · NOT FOR SALE
      </text>
    </svg>
  );
}
