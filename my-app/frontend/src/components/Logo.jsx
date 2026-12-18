import { colors, fonts } from "../theme";
import logoMark from "../assets/logo-mark.png";

export default function Logo({ size = 26, textColor = colors.ink }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <img
        src={logoMark}
        alt="Al Jawad"
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.22,
          flexShrink: 0,
          objectFit: "cover",
        }}
      />
      <span
        style={{
          fontFamily: fonts.display,
          fontSize: size * 0.58,
          color: textColor,
          fontWeight: 500,
        }}
      >
        Al Jawad
      </span>
    </div>
  );
}
