import { useEffect, useState } from "react";
import { ArrowLeft, Lock, Minus, Plus } from "lucide-react";
import { colors, fonts } from "../theme";
import { MENU_ITEMS } from "../data/menuData";
import useSwipeBack from "../useSwipeBack";

// These categories are never photographed (drinks, hookah) — skip the photo
// slot entirely instead of showing an empty placeholder box for every item.
const NO_PHOTO_CATEGORIES = new Set(["Drinks", "Tobacco"]);

// One card style for every ingredient. Defined outside the page so it is not
// re-created on every render (that restarted the entry animation on each tap).
function Tile({ name, locked, index, isRemoved, onToggle }) {
  const Tag = locked ? "div" : "button";
  return (
    <Tag
      {...(locked ? {} : { type: "button", onClick: () => onToggle(name), "aria-pressed": isRemoved, "aria-label": `${name} — ${isRemoved ? "removed, tap to add back" : "included, tap to remove"}` })}
      className={`aj-tile${locked ? " locked" : ""}${isRemoved ? " off" : ""}`}
      style={{ "--i": index }}
    >
      <span dir="auto" className="aj-tile-name">{name}</span>
      <span className="aj-tile-bar" aria-hidden="true" />
    </Tag>
  );
}

export default function DishDetailPage({ dishId, onBack, onAddToCart, onGoToCart }) {
  const dish = MENU_ITEMS.find((item) => item.id === dishId);
  const [removed, setRemoved] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  useSwipeBack(onBack);

  // Always open at the top so the photo is the first thing seen.
  useEffect(() => { window.scrollTo(0, 0); }, [dishId]);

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
  const hasPhoto = !NO_PHOTO_CATEGORIES.has(dish.category);

  return (
    <div style={{ background: colors.bg, minHeight: "100vh", fontFamily: fonts.body, display: "flex", justifyContent: "center" }}>
      <style>{`
        .aj-tiles { direction: rtl; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
        @keyframes aj-tile-in { from { opacity: 0; transform: translateY(10px) scale(.97); } to { opacity: 1; transform: none; } }
        .aj-tile { position: relative; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; gap: 5px; min-height: 64px; padding: 14px 16px 16px; overflow: hidden; text-align: right;
          background: linear-gradient(155deg, #0A4660 0%, #033246 70%); border: 0; border-radius: 22px 22px 22px 6px; color: #FFF8EA; font: inherit; cursor: pointer;
          box-shadow: 0 6px 14px rgba(3,50,70,.18);
          animation: aj-tile-in .5s cubic-bezier(.16,1,.3,1) both; animation-delay: calc(var(--i, 0) * 45ms);
          transition: background .35s ease, color .35s ease, transform .3s cubic-bezier(.16,1,.3,1), box-shadow .3s ease; }
        .aj-tile:hover { transform: translateY(-2px); box-shadow: 0 10px 20px rgba(3,50,70,.24); }
        .aj-tile:active { transform: scale(.96); }
        .aj-tile-name { width: 100%; font-size: 16.5px; font-weight: 600; line-height: 1.3; text-align: right; transition: opacity .3s ease; }
        .aj-tile-state { width: 100%; text-align: right; font-size: 10px; letter-spacing: 1.4px; text-transform: uppercase; color: #E9B16B; font-weight: 600; transition: color .3s ease; }
        .aj-tile-bar { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: linear-gradient(90deg, #E9B16B, #F6D49A); transform-origin: right center; transition: transform .45s cubic-bezier(.16,1,.3,1); }
        .aj-tile.off { background: #EEF3F4; box-shadow: none; color: #6B7F88; transform: scale(.96); }
        .aj-tile.off:hover { transform: scale(.98); box-shadow: none; }
        .aj-tile.off .aj-tile-name { opacity: .5; font-weight: 500; text-decoration: line-through; }
        .aj-tile.off .aj-tile-state { color: #6B7F88; letter-spacing: .6px; }
        .aj-tile.off .aj-tile-bar { transform: scaleX(0); }
        .aj-tile.locked { cursor: default; background: #EAF3DE; color: #26480B; box-shadow: none; border-radius: 22px 22px 6px 22px; }
        .aj-tile.locked:hover { transform: none; box-shadow: none; }
        .aj-tile.locked .aj-tile-state { color: #4F7F1F; }
        .aj-tile.locked .aj-tile-bar { display: none; }
        .aj-sub { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #5F5E5A; font-weight: 600; }
        @media (prefers-reduced-motion: reduce) { .aj-tile { animation: none; } .aj-tile, .aj-tile-bar { transition: none; } }
      `}</style>

      <div style={{ width: "100%", maxWidth: 560, paddingBottom: 130 }}>
        {/* Photo with the name melting into a teal gradient, same language as the menu cards */}
        <div style={{ position: "relative", background: colors.ink }}>
          {hasPhoto && (dish.photo ? (
            <img src={dish.photo} alt={dish.name} decoding="async" style={{ display: "block", width: "100%", aspectRatio: "4 / 3", minHeight: 300, objectFit: "cover" }} />
          ) : (
            <div style={{ aspectRatio: "4 / 3", minHeight: 300, background: colors.photoBg }} />
          ))}
          {!hasPhoto && <div style={{ height: 150, background: "linear-gradient(120deg, #033246, #0A4C66 70%, #2A7E92)" }} />}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(3,50,70,.35) 0%, rgba(3,50,70,0) 22%, rgba(3,50,70,0) 48%, rgba(3,50,70,.94) 100%)" }} />
          <button
            onClick={onBack}
            aria-label="Back to menu"
            style={{ position: "absolute", top: 14, left: 14, width: 40, height: 40, borderRadius: 999, border: "none", background: "rgba(243,250,252,.92)", color: colors.ink, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <ArrowLeft size={20} />
          </button>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "0 22px 20px", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 11, color: colors.gold, margin: "0 0 6px", textTransform: "uppercase", letterSpacing: 2.5, fontWeight: 600 }}>{dish.category}</p>
              <h1 style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 1.12, color: "#fff", margin: 0, fontWeight: 400 }}>{dish.name}</h1>
            </div>
            <p style={{ fontSize: 24, color: colors.gold, fontWeight: 600, margin: 0, whiteSpace: "nowrap" }}>${dish.price.toFixed(2)}</p>
          </div>
        </div>

        <div style={{ padding: "26px 20px 0" }}>
          {hasCustomization ? (
            <>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 }}>
                <h2 style={{ fontSize: 13, letterSpacing: 2.5, textTransform: "uppercase", color: colors.ink, margin: 0, fontWeight: 700 }}>Ingredients</h2>
                <span style={{ fontSize: 12, color: colors.inkSoft }}>{removedCount > 0 ? `${removedCount} taken out` : "Choose what stays"}</span>
              </div>
              <p style={{ fontSize: 12.5, color: colors.inkSoft, margin: "0 0 14px" }}>Removing ingredients never changes the price.</p>

              {dish.core.length > 0 && (
                <>
                  <p className="aj-sub" style={{ marginTop: 0 }}>
                    <Lock size={12} /> Main ingredients
                  </p>
                  <div className="aj-tiles">
                    {dish.core.map((name, i) => <Tile key={`c-${name}-${i}`} name={name} locked index={i} />)}
                  </div>
                </>
              )}
              {dish.removable.length > 0 && (
                <>
                  <p className="aj-sub" style={{ marginTop: dish.core.length > 0 ? 24 : 0 }}>Your choice · tap to take out</p>
                  <div className="aj-tiles">
                    {dish.removable.map((name, i) => <Tile key={`r-${name}-${i}`} name={name} index={i + dish.core.length} isRemoved={removed.includes(name)} onToggle={toggleIngredient} />)}
                  </div>
                </>
              )}
            </>
          ) : (
            <p style={{ fontSize: 13, color: colors.inkSoft, margin: 0 }}>No customization details available for this dish yet.</p>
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
        <div style={{ width: "100%", maxWidth: 528 }}>
          {justAdded && (
            <button
              className="aj-btn"
              onClick={onGoToCart}
              style={{ width: "100%", background: "none", color: colors.ink, border: `1px solid ${colors.line}`, borderRadius: 12, height: 40, marginBottom: 10, fontSize: 14, fontWeight: 600, cursor: "pointer", animation: "aj-fade-up 0.3s cubic-bezier(0.16,1,0.3,1) both" }}
            >
              View order
            </button>
          )}
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", border: `1px solid ${colors.line}`, borderRadius: 12, background: colors.card, height: 50 }}>
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" style={{ background: "none", border: "none", width: 40, height: 50, cursor: "pointer", color: colors.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Minus size={16} />
              </button>
              <span style={{ minWidth: 20, textAlign: "center", fontWeight: 700, color: colors.ink }}>{quantity}</span>
              <button onClick={() => setQuantity((q) => q + 1)} aria-label="Increase quantity" style={{ background: "none", border: "none", width: 40, height: 50, cursor: "pointer", color: colors.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Plus size={16} />
              </button>
            </div>
            <button
              className="aj-btn"
              onClick={handleAdd}
              style={{ flex: 1, height: 50, border: "none", borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: "pointer", background: justAdded ? colors.sageText : colors.ink, color: "#fff", transition: "background .2s ease" }}
            >
              {justAdded ? "Added ✓" : `Add to order · $${(dish.price * quantity).toFixed(2)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
