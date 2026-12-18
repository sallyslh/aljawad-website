import { colors, fonts } from "../theme";
import logoMark from "../assets/logo-mark.png";
import logoMarkWhite from "../assets/logo-mark-white.png";

// variant "light": just the white emblem with no navy square behind it, for
// dark backgrounds such as the homepage film. The default keeps the square so
// the mark stays visible on light pages.
export default function Logo({ size = 26, textColor = colors.ink, variant = "default" }) {
  const light = variant === "light";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: light ? 10 : 8 }}>
      <img
        src={light ? logoMarkWhite : logoMark}
        alt="Al Jawad"
        style={{
          width: size,
          height: size,
          borderRadius: light ? 0 : size * 0.22,
          flexShrink: 0,
          objectFit: light ? "contain" : "cover",
        }}
      />
      <span
        style={{
          fontFamily: fonts.brand,
          fontSize: size * 0.72,
          color: textColor,
          fontWeight: 600,
          letterSpacing: 0.6,
          lineHeight: 1,
        }}
      >
        Al Jawad
      </span>
    </div>
  );
}
