import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { colors, fonts } from "../theme";
import Logo from "./Logo";
import { MENU_ITEMS } from "../data/menuData";
import useReveal from "../useReveal";

// Hero film: put it at public/media/hero.mp4 (+ hero-poster.png). Until it
// exists, a slow-moving dish photo is shown instead.
const HERO_VIDEO = "/media/hero.mp4";
const HERO_POSTER = "/media/hero-poster.jpg";
const FALLBACK_ID = "mashawi__mixed-grills-with-lamb-chops";

const MARQUEE = ["Hummus", "Mixed Grill", "Makanek", "Fattoush", "Lamb Chops", "Shish Tawouk", "Kebbeh", "Fresh Seafood"];
const YEARS = new Date().getFullYear() - 1992;
const DISHES = Math.floor(MENU_ITEMS.length / 10) * 10;
const ARCHES = [
  { id: "mashawi__mixed-grilled", label: "The grill" },
  { id: "cold-appetizers__hummus", label: "The mezze" },
  { id: "sea-food__thai-butter-shrimps", label: "The sea" },
]
  .map((a) => ({ ...a, ...(MENU_ITEMS.find((d) => d.id === a.id) || {}) }))
  .filter((a) => a.photo);

function Stat({ value, suffix = "", text, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || text) return undefined;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.textContent = calm ? `${value}${suffix}` : `0${suffix}`;
    if (calm) return undefined;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / 1600);
        el.textContent = `${Math.round(value * (1 - Math.pow(1 - k, 3)))}${suffix}`;
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, suffix, text]);
  return (
    <div>
      <div ref={ref} style={{ fontFamily: fonts.display, fontWeight: 300, fontSize: 46, lineHeight: 1, color: colors.gold }}>{text || `${value}${suffix}`}</div>
      <div style={{ fontSize: 12, letterSpacing: 1.5, textTransform: "uppercase", color: "rgba(255,255,255,.6)", marginTop: 8 }}>{label}</div>
    </div>
  );
}

const scrollToMenu = () => {
  document.getElementById("menu")?.scrollIntoView({ behavior: "smooth", block: "start" });
};

export default function HomePage() {
  const mediaRef = useRef(null);
  const copyRef = useRef(null);
  const barRef = useRef(null);
  const videoRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const fallback = MENU_ITEMS.find((d) => d.id === FALLBACK_ID)?.photo;
  useReveal([]);

  // Start the film immediately; if the browser held it back, start on the first touch or click.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return undefined;
    v.muted = true;
    const go = () => v.play().catch(() => {});
    go();
    window.addEventListener("pointerdown", go, { once: true });
    window.addEventListener("scroll", go, { once: true, passive: true });
    return () => { window.removeEventListener("pointerdown", go); window.removeEventListener("scroll", go); };
  }, []);

  // Parallax on the film, fade-out of the headline, and a thin progress line.
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const h = window.innerHeight;
      if (barRef.current) {
        const max = document.documentElement.scrollHeight - h;
        barRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      }
      if (calm || y > h * 1.2) return;
      if (mediaRef.current) mediaRef.current.style.transform = `translate3d(0, ${y * 0.32}px, 0) scale(${1 + y / h / 8})`;
      if (copyRef.current) {
        copyRef.current.style.opacity = String(Math.max(0, 1 - y / (h * 0.55)));
        copyRef.current.style.transform = `translate3d(0, ${y * -0.12}px, 0)`;
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  return (
    <div style={{ fontFamily: fonts.body, color: colors.ink }}>
      <style>{`
        @keyframes aj-kenburns { from { transform: scale(1); } to { transform: scale(1.09); } }
        @keyframes aj-cue { 0%,100% { transform: translateY(0); opacity: .9; } 50% { transform: translateY(8px); opacity: .45; } }
        @keyframes aj-line { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes aj-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .aj-marquee { display: flex; width: max-content; animation: aj-marquee 46s linear infinite; }
        .aj-arch { transition: transform .6s cubic-bezier(.16,1,.3,1); }
        .aj-arch:hover { transform: translateY(-8px); }
        @keyframes aj-rise { from { opacity: 0; transform: translateY(34px); } to { opacity: 1; transform: none; } }
        video::-webkit-media-controls, video::-webkit-media-controls-panel, video::-webkit-media-controls-start-playback-button, video::-webkit-media-controls-overlay-play-button { display: none !important; -webkit-appearance: none; opacity: 0; }
        .aj-hero-fallback { animation: aj-kenburns 20s ease-in-out infinite alternate; }
        .aj-cue { animation: aj-cue 2s ease-in-out infinite; }
        .aj-rise { animation: aj-rise 1.1s cubic-bezier(.16,1,.3,1) both; }
        .aj-navbtn { transition: background .25s ease, color .25s ease; }
        .aj-navbtn:hover { background: #fff !important; color: ${colors.ink} !important; }
        @media (prefers-reduced-motion: reduce) { .aj-hero-fallback, .aj-cue, .aj-rise, .aj-marquee { animation: none; } }
      `}</style>

      {/* scroll progress */}
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 50, pointerEvents: "none" }}>
        <div ref={barRef} style={{ height: "100%", background: colors.gold, transformOrigin: "left", transform: "scaleX(0)" }} />
      </div>

      {/* HERO */}
      <section style={{ position: "relative", height: "100svh", minHeight: 560, overflow: "hidden", background: colors.ink }}>
        <div ref={mediaRef} style={{ position: "absolute", inset: 0, willChange: "transform" }}>
          <video
            ref={videoRef}
            autoPlay
            muted
            defaultMuted
            loop
            playsInline
            controls={false}
            disablePictureInPicture
            disableRemotePlayback
            preload="auto"
            onLoadedData={(e) => e.currentTarget.play().catch(() => {})}
            poster={HERO_POSTER}
            onError={() => setFailed(true)}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
          >
            <source src={HERO_VIDEO} type="video/mp4" onError={() => setFailed(true)} />
          </video>
          <img src={HERO_POSTER} alt="" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: -1 }} />
          {fallback && failed && (
            <img className="aj-hero-fallback" src={fallback} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: 1 }} />
          )}
        </div>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(3,50,70,.55) 0%, rgba(3,50,70,.18) 38%, rgba(3,50,70,.88) 100%)" }} />

        <header style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px", maxWidth: 1200, margin: "0 auto" }}>
          <div style={{ textShadow: "0 1px 12px rgba(0,0,0,.45)" }}>
            <Logo size={34} textColor="#fff" variant="light" />
          </div>
          <button
            className="aj-navbtn"
            onClick={scrollToMenu}
            style={{ background: "transparent", color: "#fff", border: "1px solid rgba(255,255,255,.6)", borderRadius: 999, padding: "9px 20px", fontSize: 13, fontWeight: 600, letterSpacing: 0.5, cursor: "pointer" }}
          >
            Menu
          </button>
        </header>

        <div
          ref={copyRef}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxWidth: 1200, margin: "0 auto", padding: "0 24px 92px", willChange: "transform, opacity" }}
        >
          <p className="aj-rise" style={{ color: colors.gold, fontSize: 12, letterSpacing: 3.5, textTransform: "uppercase", margin: "0 0 16px", fontWeight: 600, animationDelay: ".1s" }}>
            Tyre, Lebanon · Since 1992
          </p>
          <h1 className="aj-rise" style={{ color: "#fff", fontFamily: fonts.display, fontWeight: 300, fontSize: "clamp(40px, 8.5vw, 88px)", lineHeight: 1.03, margin: "0 0 20px", maxWidth: 820, textWrap: "balance", animationDelay: ".25s" }}>
            Fire, bread and a table that stays open.
          </h1>
          <p className="aj-rise" style={{ color: "rgba(255,255,255,.85)", fontSize: 18, lineHeight: 1.55, maxWidth: 520, margin: 0, animationDelay: ".45s" }}>
            Lebanese grills, mezze and seafood from the south coast.
          </p>
        </div>

        <button
          onClick={scrollToMenu}
          aria-label="Scroll to the menu"
          style={{ position: "absolute", left: "50%", bottom: 22, marginLeft: -22, width: 44, height: 44, borderRadius: 999, border: "1px solid rgba(255,255,255,.55)", background: "rgba(3,50,70,.25)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          <ChevronDown className="aj-cue" size={22} />
        </button>
      </section>

      {/* DISH MARQUEE */}
      <div style={{ background: colors.ink, overflow: "hidden", borderTop: "1px solid rgba(233,177,107,.25)", padding: "26px 0 8px" }} aria-hidden="true">
        <div className="aj-marquee">
          {[0, 1].map((k) => (
            <span key={k} style={{ display: "inline-flex", flexShrink: 0 }}>
              {MARQUEE.map((w) => (
                <span key={w + k} style={{ fontFamily: fonts.display, fontWeight: 300, fontSize: "clamp(38px, 7vw, 76px)", lineHeight: 1.1, padding: "0 .5em", color: "transparent", WebkitTextStroke: `1px ${colors.gold}`, whiteSpace: "nowrap" }}>
                  {w}<span style={{ color: colors.gold, WebkitTextStroke: 0, padding: "0 .5em" }}>✦</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* STORY */}
      <section style={{ background: colors.ink, color: "#fff", padding: "56px 24px 96px", position: "relative", overflow: "hidden" }}>
        <div aria-hidden="true" style={{ position: "absolute", right: "-2%", top: "6%", fontFamily: fonts.display, fontWeight: 700, fontSize: "clamp(160px, 34vw, 460px)", lineHeight: 1, color: "rgba(233,177,107,.07)", userSelect: "none", pointerEvents: "none" }}>
          1992
        </div>
        <div style={{ position: "relative", maxWidth: 1200, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))", gap: "56px 56px", alignItems: "center" }}>
          <div style={{ minWidth: 0 }}>
            <p className="aj-reveal" style={{ fontSize: 12, letterSpacing: 3.5, textTransform: "uppercase", color: colors.gold, margin: "0 0 18px", fontWeight: 600 }}>
              Our story
            </p>
            <h2 className="aj-reveal" style={{ "--d": "90ms", fontFamily: fonts.display, fontWeight: 300, fontSize: "clamp(34px, 5.4vw, 62px)", lineHeight: 1.06, margin: "0 0 24px", textWrap: "balance" }}>
              Cooked in Tyre,<br />
              <span style={{ color: colors.gold }}>since 1992.</span>
            </h2>
            <p className="aj-reveal" style={{ "--d": "180ms", fontSize: 17, lineHeight: 1.75, color: "rgba(255,255,255,.72)", margin: "0 0 36px", maxWidth: 480 }}>
              Grills over charcoal, a mezze table that never stops filling, and seafood from the coast.
              Pick what you like below, switch off what you don't, and your order goes straight to the kitchen.
            </p>
            <div className="aj-reveal" style={{ "--d": "270ms", display: "flex", gap: "28px 44px", flexWrap: "wrap" }}>
              <Stat value={YEARS} label="years at the table" />
              <Stat value={DISHES} suffix="+" label="items on the menu" />
              <Stat text="100%" label="halal" />
            </div>
          </div>

          <div style={{ display: "flex", gap: 14, alignItems: "flex-start", justifyContent: "center", minWidth: 0 }}>
            {ARCHES.map((a, n) => (
              <div
                key={a.id}
                className="aj-reveal"
                style={{ "--d": `${n * 140}ms`, flex: "1 1 0", minWidth: 0, maxWidth: 190, marginTop: [40, 0, 72][n] }}
              >
                <div className="aj-arch" style={{ aspectRatio: "3 / 4.4", borderRadius: "999px 999px 14px 14px", overflow: "hidden", border: `1px solid rgba(233,177,107,.55)`, padding: 5 }}>
                  <img src={a.photo} alt={a.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "999px 999px 10px 10px", display: "block" }} />
                </div>
                <p style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: colors.gold, margin: "12px 0 0", textAlign: "center" }}>{a.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
