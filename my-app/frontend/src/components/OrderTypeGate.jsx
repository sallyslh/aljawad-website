import { useState } from "react";
import { UtensilsCrossed, Package, Bike } from "lucide-react";
import { colors, fonts } from "../theme";
import Logo from "./Logo";

const ORDER_TYPES = [
  { key: "dine_in", label: "In restaurant", icon: UtensilsCrossed },
  { key: "pickup", label: "Pickup", icon: Package },
  { key: "delivery", label: "Delivery", icon: Bike },
];

// Only the fulfillment type is decided up front — table number / name /
// phone / address are asked for later, at checkout, not here.
export default function OrderTypeGate({ initialOrderType, onSubmit }) {
  const [orderType, setOrderType] = useState(initialOrderType || null);

  const handleContinue = () => {
    if (orderType) onSubmit(orderType);
  };

  return (
    <div
      className="aj-view"
      style={{
        background: colors.bg,
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: fonts.body,
        padding: 24,
      }}
    >
      <div style={{ marginBottom: 24 }}>
        <Logo size={32} />
      </div>

      <p
        style={{
          fontFamily: fonts.display,
          fontSize: 22,
          color: colors.ink,
          margin: "0 0 8px",
          textAlign: "center",
        }}
      >
        How would you like to order?
      </p>
      <p style={{ fontSize: 14, color: colors.inkSoft, margin: "0 0 24px", textAlign: "center", maxWidth: 280 }}>
        We'll ask for the details when you check out.
      </p>

      <div style={{ width: "100%", maxWidth: 320 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 18 }}>
          {ORDER_TYPES.map(({ key, label, icon: Icon }) => {
            const active = orderType === key;
            return (
              <button
                key={key}
                onClick={() => setOrderType(key)}
                className="aj-pill"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                  padding: "14px 4px",
                  borderRadius: 12,
                  border: `1px solid ${active ? colors.ink : colors.line}`,
                  background: active ? colors.ink : colors.card,
                  color: active ? colors.bg : colors.ink,
                  cursor: "pointer",
                }}
              >
                <Icon size={18} />
                <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
              </button>
            );
          })}
        </div>

        <button
          className="aj-btn"
          onClick={handleContinue}
          disabled={!orderType}
          style={{
            width: "100%",
            background: orderType ? colors.gold : colors.line,
            color: colors.ink,
            border: "none",
            borderRadius: 10,
            height: 48,
            fontSize: 15,
            fontWeight: 600,
            cursor: orderType ? "pointer" : "default",
            marginTop: 4,
          }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
