import { useState, useRef, useEffect } from "react";
import { X, NotebookPen, Send, Sparkles, Trash2, Check } from "lucide-react";
import { colors, fonts } from "../theme";
import { MENU_ITEMS } from "../data/menuData";
import { sendBotMessage } from "../api";

const GREETING =
  "Marhaba! I'm your AI waiter. Ask me for recommendations, or tell me what you'd like to order.";

const SUGGESTIONS = [
  "What do you recommend?",
  "Anything spicy?",
  "What's good for two people?",
  "I'll take the hummus",
];

const stepperBtnStyle = {
  background: "none",
  border: "none",
  padding: 2,
  fontSize: 16,
  fontWeight: 700,
  lineHeight: 1,
  color: colors.ink,
  cursor: "pointer",
};

function OrderCard({ items, onQtyChange, onRemove, onConfirm, confirmed, superseded }) {
  if (confirmed) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 13, color: colors.sageText, fontWeight: 600 }}>
        <Check size={14} /> Added to your order
      </div>
    );
  }

  if (superseded) {
    return (
      <div style={{ marginTop: 8, fontSize: 12.5, color: colors.inkSoft, fontStyle: "italic" }}>
        Updated below ↓
      </div>
    );
  }

  const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);

  return (
    <div
      style={{
        marginTop: 8,
        width: "100%",
        border: `0.5px solid ${colors.line}`,
        borderRadius: 12,
        overflow: "hidden",
        background: colors.bg,
      }}
    >
      {items.length === 0 && (
        <p style={{ fontSize: 12.5, color: colors.inkSoft, margin: 0, padding: "10px 12px" }}>
          Nothing left in this draft — ask me for something else.
        </p>
      )}
      {items.map((it, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 10px",
            borderBottom: `0.5px solid ${colors.line}`,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 13, color: colors.ink, margin: 0, fontWeight: 500 }}>{it.name}</p>
            {it.notes && (
              <p style={{ fontSize: 11, color: colors.terracotta, margin: 0 }}>{it.notes}</p>
            )}
            <p style={{ fontSize: 12, color: colors.inkSoft, margin: 0 }}>${it.price.toFixed(2)}</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
            <button onClick={() => onQtyChange(i, -1)} aria-label={`Decrease ${it.name} quantity`} style={stepperBtnStyle}>
              −
            </button>
            <span style={{ fontSize: 13, minWidth: 14, textAlign: "center" }}>{it.quantity}</span>
            <button onClick={() => onQtyChange(i, 1)} aria-label={`Increase ${it.name} quantity`} style={stepperBtnStyle}>
              +
            </button>
          </div>
          <button
            onClick={() => onRemove(i)}
            aria-label={`Remove ${it.name}`}
            style={{ background: "none", border: "none", cursor: "pointer", color: colors.inkSoft, flexShrink: 0 }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      {items.length > 0 && (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "8px 10px",
              fontSize: 13,
              fontWeight: 600,
              color: colors.ink,
            }}
          >
            <span>Subtotal</span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
          <button
            className="aj-btn"
            onClick={onConfirm}
            style={{
              width: "100%",
              background: colors.gold,
              color: colors.ink,
              border: "none",
              height: 42,
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Add to order
          </button>
        </>
      )}
    </div>
  );
}

export default function AIWaiterPanel({ onClose, onAddToCart, onGoToCart, tableLabel }) {
  const [messages, setMessages] = useState([{ from: "ai", text: GREETING }]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const send = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    setMessages((prev) => [...prev, { from: "user", text: trimmed }]);
    setInput("");
    setTyping(true);

    const nextHistory = [...history, { role: "user", content: trimmed }];
    setHistory(nextHistory);

    // The active (unconfirmed, not-yet-superseded) draft order, if any — sent
    // as ground truth so the bot can add/remove relative to what's actually
    // still on screen, including any edits the guest made to it themselves.
    // (The bot's own past reply text never carries the real item list.)
    const pendingOrder = [...messages]
      .reverse()
      .find((m) => m.orderCard && !m.orderCard.confirmed && !m.orderCard.superseded)?.orderCard.items;

    try {
      const res = await sendBotMessage(nextHistory, pendingOrder, tableLabel);
      const aiMsg = { from: "ai", text: res.reply };
      if (res.proposed_order?.length) {
        aiMsg.orderCard = { items: res.proposed_order, confirmed: false };
      }
      setMessages((prev) => {
        // A revised draft replaces the old one — mark any prior pending card
        // as superseded so there's never more than one active "Add to
        // order" button at a time.
        const withSuperseded = aiMsg.orderCard
          ? prev.map((m) =>
              m.orderCard && !m.orderCard.confirmed ? { ...m, orderCard: { ...m.orderCard, superseded: true } } : m
            )
          : prev;
        return [...withSuperseded, aiMsg];
      });
      if (res.reply) {
        setHistory((prev) => [...prev, { role: "assistant", content: res.reply }]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { from: "ai", text: "Sorry, I'm having trouble connecting right now — tap \"Call waiter\" and a real person will help." },
      ]);
    } finally {
      setTyping(false);
    }
  };

  const changeOrderQty = (msgIndex, itemIndex, delta) => {
    setMessages((prev) =>
      prev.map((m, mi) => {
        if (mi !== msgIndex || !m.orderCard) return m;
        const items = m.orderCard.items
          .map((it, ii) => (ii === itemIndex ? { ...it, quantity: it.quantity + delta } : it))
          .filter((it) => it.quantity > 0);
        return { ...m, orderCard: { ...m.orderCard, items } };
      })
    );
  };

  const removeOrderItem = (msgIndex, itemIndex) => {
    setMessages((prev) =>
      prev.map((m, mi) => {
        if (mi !== msgIndex || !m.orderCard) return m;
        return { ...m, orderCard: { ...m.orderCard, items: m.orderCard.items.filter((_, ii) => ii !== itemIndex) } };
      })
    );
  };

  const confirmOrder = (msgIndex) => {
    const orderCard = messages[msgIndex]?.orderCard;
    if (!orderCard?.items?.length) return;

    orderCard.items.forEach((item) => {
      const dish = MENU_ITEMS.find((d) => d.id === item.menu_item_slug);
      onAddToCart({
        dishId: item.menu_item_slug,
        name: item.name,
        photo: dish?.photo,
        basePrice: item.price,
        total: item.price,
        removed: [],
        addOns: [],
        notes: item.notes || null,
        qty: item.quantity,
      });
    });

    setMessages((prev) =>
      prev.map((m, mi) => (mi === msgIndex ? { ...m, orderCard: { ...m.orderCard, confirmed: true } } : m))
    );
    onGoToCart();
  };

  return (
    <div
      className="aj-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(27, 46, 44, 0.45)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        zIndex: 60,
      }}
      onClick={onClose}
    >
      <div
        className="aj-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 480,
          height: "min(92dvh, 720px)",
          maxHeight: "100dvh",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
          boxSizing: "border-box",
          background: colors.bg,
          borderRadius: "20px 20px 0 0",
          fontFamily: fonts.body,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "18px 20px",
            borderBottom: `0.5px solid ${colors.line}`,
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              className="aj-float"
              style={{
                position: "relative",
                width: 42,
                height: 42,
                borderRadius: "50%",
                background: `linear-gradient(135deg, ${colors.gold}, ${colors.terracotta})`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FFFFFF",
                flexShrink: 0,
              }}
            >
              <NotebookPen size={20} />
              <span
                className="aj-fab-pulse"
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                }}
              />
            </span>
            <div>
              <p style={{ fontFamily: fonts.display, fontSize: 16, color: colors.ink, margin: 0, fontWeight: 500 }}>
                AI Waiter
              </p>
              <p style={{ fontSize: 12, color: colors.sageText, margin: 0, display: "flex", alignItems: "center", gap: 4 }}>
                <Sparkles size={11} /> Ask me anything about the menu
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", color: colors.inkSoft, flexShrink: 0 }}
          >
            <X size={20} />
          </button>
        </div>

        <div
          ref={listRef}
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "16px 20px",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {messages.map((m, i) => (
            <div
              key={i}
              className="aj-confirm"
              style={{
                alignSelf: m.from === "ai" ? "flex-start" : "flex-end",
                maxWidth: m.orderCard ? "92%" : "82%",
                width: m.orderCard ? "92%" : "auto",
                display: "flex",
                flexDirection: "column",
                background: m.from === "ai" ? colors.card : colors.ink,
                color: m.from === "ai" ? colors.ink : colors.bg,
                border: m.from === "ai" ? `0.5px solid ${colors.line}` : "none",
                borderRadius: m.from === "ai" ? "4px 16px 16px 16px" : "16px 4px 16px 16px",
                padding: "10px 14px",
                fontSize: 14,
                lineHeight: 1.45,
                whiteSpace: "pre-line",
              }}
            >
              {m.text}
              {m.orderCard && (
                <OrderCard
                  items={m.orderCard.items}
                  confirmed={m.orderCard.confirmed}
                  superseded={m.orderCard.superseded}
                  onQtyChange={(itemIndex, delta) => changeOrderQty(i, itemIndex, delta)}
                  onRemove={(itemIndex) => removeOrderItem(i, itemIndex)}
                  onConfirm={() => confirmOrder(i)}
                />
              )}
            </div>
          ))}
          {typing && (
            <div
              style={{
                alignSelf: "flex-start",
                display: "flex",
                gap: 4,
                background: colors.card,
                border: `0.5px solid ${colors.line}`,
                borderRadius: "4px 16px 16px 16px",
                padding: "12px 16px",
              }}
            >
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="aj-typing-dot"
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: colors.inkSoft,
                    animationDelay: `${i * 0.15}s`,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {messages.length <= 1 && (
          <div
            style={{
              display: "flex",
              gap: 8,
              overflowX: "auto",
              padding: "0 20px 12px",
              flexShrink: 0,
            }}
          >
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                className="aj-pill aj-btn"
                onClick={() => send(s)}
                style={{
                  flexShrink: 0,
                  background: colors.sage,
                  color: colors.sageText,
                  border: "none",
                  fontSize: 12.5,
                  padding: "8px 14px",
                  borderRadius: 20,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 20px",
            borderTop: `0.5px solid ${colors.line}`,
            flexShrink: 0,
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about the menu or place an order..."
            style={{
              flex: 1,
              border: `0.5px solid ${colors.line}`,
              borderRadius: 22,
              padding: "11px 16px",
              fontSize: 14,
              outline: "none",
              background: colors.card,
              color: colors.ink,
            }}
          />
          <button
            type="submit"
            aria-label="Send"
            className="aj-btn"
            disabled={!input.trim()}
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              border: "none",
              background: input.trim() ? colors.gold : colors.line,
              color: colors.ink,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: input.trim() ? "pointer" : "default",
              flexShrink: 0,
            }}
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
