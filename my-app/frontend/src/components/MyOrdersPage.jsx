import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { colors, fonts } from "../theme";
import Logo from "./Logo";
import { getPlacedOrderIds, getOrder } from "../api";
import useSwipeBack from "../useSwipeBack";

const STATUS_META = {
  new: { label: "Received", color: colors.terracotta, bg: colors.terracottaBg },
  in_progress: { label: "Being prepared", color: colors.gold, bg: "#FBF1E4" },
  done: { label: "Ready", color: colors.sageText, bg: colors.sage },
  paid: { label: "Paid", color: colors.inkSoft, bg: colors.line },
};

const REFRESH_MS = 6000;

const ORDER_TYPE_LABELS = {
  dine_in: "In restaurant",
  pickup: "Pickup",
  delivery: "Delivery",
};

export default function MyOrdersPage({ onBack }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useSwipeBack(onBack);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const ids = getPlacedOrderIds();
      if (ids.length === 0) {
        if (!cancelled) {
          setOrders([]);
          setLoading(false);
        }
        return;
      }
      try {
        const results = await Promise.all(ids.map((id) => getOrder(id).catch(() => null)));
        if (!cancelled) {
          setOrders(results.filter(Boolean).reverse());
          setError(null);
        }
      } catch {
        if (!cancelled) setError("Couldn't load your orders — try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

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
            style={{ background: "none", border: "none", cursor: "pointer", color: colors.ink, display: "flex" }}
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
            margin: "0 0 4px",
            fontWeight: 500,
          }}
        >
          My orders
        </h1>
        <p style={{ fontSize: 13, color: colors.inkSoft, margin: "0 0 20px" }}>
          Updates automatically
        </p>

        {error && <p style={{ fontSize: 13, color: colors.terracotta, marginBottom: 16 }}>{error}</p>}

        {!loading && orders.length === 0 && !error && (
          <p style={{ fontSize: 14, color: colors.inkSoft }}>
            You haven't placed an order yet — add something from the menu to get started.
          </p>
        )}

        {orders.map((order, index) => {
          const meta = STATUS_META[order.status] ?? STATUS_META.new;
          const time = new Date(order.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          return (
            <div
              key={order.id}
              className="aj-card"
              style={{
                background: colors.card,
                border: `0.5px solid ${colors.line}`,
                borderRadius: 14,
                padding: "16px 18px",
                marginBottom: 14,
                animation: "aj-fade-up 0.4s cubic-bezier(0.16,1,0.3,1) both",
                animationDelay: `${index * 60}ms`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div>
                  <p style={{ fontFamily: fonts.display, fontSize: 17, color: colors.ink, margin: 0, fontWeight: 500 }}>
                    Order #{order.id}
                  </p>
                  <p style={{ fontSize: 12, color: colors.inkSoft, margin: "2px 0 0" }}>
                    {ORDER_TYPE_LABELS[order.order_type] ?? order.order_type}
                    {order.order_type === "dine_in" && order.table_label && ` · Table ${order.table_label}`}
                    {" · "}
                    {time}
                  </p>
                </div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: meta.color,
                    background: meta.bg,
                    padding: "4px 10px",
                    borderRadius: 20,
                    whiteSpace: "nowrap",
                  }}
                >
                  {meta.label}
                </span>
              </div>

              {order.items.map((item, i) => (
                <div key={i} style={{ fontSize: 14, color: colors.ink, margin: "0 0 4px" }}>
                  <b>{item.quantity}×</b> {item.name}
                  {item.notes && <span style={{ color: colors.terracotta }} dir="auto"> — {item.notes}</span>}
                </div>
              ))}

              {order.note && (
                <p
                  style={{
                    fontSize: 13,
                    color: colors.sageText,
                    background: colors.sage,
                    borderRadius: 8,
                    padding: "8px 10px",
                    margin: "10px 0 0",
                  }}
                >
                  Note: {order.note}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
