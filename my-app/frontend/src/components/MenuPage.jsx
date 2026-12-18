import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Search, ShoppingBag, ConciergeBell, NotebookPen, X } from "lucide-react";
import { colors, fonts } from "../theme";
import logoMark from "../assets/logo-mark.png";
import CategorySidebar from "./CategorySidebar";
import { MENU_ITEMS } from "../data/menuData";
import useReveal from "../useReveal";

// These categories are never photographed (drinks, hookah) — skip the photo
// slot entirely instead of showing an empty placeholder box for every item.
const CATEGORY_LIST = ["All", ...Array.from(new Set(MENU_ITEMS.map((i) => i.category)))];
const NO_PHOTO_CATEGORIES = new Set(["Drinks", "Tobacco"]);


// A dark banner that opens each category: name, dish count, and one dish in an arch frame.
function CategoryBanner({ category, groups }) {
  const items = groups.flatMap((g) => g.items);
  const cover = !NO_PHOTO_CATEGORIES.has(category) ? items.find((i) => i.photo) : null;
  return (
    <div
      className="aj-reveal aj-banner"
      style={{
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        background: colors.ink,
        color: "#fff",
        borderRadius: 20,
        padding: "26px 28px",
        margin: "8px 0 20px",
        minHeight: 132,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          right: cover ? 96 : 20,
          bottom: -18,
          fontFamily: fonts.display,
          fontWeight: 700,
          fontSize: "clamp(70px, 14vw, 150px)",
          lineHeight: 1,
          color: "rgba(233,177,107,.08)",
          whiteSpace: "nowrap",
          userSelect: "none",
          pointerEvents: "none",
        }}
      >
        {category}
      </span>
      <div style={{ position: "relative", minWidth: 0 }}>
        <p style={{ margin: "0 0 10px", fontSize: 11, letterSpacing: 3, textTransform: "uppercase", color: colors.gold, fontWeight: 600 }}>
          {items.length} {items.length === 1 ? "item" : "items"}
        </p>
        <h2 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 300, fontSize: "clamp(28px, 5vw, 44px)", lineHeight: 1.05 }}>
          {category}
        </h2>
        <span className="aj-banner-line" />
      </div>
      {cover && (
        <div
          className="aj-banner-arch"
          style={{
            position: "relative",
            flexShrink: 0,
            width: "clamp(78px, 14vw, 112px)",
            aspectRatio: "3 / 4",
            borderRadius: "999px 999px 12px 12px",
            border: "1px solid rgba(233,177,107,.6)",
            padding: 4,
          }}
        >
          <img
            src={cover.photo}
            alt=""
            loading="lazy"
            style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "999px 999px 9px 9px", display: "block" }}
          />
        </div>
      )}
    </div>
  );
}

export default function MenuPage({
  cart,
  tableLabel,
  orderType,
  onOpenDish,
  onOpenCart,
  onOpenHelp,
  onOpenAIWaiter,
  onOpenMyOrders,
  query,
  setQuery,
  activeCategory,
  setActiveCategory,
  restoreScrollY,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const searchRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || "").toLowerCase();
      if (e.key === "/" && tag !== "input" && tag !== "textarea") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // The floating AI Waiter / help buttons only appear once the menu is reached,
  // so the homepage hero stays clean.
  const [fabVisible, setFabVisible] = useState(() => window.scrollY > window.innerHeight * 0.5);
  useEffect(() => {
    const onScroll = () => setFabVisible(window.scrollY > window.innerHeight * 0.6);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Restore scroll position (and search/category, passed down from App) whenever
  // this page remounts after returning from a dish or the cart.
  useEffect(() => {
    window.scrollTo(0, restoreScrollY || 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    return MENU_ITEMS.filter((item) => {
      const matchesCategory =
        activeCategory === "All" || item.category === activeCategory;
      const matchesQuery = item.name
        .toLowerCase()
        .includes(query.trim().toLowerCase());
      return matchesCategory && matchesQuery;
    });
  }, [query, activeCategory]);

  // Groups items by category, then by subcategory within it (e.g. Drinks ->
  // Cold Drinks / Hot Drinks / ...). Categories with no subcategories just
  // get a single unlabeled group, so existing behavior is unchanged.
  const grouped = useMemo(() => {
    const map = {};
    for (const item of filtered) {
      if (!map[item.category]) map[item.category] = [];
      const groups = map[item.category];
      const subKey = item.subcategory || null;
      let group = groups.find((g) => g.subcategory === subKey);
      if (!group) {
        group = { subcategory: subKey, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    }
    return map;
  }, [filtered]);

  useReveal([filtered]);

  const cartCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const cartSubtotal = cart.reduce((sum, line) => sum + line.total * line.qty, 0);

  return (
    <div
      id="menu"
      style={{
        overflowX: "clip",
        background: colors.bg,
        minHeight: "100vh",
        fontFamily: fonts.body,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div style={{ width: "100%", maxWidth: 1200, minWidth: 0, padding: "0 16px 120px" }}>
        <style>{`
          .aj-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
          @media (min-width: 720px) { .aj-grid { grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 22px; } }
          .aj-dish { transition: transform .45s cubic-bezier(0.16,1,0.3,1), box-shadow .45s ease, border-color .3s ease; }
          .aj-dish:hover { transform: translateY(-6px); box-shadow: 0 22px 40px rgba(3,50,70,.16); border-color: #E9B16B; }
          .aj-dish-go { flex-shrink: 0; width: 32px; height: 32px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: #EAF3F7; color: #033246; transition: background .3s ease, color .3s ease, transform .4s cubic-bezier(0.16,1,0.3,1); }
          .aj-dish:hover .aj-dish-go { background: #033246; color: #E9B16B; transform: rotate(45deg); }
          .aj-chips { display: flex; gap: 8px; overflow-x: auto; padding: 10px 2px 2px; scrollbar-width: none; }
          .aj-chips::-webkit-scrollbar { display: none; }
          .aj-chip2 { flex-shrink: 0; border-radius: 999px; padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer; border: 1px solid transparent; background: rgba(255,255,255,.09); color: rgba(255,255,255,.88); transition: background .25s ease, color .25s ease, transform .2s ease; }
          .aj-chip2:hover { background: rgba(255,255,255,.2); }
          .aj-chip2.on { background: #E9B16B; color: #033246; }
          .aj-dock-input::placeholder { color: rgba(255,255,255,.55); }
          .aj-dock-kbd { font-family: inherit; font-size: 12px; color: rgba(255,255,255,.6); border: 1px solid rgba(255,255,255,.25); border-radius: 6px; padding: 1px 7px; }
          .aj-dock-total { display: none; }
          @keyframes aj-pop { 0% { transform: scale(1); } 40% { transform: scale(1.35); } 100% { transform: scale(1); } }
          .aj-pop { display: inline-block; animation: aj-pop .45s cubic-bezier(0.16,1,0.3,1); }
          @media (max-width: 559px) { .aj-dock-name, .aj-dock-kbd { display: none; } }
          @media (min-width: 720px) { .aj-dock-total { display: inline; } }
          .aj-banner-line { display: block; height: 2px; width: 56px; margin-top: 16px; background: #E9B16B; transform: scaleX(0); transform-origin: left; transition: transform 1s .35s cubic-bezier(0.16,1,0.3,1); }
          .aj-banner.in .aj-banner-line { transform: scaleX(1); }
          .aj-banner-arch { opacity: 0; transform: translateY(18px) rotate(3deg); transition: opacity .9s .25s ease, transform 1s .25s cubic-bezier(0.16,1,0.3,1); }
          .aj-banner.in .aj-banner-arch { opacity: 1; transform: none; }
          @media (prefers-reduced-motion: reduce) { .aj-banner-line, .aj-banner-arch { transition: none; transform: none; opacity: 1; } }
        `}</style>
        <div style={{ position: "sticky", top: 12, zIndex: 20, margin: "12px 0 30px" }}>
          <div
            style={{
              background: "rgba(3,50,70,.88)",
              backdropFilter: "blur(18px) saturate(140%)",
              WebkitBackdropFilter: "blur(18px) saturate(140%)",
              borderRadius: 26,
              padding: 10,
              boxShadow: "0 18px 40px rgba(3,50,70,.28)",
              border: "1px solid rgba(233,177,107,.28)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 4px 0 4px", flexShrink: 0 }}>
                <img src={logoMark} alt="Al Jawad" style={{ width: 34, height: 34, borderRadius: 10, objectFit: "cover", display: "block" }} />
                <span className="aj-dock-name" style={{ color: "#fff", fontSize: 15, fontWeight: 500 }}>Al Jawad</span>
                {tableLabel && (
                  <span style={{ fontSize: 12, fontWeight: 600, color: colors.ink, background: colors.gold, padding: "4px 10px", borderRadius: 999 }}>
                    Table {tableLabel}
                  </span>
                )}
              </div>

              <label
                style={{
                  display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, height: 44,
                  background: "rgba(255,255,255,.1)", borderRadius: 999, padding: "0 14px", cursor: "text",
                  border: "1px solid rgba(255,255,255,.08)",
                }}
              >
                <Search size={17} color="rgba(255,255,255,.7)" style={{ flexShrink: 0 }} />
                <input
                  ref={searchRef}
                  className="aj-dock-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search dishes"
                  aria-label="Search the menu"
                  style={{ border: "none", outline: "none", fontSize: 15, flex: 1, minWidth: 0, background: "transparent", color: "#fff" }}
                />
                {query ? (
                  <button onClick={() => setQuery("")} aria-label="Clear search" style={{ background: "rgba(255,255,255,.16)", border: "none", borderRadius: 999, width: 22, height: 22, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#fff", padding: 0 }}>
                    <X size={13} />
                  </button>
                ) : (
                  <kbd className="aj-dock-kbd">/</kbd>
                )}
              </label>

              <button
                className="aj-btn"
                onClick={cartCount > 0 ? onOpenCart : onOpenMyOrders}
                aria-label={cartCount > 0 ? "Open cart" : "View my orders"}
                style={{
                  display: "flex", alignItems: "center", gap: 8, height: 44, padding: "0 16px", border: "none", borderRadius: 999,
                  cursor: "pointer", background: cartCount > 0 ? colors.gold : "rgba(255,255,255,.12)",
                  color: cartCount > 0 ? colors.ink : "#fff", fontWeight: 600, fontSize: 14, flexShrink: 0,
                  transition: "background .3s ease, color .3s ease",
                }}
              >
                <ShoppingBag size={18} />
                {cartCount > 0 && (
                  <span key={cartCount} className="aj-pop">
                    {cartCount}<span className="aj-dock-total"> · ${cartSubtotal.toFixed(2)}</span>
                  </span>
                )}
              </button>
            </div>

            <div className="aj-chips" role="tablist" aria-label="Menu categories">
              {CATEGORY_LIST.map((cat) => (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={activeCategory === cat}
                  className={`aj-chip2${activeCategory === cat ? " on" : ""}`}
                  onClick={() => {
                    setActiveCategory(cat);
                    document.getElementById("menu")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {sidebarOpen && (
          <CategorySidebar
            activeCategory={activeCategory}
            onSelect={(cat) => {
              setActiveCategory(cat);
              setSidebarOpen(false);
            }}
            onClose={() => setSidebarOpen(false)}
          />
        )}

        {Object.keys(grouped).length === 0 && (
          <p style={{ color: colors.inkSoft, fontSize: 14 }}>
            No dishes match "{query}".
          </p>
        )}

        {Object.entries(grouped).map(([category, groups]) => (
          <div key={category} style={{ marginBottom: 48 }}>
            <CategoryBanner category={category} groups={groups} />
            {groups.map((group) => (
              <div key={group.subcategory || "_default"} style={{ marginBottom: 16 }}>
                {group.subcategory && (
                  <p
                    style={{
                      fontSize: 13,
                      color: colors.inkSoft,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: 0.4,
                      margin: "0 0 10px",
                    }}
                  >
                    {group.subcategory}
                  </p>
                )}
                <div className="aj-grid">
                  {group.items.map((item, index) => (
                    <button
                      key={item.id}
                      className="aj-card aj-reveal aj-dish"
                      onClick={() => onOpenDish(item.id)}
                      style={{
                        textAlign: "left",
                        background: colors.card,
                        border: `1px solid ${colors.line}`,
                        borderRadius: 18,
                        overflow: "hidden",
                        cursor: "pointer",
                        padding: 0,
                        display: "flex",
                        flexDirection: "column",
                        "--d": `${(index % 6) * 70}ms`,
                      }}
                    >
                      {!NO_PHOTO_CATEGORIES.has(item.category) && (
                        <div className="aj-photo-wrap" style={{ position: "relative" }}>
                          {item.photo ? (
                            <img
                              src={item.photo}
                              alt={item.name}
                              className="aj-photo"
                              loading="lazy"
                              decoding="async"
                              style={{ aspectRatio: "4 / 3", width: "100%", objectFit: "cover", display: "block" }}
                            />
                          ) : (
                            <div className="aj-photo" style={{ aspectRatio: "4 / 3", background: colors.photoBg }} />
                          )}
                          <span
                            style={{
                              position: "absolute",
                              top: 10,
                              right: 10,
                              background: "rgba(3,50,70,.86)",
                              backdropFilter: "blur(6px)",
                              WebkitBackdropFilter: "blur(6px)",
                              color: "#fff",
                              fontSize: 13,
                              fontWeight: 600,
                              padding: "5px 11px",
                              borderRadius: 999,
                              letterSpacing: 0.2,
                            }}
                          >
                            ${item.price.toFixed(2)}
                          </span>
                        </div>
                      )}
                      <div
                        style={{
                          padding: NO_PHOTO_CATEGORIES.has(item.category) ? "18px 16px" : "14px 16px 16px",
                          display: "flex",
                          alignItems: "flex-end",
                          justifyContent: "space-between",
                          gap: 10,
                          flex: 1,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <p style={{ fontSize: 16, lineHeight: 1.3, color: colors.ink, margin: 0, fontWeight: 500 }}>
                            {item.name}
                          </p>
                          {NO_PHOTO_CATEGORIES.has(item.category) && (
                            <p style={{ fontSize: 14, color: colors.ink, fontWeight: 600, margin: "6px 0 0" }}>
                              ${item.price.toFixed(2)}
                            </p>
                          )}
                        </div>
                        <span className="aj-dish-go" aria-hidden="true">
                          <ArrowUpRight size={16} />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div
        style={{
          position: "fixed",
          bottom: cartCount > 0 ? 88 : 24,
          right: "max(16px, calc(50% - 600px + 16px))",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 10,
          zIndex: 5,
          opacity: fabVisible ? 1 : 0,
          transform: fabVisible ? "none" : "translateY(16px)",
          pointerEvents: fabVisible ? "auto" : "none",
          transition: "opacity .4s ease, transform .4s cubic-bezier(0.16,1,0.3,1)",
        }}
      >
        <button
          onClick={onOpenAIWaiter}
          aria-label="Ask the AI waiter"
          className="aj-btn aj-float"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            height: 44,
            padding: "0 16px 0 14px",
            borderRadius: 24,
            border: "none",
            cursor: "pointer",
            background: colors.gold,
            color: colors.ink,
            boxShadow: "0 8px 20px rgba(233,177,107,0.45)",
          }}
        >
          <span
            className="aj-fab-pulse"
            style={{
              width: 22,
              height: 22,
              borderRadius: "50%",
              background: "rgba(3,50,70,0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <NotebookPen size={12} />
          </span>
          <span style={{ fontSize: 13, fontWeight: 600 }}>AI Waiter</span>
        </button>

        {orderType === "dine_in" && (
          <button
            onClick={onOpenHelp}
            aria-label="Need assistance"
            className="aj-btn"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              height: 44,
              padding: "0 16px 0 14px",
              borderRadius: 24,
              border: "none",
              cursor: "pointer",
              background: colors.ink,
              color: colors.bg,
              boxShadow: "0 8px 20px rgba(27,46,44,0.25)",
            }}
          >
            <ConciergeBell size={17} />
            <span style={{ fontSize: 13, fontWeight: 600 }}>Need help?</span>
          </button>
        )}
      </div>

      {cartCount > 0 && (
        <div
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            padding: "0 16px 16px",
          }}
        >
          <div
            className="aj-cartbar"
            style={{
              width: "100%",
              maxWidth: 480,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: colors.ink,
              borderRadius: 14,
              padding: "12px 16px",
            }}
          >
            <div>
              <p style={{ fontSize: 11, color: "#9FE1CB", margin: 0 }}>
                {cartCount} item{cartCount > 1 ? "s" : ""}
              </p>
              <p
                style={{
                  fontSize: 15,
                  color: colors.bg,
                  margin: 0,
                  fontWeight: 500,
                  transition: "opacity 0.2s ease",
                }}
                key={cartSubtotal}
              >
                ${cartSubtotal.toFixed(2)}
              </p>
            </div>
            <button
              className="aj-btn"
              onClick={onOpenCart}
              style={{
                background: colors.gold,
                color: colors.ink,
                border: "none",
                borderRadius: 8,
                padding: "9px 18px",
                fontSize: 13,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              View order
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
