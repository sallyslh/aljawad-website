import { useEffect, useState } from "react";
import { colors, fonts } from "../theme";
import Logo from "./Logo";
import { getStaffList, login } from "../api";

const shellStyle = {
  background: colors.bg,
  minHeight: "100vh",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: fonts.body,
  padding: 24,
};

const titleStyle = {
  fontFamily: fonts.display,
  fontSize: 22,
  color: colors.ink,
  margin: "0 0 8px",
  textAlign: "center",
};

const subtitleStyle = {
  fontSize: 14,
  color: colors.inkSoft,
  margin: "0 0 28px",
  textAlign: "center",
  maxWidth: 280,
};

function NameList({ staff, loadError, onPick }) {
  return (
    <>
      <p style={titleStyle}>Who's signing in?</p>
      <p style={subtitleStyle}>Tap your name to continue.</p>

      {loadError && (
        <p style={{ fontSize: 13, color: colors.terracotta, textAlign: "center", marginBottom: 16 }}>{loadError}</p>
      )}

      <div style={{ width: "100%", maxWidth: 320, display: "flex", flexDirection: "column", gap: 10 }}>
        {staff.map((person) => (
          <button
            key={person.id}
            onClick={() => onPick(person)}
            className="aj-btn"
            style={{
              background: colors.card,
              color: colors.ink,
              border: `0.5px solid ${colors.line}`,
              borderRadius: 12,
              height: 52,
              fontSize: 16,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {person.name}
          </button>
        ))}
      </div>
    </>
  );
}

function PinPad({ person, onBack, onSuccess }) {
  const [pin, setPin] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (value) => {
    setChecking(true);
    setError(null);
    try {
      const staff = await login(person.id, value);
      onSuccess(staff);
    } catch (err) {
      setError(err.message);
      setPin("");
    } finally {
      setChecking(false);
    }
  };

  const press = (digit) => {
    if (checking) return;
    setPin((p) => (p + digit).slice(0, 6));
  };

  const backspace = () => setPin((p) => p.slice(0, -1));

  return (
    <>
      <p style={titleStyle}>Hi, {person.name}</p>
      <p style={subtitleStyle}>Enter your PIN.</p>

      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        {Array.from({ length: Math.max(pin.length, 4) }).map((_, i) => (
          <div
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: "50%",
              background: i < pin.length ? colors.ink : "transparent",
              border: `1.5px solid ${colors.line}`,
            }}
          />
        ))}
      </div>

      {error && (
        <p style={{ fontSize: 13, color: colors.terracotta, margin: "0 0 14px", textAlign: "center" }}>{error}</p>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, width: "100%", maxWidth: 260 }}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            onClick={() => press(d)}
            disabled={checking}
            style={{
              height: 56,
              borderRadius: 12,
              border: `0.5px solid ${colors.line}`,
              background: colors.card,
              color: colors.ink,
              fontSize: 20,
              fontWeight: 600,
              cursor: checking ? "default" : "pointer",
            }}
          >
            {d}
          </button>
        ))}
        <button
          onClick={backspace}
          disabled={checking}
          style={{
            height: 56,
            borderRadius: 12,
            border: `0.5px solid ${colors.line}`,
            background: "transparent",
            color: colors.inkSoft,
            fontSize: 16,
            cursor: checking ? "default" : "pointer",
          }}
        >
          ⌫
        </button>
        <button
          onClick={() => press("0")}
          disabled={checking}
          style={{
            height: 56,
            borderRadius: 12,
            border: `0.5px solid ${colors.line}`,
            background: colors.card,
            color: colors.ink,
            fontSize: 20,
            fontWeight: 600,
            cursor: checking ? "default" : "pointer",
          }}
        >
          0
        </button>
        <button
          onClick={() => submit(pin)}
          disabled={checking || pin.length < 4}
          style={{
            height: 56,
            borderRadius: 12,
            border: "none",
            background: pin.length >= 4 ? colors.gold : colors.line,
            color: colors.ink,
            fontSize: 14,
            fontWeight: 700,
            cursor: checking || pin.length < 4 ? "default" : "pointer",
          }}
        >
          {checking ? "…" : "Go"}
        </button>
      </div>

      <button
        onClick={onBack}
        disabled={checking}
        style={{
          marginTop: 24,
          background: "none",
          border: "none",
          color: colors.inkSoft,
          fontSize: 13,
          cursor: "pointer",
        }}
      >
        ← Not you? Pick another name
      </button>
    </>
  );
}

export default function StaffLoginScreen({ onSuccess }) {
  const [staff, setStaff] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    getStaffList()
      .then(setStaff)
      .catch((err) => setLoadError(err.message));
  }, []);

  return (
    <div className="aj-view" style={shellStyle}>
      <div style={{ marginBottom: 28 }}>
        <Logo size={32} />
      </div>

      {picked ? (
        <PinPad person={picked} onBack={() => setPicked(null)} onSuccess={onSuccess} />
      ) : (
        <NameList staff={staff} loadError={loadError} onPick={setPicked} />
      )}
    </div>
  );
}
