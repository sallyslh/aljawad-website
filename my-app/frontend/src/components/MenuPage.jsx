import { useEffect, useMemo, useState } from "react";
import { Search, ShoppingBag, ConciergeBell, NotebookPen, Menu as MenuIcon } from "lucide-react";
import { colors, fonts } from "../theme";
import Logo from "./Logo";
import CategorySidebar from "./CategorySidebar";
import { MENU_ITEMS } from "../data/menuData";

// These categories are never photographed (drinks, hookah) — skip the photo
// slot entirely instead of showing an empty placeholder box for every item.
const NO_PHOTO_CATEGORIES = new Set(["Drinks", "Tobacco"]);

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

  const cartCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const cartSubtotal = cart.reduce((sum, line) => sum + line.total * line.qty, 0);

  return (
    <div
      style={{
        background: colors.bg,
        minHeight: "100vh",
        fontFamily: fonts.body,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div style={{ width: "100%", maxWidth: 480, padding: "20px 16px 100px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Logo />
            {tableLabel && (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: colors.sageText,
                  background: colors.sage,
                  padding: "4px 10px",
                  borderRadius: 20,
                }}
              >
                Table {tableLabel}
              </span>
            )}
          </div>
          <button
            onClick={cartCount > 0 ? onOpenCart : onOpenMyOrders}
            aria-label={cartCount > 0 ? "Open cart" : "View my orders"}
            style={{
              position: "relative",
              background: "none",
              border: "none",
              cursor: "pointer",
              display: "flex",
            }}
          >
            <ShoppingBag size={20} color={colors.ink} />
            {cartCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: -6,
                  right: -8,
                  background: colors.terracotta,
                  color: colors.terracottaBg,
                  fontSize: 10,
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {cartCount}
              </span>
            )}
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label={`Browse categories — currently ${activeCategory}`}
            className="aj-btn"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 46,
              height: 46,
              borderRadius: "50%",
              background: colors.ink,
              border: "none",
              cursor: "pointer",
              flexShrink: 0,
              boxShadow: "0 1px 4px rgba(27,46,44,0.18)",
            }}
          >
            <MenuIcon size={19} color={colors.bg} />
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: colors.card,
              borderRadius: 999,
              padding: "12px 16px",
              flex: 1,
              minWidth: 0,
              boxShadow: "0 1px 4px rgba(27,46,44,0.07)",
              border: `0.5px solid ${colors.line}`,
            }}
          >
            <Search size={17} color={colors.inkSoft} style={{ flexShrink: 0 }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the menu"
              style={{
                border: "none",
                outline: "none",
                fontSize: 15,
                flex: 1,
                minWidth: 0,
                background: "transparent",
                color: colors.ink,
              }}
            />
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
          <div key={category} style={{ marginBottom: 24 }}>
            <p
              style={{
                fontFamily: fonts.heading,
                fontWeight: 700,
                fontSize: 19,
                color: colors.ink,
                margin: "0 0 12px",
              }}
            >
              {category}
            </p>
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
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  {group.items.map((item, index) => (
                    <button
                      key={item.id}
                      className="aj-card"
                      onClick={() => onOpenDish(item.id)}
                      style={{
                        textAlign: "left",
                        background: colors.card,
                        border: `0.5px solid ${colors.line}`,
                        borderRadius: 14,
                        overflow: "hidden",
                        cursor: "pointer",
                        padding: 0,
                        animation: "aj-fade-up 0.5s cubic-bezier(0.16,1,0.3,1) both",
                        animationDelay: `${Math.min(index, 8) * 40}ms`,
                      }}
                    >
                      {!NO_PHOTO_CATEGORIES.has(item.category) && (
                        <div className="aj-photo-wrap" style={{ margin: "8px 8px 0" }}>
                          {item.photo ? (
                            <img
                              src={item.photo}
                              alt={item.name}
                              className="aj-photo"
                              loading="lazy"
                              decoding="async"
                              style={{
                                aspectRatio: "4 / 3",
                                width: "100%",
                                objectFit: "cover",
                                borderRadius: "60px 60px 0 0",
                              }}
                            />
                          ) : (
                            <div
                              className="aj-photo"
                              style={{
                                aspectRatio: "4 / 3",
                                background: colors.photoBg,
                                borderRadius: "60px 60px 0 0",
                              }}
                            />
                          )}
                        </div>
                      )}
                      <div
                        style={
                          NO_PHOTO_CATEGORIES.has(item.category)
                            ? { padding: "16px 14px" }
                            : { padding: "10px 12px 12px" }
                        }
                      >
                        <p
                          style={{
                            fontSize: 13,
                            color: colors.ink,
                            margin: "0 0 4px",
                            fontWeight: 500,
                          }}
                        >
                          {item.name}
                        </p>
                        <p style={{ fontSize: 13, color: colors.ink, fontWeight: 600, margin: 0 }}>
                          ${item.price.toFixed(2)}
                        </p>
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
          right: "max(16px, calc(50% - 240px + 16px))",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 10,
          zIndex: 5,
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
