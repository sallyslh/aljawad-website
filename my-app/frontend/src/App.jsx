import { useMemo, useRef, useState } from "react";
import MenuPage from "./components/MenuPage";
import useHistoryLayers from "./useHistoryLayers";
import { placeOrder, readTableLabelFromUrl, saveTableLabel, addPlacedOrderId, generateUUID } from "./api";
import MyOrdersPage from "./components/MyOrdersPage";
import DishDetailPage from "./components/DishDetailPage";
import CartPage from "./components/CartPage";
import AssistancePanel from "./components/AssistancePanel";
import AIWaiterPanel from "./components/AIWaiterPanel";
import SplashScreen from "./components/SplashScreen";
import HomePage from "./components/HomePage";
import OrderTypeGate from "./components/OrderTypeGate";
import { colors, fonts } from "./theme";

// Shared motion system — subtle, slow, ease-out. No bounce, no elastic.
const MotionStyles = () => (
  <style>{`
    @keyframes aj-fade-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes aj-fade-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes aj-slide-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
    @keyframes aj-slide-right { from { transform: translateX(-100%); } to { transform: translateX(0); } }
    @keyframes aj-scale-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
    @keyframes aj-pulse-ring { 0% { box-shadow: 0 0 0 0 rgba(176,141,87,0.5); } 70% { box-shadow: 0 0 0 12px rgba(176,141,87,0); } 100% { box-shadow: 0 0 0 0 rgba(176,141,87,0); } }
    @keyframes aj-bell-ring { 0%, 100% { transform: rotate(0deg); } 15% { transform: rotate(-16deg); } 30% { transform: rotate(13deg); } 45% { transform: rotate(-9deg); } 60% { transform: rotate(6deg); } 75% { transform: rotate(-3deg); } }
    @keyframes aj-bounce-dot { 0%, 80%, 100% { transform: translateY(0); opacity: 0.4; } 40% { transform: translateY(-4px); opacity: 1; } }
    @keyframes aj-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }

    .aj-reveal { opacity: 0; transform: translateY(28px); transition: opacity .85s cubic-bezier(0.16,1,0.3,1), transform .85s cubic-bezier(0.16,1,0.3,1); transition-delay: var(--d, 0ms); }
    .aj-reveal.in { opacity: 1; transform: none; }
    .aj-underline { position: relative; display: inline-block; padding-bottom: 8px; }
    .aj-underline::after { content: ""; position: absolute; left: 0; bottom: 0; height: 2px; width: 100%; background: #E9B16B; transform: scaleX(0); transform-origin: left; transition: transform 1s .25s cubic-bezier(0.16,1,0.3,1); }
    .aj-reveal.in .aj-underline::after, .aj-underline.in::after { transform: scaleX(1); }
    .aj-view { animation: aj-fade-in 0.35s ease both; }
    .aj-card { transition: transform 0.3s cubic-bezier(0.16,1,0.3,1), box-shadow 0.3s ease, border-color 0.3s ease; }
    .aj-card:hover { transform: translateY(-3px); box-shadow: 0 10px 24px rgba(27,46,44,0.08); border-color: #B08D57; }
    .aj-photo-wrap { overflow: hidden; }
    .aj-photo { transition: transform 0.5s cubic-bezier(0.16,1,0.3,1); }
    .aj-photo-wrap:hover .aj-photo { transform: scale(1.04); }
    .aj-pill { transition: background 0.25s ease, color 0.25s ease, border-color 0.25s ease; }
    .aj-chip { transition: opacity 0.25s ease, transform 0.25s ease, background 0.25s ease; }
    .aj-btn { transition: transform 0.15s ease, opacity 0.2s ease; }
    .aj-btn:active { transform: scale(0.97); }
    .aj-cartbar { animation: aj-slide-up 0.4s cubic-bezier(0.16,1,0.3,1) both; }
    .aj-backdrop { animation: aj-fade-in 0.2s ease both; }
    .aj-sheet { animation: aj-slide-up 0.4s cubic-bezier(0.16,1,0.3,1) both; }
    .aj-drawer { animation: aj-slide-right 0.35s cubic-bezier(0.16,1,0.3,1) both; }
    .aj-confirm { animation: aj-scale-in 0.45s cubic-bezier(0.16,1,0.3,1) both; }
    .aj-fab-pulse { animation: aj-pulse-ring 2.4s cubic-bezier(0.4,0,0.6,1) infinite; }
    .aj-ring-bell { animation: aj-bell-ring 0.6s ease; transform-origin: 50% 0%; }
    .aj-typing-dot { animation: aj-bounce-dot 1.2s ease-in-out infinite; }
    .aj-float { animation: aj-float 3.4s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .aj-view, .aj-card, .aj-photo, .aj-pill, .aj-chip, .aj-btn, .aj-cartbar, .aj-backdrop, .aj-sheet, .aj-confirm,
      .aj-reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
      .aj-fab-pulse, .aj-ring-bell, .aj-typing-dot, .aj-float, .aj-drawer {
        animation: none !important; transition: none !important;
      }
    }
  `}</style>
);

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setView] = useState("menu"); // "menu" | "dish" | "cart"
  const [activeDishId, setActiveDishId] = useState(null);
  const [cart, setCart] = useState([]);
  // A fresh id whenever the cart's contents actually change, reused across
  // retries of the same cart — lets placeOrder survive a dropped response
  // (customer taps "place order" again) without creating a duplicate order.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute is the point; the value itself doesn't read cart
  const orderIdempotencyKey = useMemo(() => generateUUID(), [cart]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aiWaiterOpen, setAiWaiterOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  // Which table this session belongs to, if any — read once from the QR
  // code's ?table= link if present (see src/api.js), remembered across
  // refreshes. No longer required up front: browsing and ordering both work
  // without one, since dine-in is now just one of three checkout options.
  const [tableLabel, setTableLabel] = useState(() => readTableLabelFromUrl());
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState(null);
  const [orderNote, setOrderNote] = useState("");
  const returnToMenuTimer = useRef(null);

  // Fulfillment type — asked once, right after the splash screen, before the
  // menu is shown at all. null means "not chosen yet". The actual details
  // (table number / name / phone / address) are asked for later, at
  // checkout, not here — see CartPage.
  const [orderType, setOrderType] = useState("dine_in"); // "dine_in" for now; pickup/delivery come later
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");

  const handleTableLabelChange = (label) => {
    saveTableLabel(label);
    setTableLabel(label);
  };

  // Kept here (instead of inside MenuPage) so search/category/scroll survive
  // a trip into a dish's detail page and back.
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [menuScrollY, setMenuScrollY] = useState(0);

  // Phone "back" (swipe from the left edge, Android back, browser back)
  // closes whatever is on top: a panel first, then a dish/cart/orders page.
  const layerDepth = (view !== "menu" ? 1 : 0) + (helpOpen || aiWaiterOpen ? 1 : 0);
  useHistoryLayers(layerDepth, () => {
    if (aiWaiterOpen) setAiWaiterOpen(false);
    else if (helpOpen) setHelpOpen(false);
    else if (view !== "menu") setView("menu");
  });

  const handleOpenDish = (dishId) => {
    setMenuScrollY(window.scrollY);
    setActiveDishId(dishId);
    setView("dish");
  };

  const handleAddToCart = (line) => {
    setCart((prev) => [...prev, line]);
  };

  const handleRemoveLine = (index) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const handlePlaceOrder = async () => {
    if (orderType === "dine_in" && !tableLabel?.trim()) {
      setOrderError("Enter your table number to place a dine-in order.");
      return;
    }
    if (orderType !== "dine_in" && (!customerName.trim() || !customerPhone.trim())) {
      setOrderError("Enter your name and phone number to continue.");
      return;
    }
    if (orderType === "delivery" && !deliveryAddress.trim()) {
      setOrderError("Enter a delivery address to continue.");
      return;
    }

    setOrderError(null);
    setPlacingOrder(true);
    try {
      const placed = await placeOrder(
        { orderType, tableLabel, customerName, customerPhone, deliveryAddress },
        cart,
        orderNote,
        orderIdempotencyKey
      );
      addPlacedOrderId(placed.id);
      setOrderPlaced(true);
      setCart([]);
      setOrderNote("");
      returnToMenuTimer.current = setTimeout(() => {
        setOrderPlaced(false);
        setView("menu");
      }, 1800);
    } catch (err) {
      setOrderError(err.message || "Couldn't place the order — try again.");
    } finally {
      setPlacingOrder(false);
    }
  };

  // The splash sits on top of the real page instead of replacing it, so the
  // homepage (and its hero film) loads and starts playing underneath during
  // the logo animation, and nothing white shows when the splash fades out.
  const splash = showSplash ? <SplashScreen onDone={() => setShowSplash(false)} /> : null;

  if (!orderType) {
    return (
      <>
        <MotionStyles />
        {splash}
        <OrderTypeGate initialOrderType={tableLabel ? "dine_in" : null} onSubmit={setOrderType} />
      </>
    );
  }

  if (orderPlaced) {
    return (
      <>
        <MotionStyles />
        <div
          className="aj-confirm"
          style={{
            background: colors.ink,
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: fonts.body,
            color: colors.bg,
            textAlign: "center",
            padding: 24,
          }}
        >
          <p style={{ fontFamily: fonts.display, fontSize: 24, margin: "0 0 8px" }}>
            Order sent to the kitchen
          </p>
          <p style={{ fontSize: 14, color: "#9FE1CB", margin: "0 0 24px" }}>
            You'll see it move from received to ready.
          </p>
          <button
            className="aj-btn"
            onClick={() => {
              clearTimeout(returnToMenuTimer.current);
              setOrderPlaced(false);
              setView("orders");
            }}
            style={{
              background: colors.gold,
              color: colors.ink,
              border: "none",
              borderRadius: 10,
              height: 44,
              padding: "0 22px",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            View my order
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <MotionStyles />
      {splash}

      {view === "menu" && (
        <div className="aj-view" key="menu">
          <HomePage />
          <MenuPage
            cart={cart}
            tableLabel={tableLabel}
            orderType={orderType}
            onOpenDish={handleOpenDish}
            onOpenCart={() => {
              setMenuScrollY(window.scrollY);
              setView("cart");
            }}
            onOpenHelp={() => setHelpOpen(true)}
            onOpenAIWaiter={() => setAiWaiterOpen(true)}
            onOpenMyOrders={() => setView("orders")}
            query={query}
            setQuery={setQuery}
            activeCategory={activeCategory}
            setActiveCategory={setActiveCategory}
            restoreScrollY={menuScrollY}
          />
        </div>
      )}

      {view === "dish" && (
        <div className="aj-view" key="dish">
          <DishDetailPage
            dishId={activeDishId}
            onBack={() => setView("menu")}
            onAddToCart={handleAddToCart}
            onGoToCart={() => setView("cart")}
          />
        </div>
      )}

      {view === "cart" && (
        <div className="aj-view" key="cart">
          <CartPage
            cart={cart}
            onBack={() => setView("menu")}
            onRemoveLine={handleRemoveLine}
            onPlaceOrder={handlePlaceOrder}
            note={orderNote}
            setNote={setOrderNote}
            placing={placingOrder}
            error={orderError}
            orderType={orderType}
            tableLabel={tableLabel}
            setTableLabel={handleTableLabelChange}
            customerName={customerName}
            setCustomerName={setCustomerName}
            customerPhone={customerPhone}
            setCustomerPhone={setCustomerPhone}
            deliveryAddress={deliveryAddress}
            setDeliveryAddress={setDeliveryAddress}
            onEditCheckout={() => setOrderType(null)}
          />
        </div>
      )}

      {view === "orders" && (
        <div className="aj-view" key="orders">
          <MyOrdersPage onBack={() => setView("menu")} />
        </div>
      )}

      {helpOpen && (
        <AssistancePanel
          onClose={() => setHelpOpen(false)}
          tableLabel={tableLabel}
          setTableLabel={handleTableLabelChange}
        />
      )}
      {aiWaiterOpen && (
        <AIWaiterPanel
          onClose={() => setAiWaiterOpen(false)}
          onAddToCart={handleAddToCart}
          tableLabel={tableLabel}
          onGoToCart={() => {
            setAiWaiterOpen(false);
            setView("cart");
          }}
        />
      )}
    </>
  );
}
