import { useEffect, useState } from "react";
import { colors, fonts } from "../theme";
import AnimatedLogoMark from "./AnimatedLogoMark";

const DISPLAY_MS = 3100;

export default function SplashScreen({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const leaveTimer = setTimeout(() => setLeaving(true), DISPLAY_MS);
    const doneTimer = setTimeout(onDone, DISPLAY_MS + 400);
    return () => {
      clearTimeout(leaveTimer);
      clearTimeout(doneTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const skip = () => {
    setLeaving(true);
    setTimeout(onDone, 500);
  };

  return (
    <div
      onClick={skip}
      style={{
        position: "fixed",
        inset: 0,
        background: colors.ink,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        cursor: "pointer",
        opacity: leaving ? 0 : 1,
        transition: "opacity 0.4s ease",
      }}
    >
      <style>{`
        @keyframes aj-splash-word-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes aj-splash-write { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
        .aj-splash-word { opacity: 0; animation: aj-splash-word-in 0.6s ease both; }
        .aj-splash-tagline { position: relative; display: inline-block; }
        .aj-splash-tagline span {
          display: inline-block;
          animation: aj-splash-write 0.5s cubic-bezier(0.65,0,0.35,1) 2.2s both;
        }
        @media (prefers-reduced-motion: reduce) {
          .aj-splash-word, .aj-splash-tagline span { animation: none !important; opacity: 1 !important; clip-path: none !important; }
        }
      `}</style>

      <AnimatedLogoMark size={160} color={colors.bg} />

      <p
        className="aj-splash-word"
        style={{
          fontFamily: fonts.brand,
          fontSize: 30,
          fontWeight: 600,
          letterSpacing: 7,
          color: colors.bg,
          margin: "18px 0 0",
          animationDelay: "1.75s",
        }}
      >
        AL JAWAD
      </p>
      <p
        className="aj-splash-word"
        dir="rtl"
        style={{
          fontFamily: fonts.arabic,
          fontSize: 58,
          fontWeight: 700,
          lineHeight: 1.35,
          color: colors.gold,
          textShadow: "0 2px 18px rgba(233,177,107,.35)",
          margin: "0 0 12px",
          animationDelay: "1.85s",
        }}
      >
        الجواد
      </p>
      <div
        className="aj-splash-word"
        style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 26, animationDelay: "2s" }}
      >
        <span style={{ width: 26, height: 1, background: colors.gold }} />
        <span style={{ fontSize: 12, letterSpacing: 3, color: colors.gold }}>EST 1992</span>
        <span style={{ width: 26, height: 1, background: colors.gold }} />
      </div>

      <p
        className="aj-splash-tagline"
        style={{
          fontFamily: fonts.script,
          fontSize: "clamp(28px, 8vw, 40px)",
          color: colors.gold,
          margin: 0,
        }}
      >
        <span>From Tyre, with love</span>
      </p>
    </div>
  );
}
