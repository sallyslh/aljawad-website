import { useState } from "react";
import { Check, ArrowLeft } from "lucide-react";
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
          <button
            onClick={onBack}
            aria-label="Back to menu"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: colors.ink,
              display: "flex",
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <Logo size={22} />
          <div style={{ width: 20 }} />
        </div>

        {!NO_PHOTO_CATEGORIES.has(dish.category) && (
          <div className="aj-photo-wrap" style={{ borderRadius: "120px 120px 12px 12px", marginBottom: 16 }}>
            {dish.photo ? (
              <img
                src={dish.photo}
                alt={dish.name}
                className="aj-photo"
                decoding="async"
                style={{
                  aspectRatio: "4 / 3",
                  width: "100%",
                  objectFit: "cover",
                  borderRadius: "120px 120px 12px 12px",
                }}
              />
            ) : (
              <div
                className="aj-photo"
                style={{
                  aspectRatio: "4 / 3",
                  background: colors.photoBg,
                  borderRadius: "120px 120px 12px 12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: colors.inkSoft,
                  fontSize: 13,
                }}
              >
                dish photo
              </div>
            )}
          </div>
        )}

        <p
          style={{
            fontSize: 12,
            color: colors.inkSoft,
            margin: "0 0 4px",
            textTransform: "uppercase",
            letterSpacing: 0.5,
          }}
        >
          {dish.category}
        </p>
        <h1
          style={{
            fontFamily: fonts.display,
            fontSize: 22,
            color: colors.ink,
            margin: "0 0 12px",
            fontWeight: 500,
          }}
        >
          {dish.name}
        </h1>
        <p
          style={{
            fontSize: 20,
            color: colors.ink,
            fontWeight: 600,
            margin: "0 0 20px",
          }}
        >
          ${dish.price.toFixed(2)}
        </p>

        {hasCustomization ? (
          <div style={{ marginBottom: 20 }}>
            {dish.core.map((name, index) => (
              <div
                key={name}
                style={{
                  width: "100%",
                  borderBottom: `0.5px solid ${colors.line}`,
                  padding: "13px 0",
                  animation: "aj-fade-up 0.4s cubic-bezier(0.16,1,0.3,1) both",
                  animationDelay: `${index * 30}ms`,
                }}
              >
                <span
                  dir="auto"
                  style={{
                    display: "block",
                    fontSize: 16,
                    textAlign: "right",
                    color: colors.ink,
                  }}
                >
                  {name}
                </span>
              </div>
            ))}

            {dish.removable.map((name, index) => {
              const isRemoved = removed.includes(name);
              return (
                <button
                  key={name}
                  onClick={() => toggleIngredient(name)}
                  aria-pressed={!isRemoved}
                  style={{
                    display: "flex",
                    flexDirection: "row-reverse",
                    alignItems: "center",
                    gap: 12,
                    width: "100%",
                    background: "none",
                    border: "none",
                    borderBottom: `0.5px solid ${colors.line}`,
                    padding: "13px 0",
                    cursor: "pointer",
                    animation: "aj-fade-up 0.4s cubic-bezier(0.16,1,0.3,1) both",
                    animationDelay: `${(dish.core.length + index) * 30}ms`,
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      flexShrink: 0,
                      border: `1.5px solid ${isRemoved ? colors.line : colors.ink}`,
                      background: "transparent",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transition: "border-color 0.15s ease",
                    }}
                  >
                    {!isRemoved && <Check size={14} color={colors.ink} />}
                  </span>
                  <span
                    dir="auto"
                    style={{
                      fontSize: 16,
                      flex: 1,
                      textAlign: "right",
                      color: isRemoved ? colors.inkSoft : colors.ink,
                      textDecoration: isRemoved ? "line-through" : "none",
                    }}
                  >
                    {name}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p style={{ fontSize: 13, color: colors.inkSoft, margin: "0 0 20px" }}>
            No customization details available for this dish yet.
          </p>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <span style={{ fontSize: 14, color: colors.ink, fontWeight: 500 }}>Quantity</span>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <button
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              style={{
                background: "none",
                border: "none",
                padding: 4,
                fontSize: 22,
                fontWeight: 700,
                lineHeight: 1,
                color: colors.ink,
                cursor: "pointer",
              }}
            >
              −
            </button>
            <span style={{ fontSize: 16, fontWeight: 700, color: colors.ink, minWidth: 16, textAlign: "center" }}>
              {quantity}
            </span>
            <button
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="Increase quantity"
              style={{
                background: "none",
                border: "none",
                padding: 4,
                fontSize: 22,
                fontWeight: 700,
                lineHeight: 1,
                color: colors.ink,
                cursor: "pointer",
              }}
            >
              +
            </button>
          </div>
        </div>

        <button
          className="aj-btn"
          onClick={handleAdd}
          style={{
            width: "100%",
            background: justAdded ? colors.sageText : colors.gold,
            color: justAdded ? "#FFFFFF" : colors.ink,
            border: "none",
            borderRadius: 10,
            height: 48,
            fontSize: 15,
            fontWeight: 600,
            cursor: "pointer",
            transition: "background 0.2s ease, color 0.2s ease",
          }}
        >
          {justAdded ? "Added ✓" : quantity > 1 ? `Add ${quantity} to order` : "Add to order"}
        </button>

        {justAdded && (
          <button
            className="aj-btn"
            onClick={onGoToCart}
            style={{
              width: "100%",
              background: "none",
              color: colors.ink,
              border: `1px solid ${colors.line}`,
              borderRadius: 10,
              height: 44,
              marginTop: 10,
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
              animation: "aj-fade-up 0.3s cubic-bezier(0.16,1,0.3,1) both",
            }}
          >
            View order
          </button>
        )}
      </div>
    </div>
  );
}
