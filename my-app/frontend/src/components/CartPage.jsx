import { ArrowLeft, Trash2, UtensilsCrossed, Package, Bike } from "lucide-react";
import { colors, fonts } from "../theme";
import Logo from "./Logo";
import useSwipeBack from "../useSwipeBack";

const ORDER_TYPE_META = {
  dine_in: { label: "In restaurant", icon: UtensilsCrossed },
  pickup: { label: "Pickup", icon: Package },
  delivery: { label: "Delivery", icon: Bike },
};

const fieldStyle = {
  width: "100%",
  border: `0.5px solid ${colors.line}`,
  borderRadius: 10,
  padding: "10px 12px",
  fontSize: 14,
  fontFamily: fonts.body,
  color: colors.ink,
  background: colors.card,
  outline: "none",
  marginBottom: 10,
  boxSizing: "border-box",
};

export default function CartPage({
  cart,
  onBack,
  onRemoveLine,
  onPlaceOrder,
  note,
  setNote,
  placing,
  error,
  orderType,
  tableLabel,
  setTableLabel,
  customerName,
  setCustomerName,
  customerPhone,
  setCustomerPhone,
  deliveryAddress,
  setDeliveryAddress,
  onEditCheckout,
}) {
  const subtotal = cart.reduce((sum, line) => sum + line.total * line.qty, 0);
  useSwipeBack(onBack);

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
      <div style={{ width: "100%", maxWidth: 480, padding: "20px 16px 40px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 20,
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

        <h1
          style={{
            fontFamily: fonts.display,
            fontSize: 20,
            color: colors.ink,
            margin: "0 0 16px",
            fontWeight: 500,
          }}
        >
          Your order
        </h1>

        {cart.length === 0 && (
          <p style={{ fontSize: 14, color: colors.inkSoft }}>
            Your cart is empty. Add a dish from the menu to get started.
          </p>
        )}

        {cart.map((line, index) => (
          <div
            key={index}
            className="aj-card"
            style={{
              background: colors.card,
              border: `0.5px solid ${colors.line}`,
              borderRadius: 12,
              padding: "12px 14px",
              marginBottom: 12,
              animation: "aj-fade-up 0.4s cubic-bezier(0.16,1,0.3,1) both",
              animationDelay: `${index * 50}ms`,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 10,
              }}
            >
              {line.photo ? (
                <img
                  src={line.photo}
                  alt={line.name}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 10,
                    objectFit: "cover",
                    flexShrink: 0,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 10,
                    background: colors.photoBg,
                    flexShrink: 0,
                  }}
                />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 15, color: colors.ink, margin: "0 0 4px", fontWeight: 500 }}>
                  {line.name}
                </p>
                {line.removed.length > 0 && (
                  <p style={{ fontSize: 12, color: colors.terracotta, margin: "0 0 2px" }} dir="auto">
                    No {line.removed.join(", ")}
                  </p>
                )}
                {line.notes && (
                  <p style={{ fontSize: 12, color: colors.terracotta, margin: "0 0 2px" }}>{line.notes}</p>
                )}
                {line.addOns.length > 0 &&
                  line.addOns.map((a) => (
                    <p key={a.name} style={{ fontSize: 12, color: colors.sageText, margin: "0 0 2px" }}>
                      + {a.name} (${a.price.toFixed(2)})
                    </p>
                  ))}
              </div>
              <button
                onClick={() => onRemoveLine(index)}
                aria-label={`Remove ${line.name} from cart`}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: colors.inkSoft,
                  flexShrink: 0,
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <p style={{ fontSize: 14, color: colors.ink, margin: "8px 0 0", fontWeight: 500 }}>
              ${line.total.toFixed(2)}
            </p>
          </div>
        ))}

        {cart.length > 0 && (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              {(() => {
                const Icon = ORDER_TYPE_META[orderType]?.icon ?? UtensilsCrossed;
                return <Icon size={16} color={colors.ink} />;
              })()}
              <p style={{ fontSize: 14, color: colors.ink, fontWeight: 600, margin: 0, flex: 1 }}>
                {ORDER_TYPE_META[orderType]?.label ?? orderType} order
              </p>
              <button
                onClick={onEditCheckout}
                style={{
                  background: "none",
                  border: "none",
                  color: colors.gold,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Change
              </button>
            </div>

            {orderType === "dine_in" && (
              <input
                value={tableLabel || ""}
                onChange={(e) => setTableLabel(e.target.value)}
                placeholder="Table number"
                inputMode="numeric"
                style={fieldStyle}
              />
            )}

            {orderType !== "dine_in" && (
              <>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your name"
                  style={fieldStyle}
                />
                <input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone number"
                  inputMode="tel"
                  style={fieldStyle}
                />
              </>
            )}

            {orderType === "delivery" && (
              <input
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Delivery address"
                style={fieldStyle}
              />
            )}

            <p style={{ fontSize: 13, color: colors.inkSoft, margin: "10px 0 8px" }}>
              Note for your order (optional)
            </p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. no ice, allergic to nuts, extra napkins…"
              rows={2}
              style={{
                width: "100%",
                resize: "vertical",
                border: `0.5px solid ${colors.line}`,
                borderRadius: 10,
                padding: "10px 12px",
                fontSize: 14,
                fontFamily: fonts.body,
                color: colors.ink,
                background: colors.card,
                outline: "none",
                marginBottom: 16,
                boxSizing: "border-box",
              }}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                borderTop: `0.5px solid ${colors.line}`,
                paddingTop: 12,
                marginTop: 8,
                marginBottom: 20,
              }}
            >
              <span style={{ fontSize: 15, color: colors.ink, fontWeight: 500 }}>Subtotal</span>
              <span style={{ fontSize: 15, color: colors.ink, fontWeight: 500 }}>
                ${subtotal.toFixed(2)}
              </span>
            </div>
            {error && (
              <p style={{ fontSize: 13, color: colors.terracotta, margin: "0 0 12px" }}>
                {error}
              </p>
            )}
            <button
              className="aj-btn"
              onClick={onPlaceOrder}
              disabled={placing}
              style={{
                width: "100%",
                background: colors.gold,
                color: colors.ink,
                border: "none",
                borderRadius: 10,
                height: 48,
                fontSize: 15,
                fontWeight: 600,
                cursor: placing ? "default" : "pointer",
                opacity: placing ? 0.7 : 1,
              }}
            >
              {placing ? "Placing order…" : `Place order — $${subtotal.toFixed(2)}`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
