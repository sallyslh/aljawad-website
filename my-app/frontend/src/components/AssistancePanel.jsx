import { useState } from "react";
import { X, Bell, Receipt, Flame, Check } from "lucide-react";
import { colors, fonts } from "../theme";
import { sendRequest } from "../api";

const OPTIONS = [
  { key: "waiter", type: "call_waiter", label: "Call waiter", icon: Bell, bg: colors.gold, fg: colors.ink, ring: true },
  { key: "bill", type: "request_bill", label: "Request bill", icon: Receipt, bg: colors.ink, fg: colors.bg },
  { key: "shisha", type: "call_shisha", label: "Shisha service", icon: Flame, bg: colors.gold, fg: colors.ink, ring: true },
];

export default function AssistancePanel({ onClose, tableLabel, setTableLabel }) {
  const [sent, setSent] = useState(null);
  const [ringing, setRinging] = useState(null);
  const [error, setError] = useState(null);
  const [tableInput, setTableInput] = useState("");

  const handleTap = (key, type) => {
    setError(null);
    setRinging(key);
    setTimeout(async () => {
      setRinging(null);
      try {
        await sendRequest(tableLabel, type);
        setSent(key);
      } catch (err) {
        setError(err.message || "Couldn't send that — try again.");
      }
    }, 380);
  };

  const sentOption = OPTIONS.find((o) => o.key === sent);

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
        zIndex: 10,
      }}
      onClick={onClose}
    >
      <div
        className="aj-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          boxSizing: "border-box",
          maxWidth: 480,
          maxHeight: "100dvh",
          overflowY: "auto",
          background: colors.bg,
          borderRadius: "20px 20px 0 0",
          padding: "22px 20px calc(32px + env(safe-area-inset-bottom))",
          fontFamily: fonts.body,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            marginBottom: 20,
          }}
        >
          <div>
            <p
              style={{
                fontFamily: fonts.display,
                fontSize: 20,
                color: colors.ink,
                margin: "0 0 4px",
                fontWeight: 500,
              }}
            >
              Need something?
            </p>
            <p style={{ fontSize: 13, color: colors.inkSoft, margin: 0 }}>
              Tap an icon below — we'll be right over.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", color: colors.inkSoft, flexShrink: 0 }}
          >
            <X size={20} />
          </button>
        </div>

        {sent ? (
          <div
            className="aj-confirm"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              padding: "20px 12px 8px",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: sentOption?.bg ?? colors.sage,
                color: sentOption?.fg ?? colors.sageText,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 14,
              }}
            >
              <Check size={26} />
            </div>
            <p style={{ fontSize: 15, color: colors.ink, fontWeight: 500, margin: "0 0 4px" }}>
              {sentOption?.label} sent
            </p>
            <p className="aj-confirm" style={{ fontSize: 13, color: colors.inkSoft, margin: 0 }}>
              A member of staff is on the way.
            </p>
          </div>
        ) : !tableLabel ? (
          <div>
            <p style={{ fontSize: 13, color: colors.inkSoft, margin: "0 0 10px" }}>
              What table are you at? We'll need that to send someone over.
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                autoFocus
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value)}
                placeholder="Table number"
                inputMode="numeric"
                style={{
                  flex: 1,
                  border: `0.5px solid ${colors.line}`,
                  borderRadius: 10,
                  padding: "10px 12px",
                  fontSize: 14,
                  fontFamily: fonts.body,
                  color: colors.ink,
                  background: colors.card,
                  outline: "none",
                }}
              />
              <button
                className="aj-btn"
                onClick={() => tableInput.trim() && setTableLabel(tableInput.trim())}
                disabled={!tableInput.trim()}
                style={{
                  background: colors.gold,
                  color: colors.ink,
                  border: "none",
                  borderRadius: 10,
                  padding: "0 18px",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: tableInput.trim() ? "pointer" : "default",
                  opacity: tableInput.trim() ? 1 : 0.6,
                }}
              >
                Continue
              </button>
            </div>
          </div>
        ) : (
          <div>
            {error && (
              <p style={{ fontSize: 13, color: colors.terracotta, margin: "0 0 12px" }}>
                {error}
              </p>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
            {OPTIONS.map(({ key, type, label, icon: Icon, bg, fg, ring }, index) => (
              <button
                key={key}
                className="aj-card aj-btn"
                onClick={() => handleTap(key, type)}
                disabled={ringing !== null}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 10,
                  background: colors.card,
                  border: `0.5px solid ${colors.line}`,
                  borderRadius: 14,
                  padding: "18px 6px", minWidth: 0, boxSizing: "border-box",
                  cursor: "pointer",
                  animation: "aj-fade-up 0.35s cubic-bezier(0.16,1,0.3,1) both",
                  animationDelay: `${index * 40}ms`,
                }}
              >
                <span
                  className={ringing === key && ring ? "aj-ring-bell" : undefined}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: bg,
                    color: fg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={19} />
                </span>
                <span style={{ fontSize: 12.5, color: colors.ink, fontWeight: 500, textAlign: "center", lineHeight: 1.25 }}>{label}</span>
              </button>
            ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
