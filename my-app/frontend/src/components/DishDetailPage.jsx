import { useState } from "react";
import { ArrowLeft, Lock, Minus, Plus } from "lucide-react";
import { colors, fonts } from "../theme";
import Logo from "./Logo";
import { MENU_ITEMS } from "../data/menuData";
import useSwipeBack from "../useSwipeBack";

// These categories are never photographed (drinks, hookah) — skip the photo
// slot entirely instead of showing an empty placeholder box for every item.
const NO_PHOTO_CATEGORIES = new Set(["Drinks", "Tobacco"]);

export default function DishDetailPage({ dishId, onBack, onAddToCart, onGoToCart }) {
  const dish = MENU_ITEMS.find((item) => item.id === dishId);
  const [removed, setRemoved] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  useSwipeBack(onBack);

  if (!dish) {
    return (
      <div style={{ padding: 24, fontFamily: fonts.body }}>
        <p>Dish not found.</p>
        <button onClick={onBack}>Back to menu</button>
      </div>
    );
  }

  const toggleIngredient = (name) => {
    setJustAdded(false);
    setRemoved((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const hasCustomization = dish.core.length > 0 || dish.removable.length > 0;

  // Adds the *current* ingredient configuration (at the chosen quantity) as
  // its own line, then resets back to full ingredients / qty 1 — so you can
  // either bump quantity for several identical plates in one Add, or tap Add
  // more than once with different ingredients removed each time for plates
  // that differ from each other, all without leaving the page.
  const handleAdd = () => {
    onAddToCart({
      dishId: dish.id,
      name: dish.name,
      photo: dish.photo,
      basePrice: dish.price,
      total: dish.price, // removing ingredients never changes price
      removed,
      addOns: [],
      qty: quantity,
    });
    setRemoved([]);
    setQuantity(1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  const removedCount = removed.length;

  return (
    <div style={{ background: colors.bg, minHeight: "100vh", fontFamily: fonts.body, display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 520, paddingBottom: 130 }}>
        {/* Photo — full 4:3, nothing cropped away */}
        {!NO_PHOTO_CATEGORIES.has(dish.category) && (
          <div style={{ position: "relative", background: colors.photoBg }}>
            {dish.photo ? (
              <img
                src={dish.photo}
                alt={dish.name}
                decoding="async"
                style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover" }}
              />
            ) : (
              <div style={{ aspectRatio: "4 / 3", display: "flex", alignItems: "center", justifyContent: "center", color: colors.inkSoft, fontSize: 13 }}>
                dish photo
              </div>
            )}
            <button
              onClick={onBack}
              aria-label="Back to menu"
              style={{
                position: "absolute", top: 14, left: 14, width: 40, height: 40, borderRadius: 999,
                border: "none", background: "rgba(243,250,252,.92)", color: colors.ink, cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 2px 10px rgba(3,50,70,.18)",
              }}
            >
              <ArrowLeft size={20} />
            </button>
          </div>
        )}
        {NO_PHOTO_CATEGORIES.has(dish.category) && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 16px 0" }}>
            <button onClick={onBack} aria-label="Back to menu" style={{ background: "none", border: "none", cursor: "pointer", color: colors.ink, display: "flex" }}>
              <ArrowLeft size={20} />
            </button>
            <Logo size={22} />
            <div style={{ width: 20 }} />
          </div>
        )}

        <div style={{ padding: "22px 20px 0" }}>
          <p style={{ fontSize: 11, color: colors.inkSoft, margin: "0 0 6px", textTransform: "uppercase", letterSpacing: 2 }}>
            {dish.category}
          </p>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 16 }}>
            <h1 style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 1.15, color: colors.ink, margin: 0, fontWeight: 400 }}>
              {dish.name}
            </h1>
            <p style={{ fontSize: 22, color: colors.ink, fontWeight: 600, margin: 0, whiteSpace: "nowrap" }}>
              ${dish.price.toFixed(2)}
            </p>
          </div>

          {hasCustomization ? (
            <div style={{ marginTop: 28 }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 }}>
                <h2 style={{ fontSize: 13, letterSpacing: 2, textTransform: "uppercase", color: colors.ink, margin: 0, fontWeight: 700 }}>
                  Make it yours
                </h2>
                <span style={{ fontSize: 12, color: colors.inkSoft }}>
                  {removedCount > 0 ? `${removedCount} removed` : "Switch off what you don't want"}
                </span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.inkSoft, margin: "0 0 14px" }}>
                Removing ingredients never changes the price.
              </p>

              {dish.removable.length > 0 && (
                <div style={{ background: colors.card, border: `1px solid ${colors.line}`, borderRadius: 14, overflow: "hidden" }}>
                  {dish.removable.map((name, index) => {
                    const isRemoved = removed.includes(name);
                    return (
                      <button
                        key={name + index}
                        onClick={() => toggleIngredient(name)}
                        role="switch"
                        aria-checked={!isRemoved}
                        style={{
                          display: "flex", alignItems: "center", gap: 14, width: "100%", background: "none", border: "none",
                          borderTop: index === 0 ? "none" : `1px solid ${colors.line}`, padding: "14px 16px", cursor: "pointer",
                          textAlign: "start",
                        }}
                      >
                        <span
                          dir="auto"
                          style={{
                            flex: 1, fontSize: 16, color: isRemoved ? colors.inkSoft : colors.ink,
                            textDecoration: isRemoved ? "line-through" : "none", opacity: isRemoved ? 0.6 : 1,
                            transition: "opacity .2s ease",
                          }}
                        >
                          {name}
                        </span>
                        <span
                          aria-hidden="true"
                          style={{
                            width: 44, height: 26, borderRadius: 999, flexShrink: 0, position: "relative",
                            background: isRemoved ? colors.line : colors.ink, transition: "background .2s ease",
                          }}
                        >
                          <span
                            style={{
                              position: "absolute", top: 3, left: isRemoved ? 3 : 21, width: 20, height: 20, borderRadius: 999,
                              background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.25)", transition: "left .2s cubic-bezier(.16,1,.3,1)",
                            }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {dish.core.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <p style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: colors.inkSoft, margin: "0 0 8px" }}>
                    <Lock size={12} /> Part of the dish
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {dish.core.map((name) => (
                      <span
                        key={name}
                        dir="auto"
                        style={{ background: colors.sage, color: colors.ink, borderRadius: 999, padding: "6px 12px", fontSize: 14 }}
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p style={{ fontSize: 13, color: colors.inkSoft, margin: "24px 0 0" }}>
              No customization details available for this dish yet.
            </p>
          )}
        </div>
      </div>

      {/* Sticky order bar */}
      <div
        style={{
          position: "fixed", left: 0, right: 0, bottom: 0, display: "flex", justifyContent: "center",
          background: "rgba(243,250,252,.96)", backdropFilter: "blur(10px)", borderTop: `1px solid ${colors.line}`,
          padding: "12px 16px calc(12px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div style={{ width: "100%", maxWidth: 488 }}>
          {justAdded && (
            <button
              className="aj-btn"
              onClick={onGoToCart}
              style={{
                width: "100%", background: "none", color: colors.ink, border: `1px solid ${colors.line}`, borderRadius: 12,
                height: 40, marginBottom: 10, fontSize: 14, fontWeight: 600, cursor: "pointer",
                animation: "aj-fade-up 0.3s cubic-bezier(0.16,1,0.3,1) both",
              }}
            >
              View order
            </button>
          )}
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", border: `1px solid ${colors.line}`, borderRadius: 12, background: colors.card, height: 50 }}>
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity"
                style={{ background: "none", border: "none", width: 40, height: 50, cursor: "pointer", color: colors.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Minus size={16} />
              </button>
              <span style={{ minWidth: 20, textAlign: "center", fontWeight: 700, color: colors.ink }}>{quantity}</span>
              <button onClick={() => setQuantity((q) => q + 1)} aria-label="Increase quantity"
                style={{ background: "none", border: "none", width: 40, height: 50, cursor: "pointer", color: colors.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Plus size={16} />
              </button>
            </div>
            <button
              className="aj-btn"
              onClick={handleAdd}
              style={{
                flex: 1, height: 50, border: "none", borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: "pointer",
                background: justAdded ? colors.sageText : colors.ink, color: "#fff", transition: "background .2s ease",
              }}
            >
              {justAdded ? "Added ✓" : `Add to order · $${(dish.price * quantity).toFixed(2)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
