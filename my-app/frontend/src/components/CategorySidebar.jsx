import { useState } from "react";
import { X, ChevronDown, ChevronRight } from "lucide-react";
import { colors, fonts } from "../theme";

// The real filterable values (matching menuData.js category strings exactly)
// grouped under editorial umbrella labels. Groups with no "children" are
// filtered directly — there's nothing beneath them to expand.
const CATEGORY_GROUPS = [
  { label: "Appetizers", children: ["Cold Appetizers", "Hot Appetizers"] },
  { label: "Salad" },
  { label: "Main Items", children: ["Mashawi", "Italian Dishes", "Main Dishes", "Sea Food", "Pizza", "Rice"] },
  { label: "Dessert" },
  { label: "Drinks" },
  { label: "Tobacco" },
];

function findGroupOf(category) {
  return CATEGORY_GROUPS.find((g) => g.children?.includes(category))?.label ?? null;
}

export default function CategorySidebar({ activeCategory, onSelect, onClose }) {
  const [expanded, setExpanded] = useState(() => {
    const initial = new Set();
    const activeGroup = findGroupOf(activeCategory);
    if (activeGroup) initial.add(activeGroup);
    return initial;
  });

  const toggleExpand = (label) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const leafStyle = (active) => ({
    display: "block",
    width: "100%",
    textAlign: "left",
    background: active ? colors.ink : "transparent",
    color: active ? "#E1F5EE" : colors.ink,
    border: "none",
    borderRadius: 10,
    padding: "11px 14px",
    marginBottom: 4,
    marginRight: 12,
    fontSize: 14,
    fontWeight: active ? 600 : 500,
    cursor: "pointer",
  });

  return (
    <div
      className="aj-backdrop"
      style={{ position: "fixed", inset: 0, background: "rgba(27, 46, 44, 0.45)", zIndex: 20 }}
      onClick={onClose}
    >
      <div
        className="aj-drawer"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          width: "min(78vw, 300px)",
          background: colors.bg,
          borderRight: `0.5px solid ${colors.line}`,
          padding: "20px 8px 20px 20px",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
            paddingRight: 12,
          }}
        >
          <p style={{ fontFamily: fonts.display, fontSize: 18, color: colors.ink, margin: 0, fontWeight: 500 }}>
            Menu
          </p>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", color: colors.inkSoft, display: "flex" }}
          >
            <X size={20} />
          </button>
        </div>

        <button
          className="aj-btn"
          onClick={() => onSelect("All")}
          style={{ ...leafStyle(activeCategory === "All"), animation: "aj-fade-up 0.35s cubic-bezier(0.16,1,0.3,1) both" }}
        >
          All
        </button>

        {CATEGORY_GROUPS.map((group, index) => {
          const delay = `${(index + 1) * 25}ms`;

          if (!group.children) {
            return (
              <button
                key={group.label}
                className="aj-btn"
                onClick={() => onSelect(group.label)}
                style={{ ...leafStyle(activeCategory === group.label), animation: "aj-fade-up 0.35s cubic-bezier(0.16,1,0.3,1) both", animationDelay: delay }}
              >
                {group.label}
              </button>
            );
          }

          const isExpanded = expanded.has(group.label);
          const hasActiveChild = group.children.includes(activeCategory);

          return (
            <div key={group.label} style={{ animation: "aj-fade-up 0.35s cubic-bezier(0.16,1,0.3,1) both", animationDelay: delay }}>
              <button
                className="aj-btn"
                onClick={() => toggleExpand(group.label)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  textAlign: "left",
                  background: "transparent",
                  color: hasActiveChild ? colors.gold : colors.ink,
                  border: "none",
                  borderRadius: 10,
                  padding: "11px 14px",
                  marginBottom: 4,
                  marginRight: 12,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {group.label}
                {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>

              {isExpanded &&
                group.children.map((child) => (
                  <button
                    key={child}
                    className="aj-btn"
                    onClick={() => onSelect(child)}
                    style={{ ...leafStyle(activeCategory === child), paddingLeft: 26, fontSize: 13.5 }}
                  >
                    {child}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
