import { useId } from "react";

/**
 * "MATMAP", drawn in the same lettering as the logo (public/logo.svg) so it doesn't depend on a font.
 * "MAT" takes the text colour; "MAP" is striped in belt colours (the `.belt-*` fills in index.css).
 */
const M = "M0 28V0h6l5.5 12L17 0h6v28h-6V12l-3.5 9h-4L6 12v16z";
const A = "M0 28L6 0h8l6 28h-6l-1.3-6H7.3L6 28zM8.6 16h2.8L10 9z";
const T = "M0 0h18v6h-6v22H6V6H0z";
const P = "M0 0h13l5 5v7l-5 5H6v11H0zM6 6v5h5l1-1V7l-1-1z";

/** Letters at their x positions. */
const letters = (set: [string, number][]) =>
  set.map(([d, x]) => (
    <path
      key={x}
      d={d}
      transform={`translate(${x} 0)`}
      clipRule="evenodd"
      fillRule="evenodd"
    />
  ));

export function Wordmark({
  className = "",
  stacked = false,
}: {
  className?: string;
  /** "MAP" under "MAT", for narrow screens. */
  stacked?: boolean;
}) {
  // Both layouts are in the page at once, so each needs its own clip path.
  const clipId = useId();
  // Where "MAP" starts: after "MAT", or on the line below it.
  const x = stacked ? 0 : 66;
  const y = stacked ? 31 : 0;
  return (
    <svg
      viewBox={stacked ? "0 0 65 59" : "0 0 131 28"}
      role="img"
      aria-label="Mat Map"
      className={className}
    >
      <g fill="currentColor">
        {letters([
          [M, 0],
          [A, 25],
          [T, 46],
        ])}
      </g>
      <g transform={`translate(${x} ${y})`}>
        <clipPath id={clipId}>
          {letters([
            [M, 0],
            [A, 25],
            [P, 47],
          ])}
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
          <g transform="rotate(-27.5 32.5 14)">
            <rect
              className="belt-black"
              x="-26"
              y="-30"
              width="120"
              height="33"
            />
            <rect
              className="belt-brown"
              x="-26"
              y="3"
              width="120"
              height="11"
            />
            <rect
              className="belt-purple"
              x="-26"
              y="14"
              width="120"
              height="11"
            />
            <rect
              className="belt-blue"
              x="-26"
              y="25"
              width="120"
              height="33"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
