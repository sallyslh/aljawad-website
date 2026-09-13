import { colors } from "../theme";

// Traced from the real Al Jawad emblem (potrace) into its underlying stroke
// contours, so the mark can be animated as if a pen is drawing it live —
// each contour reveals via stroke-dashoffset, then the whole mark
// cross-fades into the solid brand mark once the line-drawing settles.
const OUTER = "M 143.627 22.075 C 111.934 27.654, 85.472 41.458, 62.403 64.446 C 40.882 85.891, 29.213 107.301, 22.721 137.251 L 20.500 147.500 20.500 295 L 20.500 442.500 22.711 450.732 C 29.942 477.649, 46.404 495.941, 71.186 504.596 L 79.500 507.500 245.268 507.767 L 411.036 508.035 410.755 324.767 L 410.474 141.500 407.809 131.500 C 394.149 80.229, 359.743 42.562, 311.988 26.598 C 292.564 20.104, 290.954 19.991, 219.119 20.081 C 160.146 20.154, 153.550 20.329, 143.627 22.075";
const INNER = "M 164.500 46.047 C 105.196 49.400, 57.790 88.556, 47.421 142.750 C 45.164 154.544, 45.317 436.561, 47.584 445.356 C 52.153 463.074, 66.528 477.170, 83.799 480.866 C 87.615 481.682, 130.662 482, 237.549 482 L 386 482 386 317.631 C 386 138.464, 386.209 145.496, 380.339 127.500 C 365.886 83.197, 326.209 50.687, 280.919 46.040 C 269.633 44.881, 185.016 44.887, 164.500 46.047";
const SWOOSH = "M 165 99.752 C 165 119.228, 165.982 120.147, 179.598 113.419 L 186.846 109.838 226.173 110.246 C 269.932 110.700, 270.656 110.793, 285.500 117.860 C 300.398 124.953, 311.625 136.384, 319.520 152.500 C 326.829 167.421, 327.216 170.020, 327.730 207.750 L 328.183 241 236.841 241.031 C 186.397 241.048, 142.289 241.479, 138.328 241.994 C 106.762 246.095, 83 268.573, 83 294.331 L 83 299.242 89.926 292.709 C 103.397 280, 117.684 272.147, 133.128 268.960 C 142.044 267.120, 147.627 267.026, 247.818 267.013 L 353.136 267 352.759 218.250 C 352.396 171.194, 352.304 169.222, 350.114 161.500 C 339.656 124.621, 315.240 99.270, 279 87.666 C 272.810 85.684, 269.937 85.568, 218.750 85.244 L 165 84.903 165 99.752";
const LOOP = "M 137.500 288.643 C 99.943 296.584, 71.863 331.591, 71.842 370.500 C 71.830 393.276, 79.753 411.991, 96.443 428.609 C 104.359 436.491, 106.999 438.410, 116.046 442.856 C 131.035 450.224, 135.328 451.149, 157.250 451.737 L 176 452.241 176 439.216 L 176 426.191 157.750 425.781 C 137.535 425.327, 134.107 424.571, 123.625 418.248 C 83.449 394.011, 90.172 333.516, 134.985 316.041 L 141.500 313.500 247 313 L 352.500 312.500 352.780 299.750 L 353.060 287 248.780 287.082 C 160.758 287.150, 143.409 287.394, 137.500 288.643";
const DOT = "M 224.886 366.250 L 214.114 377.500 225.551 388.989 L 236.988 400.478 247.994 389.506 C 254.047 383.471, 259 378.069, 259 377.500 C 259 376.232, 237.826 355, 236.562 355 C 236.065 355, 230.810 360.063, 224.886 366.250";
const FULL = `${OUTER} ${INNER} ${SWOOSH} ${LOOP} ${DOT}`;

export default function AnimatedLogoMark({ size = 200, color = colors.bg }) {
  return (
    <svg
      width={size}
      height={size * (527 / 430)}
      viewBox="0 0 430 527"
      fill="none"
      style={{ display: "block" }}
    >
      <style>{`
        @keyframes aj-mark-draw { to { stroke-dashoffset: 0; } }
        @keyframes aj-mark-dot-in { to { opacity: 1; transform: scale(1); } }
        @keyframes aj-mark-fill-in { to { opacity: 1; } }
        @keyframes aj-mark-stroke-out { to { opacity: 0; } }
        .aj-mark-stroke { fill: none; stroke: ${color}; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; }
        .aj-mark-p0 { stroke-dasharray: 100; stroke-dashoffset: 100; animation: aj-mark-draw 0.55s cubic-bezier(0.65,0,0.35,1) 0s forwards; }
        .aj-mark-p1 { stroke-dasharray: 100; stroke-dashoffset: 100; animation: aj-mark-draw 0.4s cubic-bezier(0.65,0,0.35,1) 0.29s forwards; }
        .aj-mark-p2 { stroke-dasharray: 100; stroke-dashoffset: 100; animation: aj-mark-draw 0.72s cubic-bezier(0.65,0,0.35,1) 0.56s forwards; }
        .aj-mark-p3 { stroke-dasharray: 100; stroke-dashoffset: 100; animation: aj-mark-draw 0.48s cubic-bezier(0.65,0,0.35,1) 1.12s forwards; }
        .aj-mark-strokes { animation: aj-mark-stroke-out 0.32s ease 1.6s forwards; }
        .aj-mark-dot { opacity: 0; transform: scale(0.2); transform-origin: 236px 378px; animation: aj-mark-dot-in 0.24s cubic-bezier(0.34,1.56,0.64,1) 1.52s forwards; }
        .aj-mark-fill { opacity: 0; animation: aj-mark-fill-in 0.32s ease 1.6s forwards; }
        @media (prefers-reduced-motion: reduce) {
          .aj-mark-p0, .aj-mark-p1, .aj-mark-p2, .aj-mark-p3, .aj-mark-strokes, .aj-mark-dot, .aj-mark-fill {
            animation: none !important; opacity: 1 !important; stroke-dashoffset: 0 !important; transform: none !important;
          }
        }
      `}</style>

      <g className="aj-mark-strokes">
        <path className="aj-mark-stroke aj-mark-p0" d={OUTER} pathLength="100" />
        <path className="aj-mark-stroke aj-mark-p1" d={INNER} pathLength="100" />
        <path className="aj-mark-stroke aj-mark-p2" d={SWOOSH} pathLength="100" />
        <path className="aj-mark-stroke aj-mark-p3" d={LOOP} pathLength="100" />
        <path className="aj-mark-stroke aj-mark-dot" d={DOT} fill={color} stroke="none" />
      </g>

      <path className="aj-mark-fill" d={FULL} fill={color} fillRule="evenodd" />
    </svg>
  );
}
