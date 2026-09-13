import { useEffect, useState } from "react";
import { colors, fonts } from "./theme";
import {
  getOrders,
  updateOrderStatus,
  getRequests,
  updateRequestStatus,
  getBotConversations,
  getBotConversation,
  getStoredStaff,
  clearStoredStaff,
  getWebSocketUrl,
} from "./api";
import StaffLoginScreen from "./components/StaffLoginScreen";

const ORDER_STATUS_ORDER = ["new", "in_progress", "done", "paid"];

const ORDER_STATUS_META = {
  new: { label: "New", color: colors.terracotta, bg: colors.terracottaBg, next: "in_progress", nextLabel: "Mark in progress" },
  in_progress: { label: "In Progress", color: colors.gold, bg: "#FBF1E4", next: "done", nextLabel: "Mark done" },
  done: { label: "Done", color: colors.sageText, bg: colors.sage, next: "paid", nextLabel: "Mark paid" },
  paid: { label: "Paid", color: colors.inkSoft, bg: colors.line, next: null, nextLabel: null },
};

const REQUEST_STATUS_ORDER = ["pending", "acknowledged", "done"];

const REQUEST_STATUS_META = {
  pending: { label: "Pending", color: colors.terracotta, bg: colors.terracottaBg, next: "acknowledged", nextLabel: "Mark acknowledged" },
  acknowledged: { label: "Acknowledged", color: colors.gold, bg: "#FBF1E4", next: "done", nextLabel: "Mark done" },
  done: { label: "Done", color: colors.sageText, bg: colors.sage, next: null, nextLabel: null },
};

const ORDER_TYPE_META = {
  dine_in: { label: "In restaurant", color: colors.ink, bg: colors.line },
  pickup: { label: "Pickup", color: colors.ink, bg: colors.line },
  delivery: { label: "Delivery", color: colors.ink, bg: colors.line },
};

const ORDER_TYPE_FILTERS = [
  { key: "all", label: "All" },
  { key: "dine_in", label: "In restaurant" },
  { key: "pickup", label: "Pickup" },
  { key: "delivery", label: "Delivery" },
];

const REQUEST_TYPE_LABELS = {
  call_waiter: "Call waiter",
  request_bill: "Request bill",
  more_water: "More water",
  extra_utensils: "Extra utensils",
  call_shisha: "Shisha service",
};

const TABS = [
  { key: "orders", label: "Orders" },
  { key: "requests", label: "Requests" },
  { key: "shisha", label: "Shisha" },
  { key: "bot", label: "Bot Chats" },
];

// Mirrors the backend's per-role access (see require_role in auth.py and the
// SHISHA_TYPES/WAITER_TYPES split in routes/requests.py) — a waiter never
// sees Shisha or Bot Chats, shisha staff only ever see Shisha, admin sees
// everything. This is UI convenience only; the real enforcement is server-side.
const TAB_ROLES = {
  orders: ["admin", "waiter"],
  requests: ["admin", "waiter"],
  shisha: ["admin", "shisha"],
  bot: ["admin"],
};

function StatusPill({ meta }) {
  return (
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
  );
}

// A horizontal row of status columns (New | In Progress | Done | Paid, etc.)
// instead of stacked sections — every status keeps its own place on screen
// so the board stays easy to scan at a glance. Swipe/scroll sideways on a
// narrow screen; on a wide one, most or all columns show at once.
function StatusBoard({ columns, metaMap, renderItem, emptyLabel }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 14,
        overflowX: "auto",
        paddingBottom: 8,
        scrollSnapType: "x proximity",
      }}
    >
      {columns.map(({ status, items }) => {
        const meta = metaMap[status];
        return (
          <div
            key={status}
            style={{
              flex: "0 0 auto",
              width: 264,
              scrollSnapAlign: "start",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 12,
                padding: "6px 10px",
                borderRadius: 10,
                background: meta.bg,
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: meta.color }}>
                {meta.label}
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: meta.color }}>{items.length}</span>
            </div>

            {items.length === 0 ? (
              <p style={{ fontSize: 13, color: colors.inkSoft, padding: "0 4px" }}>{emptyLabel}</p>
            ) : (
              items.map((item) => renderItem(item))
            )}
          </div>
        );
      })}
    </div>
  );
}

function AdvanceButton({ meta, advancing, onClick }) {
  if (!meta.next) return null;
  return (
    <button
      onClick={onClick}
      disabled={advancing}
      style={{
        width: "100%",
        background: colors.ink,
        color: colors.bg,
        border: "none",
        borderRadius: 8,
        height: 40,
        fontSize: 13,
        fontWeight: 600,
        cursor: advancing ? "default" : "pointer",
        opacity: advancing ? 0.6 : 1,
      }}
    >
      {advancing ? "Updating…" : meta.nextLabel}
    </button>
  );
}

function OrderCard({ order, onAdvance, advancing }) {
  const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.new;
  const typeMeta = ORDER_TYPE_META[order.order_type] ?? ORDER_TYPE_META.dine_in;
  const time = new Date(order.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div style={{ background: colors.card, border: `0.5px solid ${colors.line}`, borderRadius: 14, padding: "16px 18px", marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <p style={{ fontFamily: fonts.display, fontSize: 20, color: colors.ink, margin: 0, fontWeight: 500 }}>
              {order.order_type === "dine_in" ? `Table ${order.table_label ?? "?"}` : order.customer_name}
            </p>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: typeMeta.color,
                background: typeMeta.bg,
                padding: "2px 8px",
                borderRadius: 20,
                whiteSpace: "nowrap",
              }}
            >
              {typeMeta.label}
            </span>
          </div>
          <p style={{ fontSize: 12, color: colors.inkSoft, margin: "2px 0 0" }}>
            Order #{order.id} · {time}
            {order.order_type !== "dine_in" && order.customer_phone && ` · ${order.customer_phone}`}
          </p>
          {order.order_type === "delivery" && order.delivery_address && (
            <p style={{ fontSize: 12, color: colors.inkSoft, margin: "2px 0 0" }}>{order.delivery_address}</p>
          )}
        </div>
        <StatusPill meta={meta} />
      </div>

      <div style={{ marginBottom: order.note || meta.next ? 14 : 0 }}>
        {order.items.map((item, i) => (
          <div key={i} style={{ fontSize: 14, color: colors.ink, margin: "0 0 4px" }}>
            <b>{item.quantity}×</b> {item.name}
            {item.notes && <span style={{ color: colors.terracotta }}> — {item.notes}</span>}
          </div>
        ))}
      </div>

      {order.note && (
        <p
          style={{
            fontSize: 13,
            color: colors.sageText,
            background: colors.sage,
            borderRadius: 8,
            padding: "8px 10px",
            margin: "0 0 14px",
          }}
        >
          Note: {order.note}
        </p>
      )}

      <AdvanceButton meta={meta} advancing={advancing} onClick={() => onAdvance(order.id, meta.next)} />
    </div>
  );
}

function RequestCard({ request, onAdvance, advancing }) {
  const meta = REQUEST_STATUS_META[request.status] ?? REQUEST_STATUS_META.pending;
  const time = new Date(request.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div style={{ background: colors.card, border: `0.5px solid ${colors.line}`, borderRadius: 14, padding: "14px 18px", marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: meta.next ? 12 : 0 }}>
        <div>
          <p style={{ fontFamily: fonts.display, fontSize: 18, color: colors.ink, margin: 0, fontWeight: 500 }}>
            Table {request.table_label} — {REQUEST_TYPE_LABELS[request.type] ?? request.type}
          </p>
          <p style={{ fontSize: 12, color: colors.inkSoft, margin: "2px 0 0" }}>{time}</p>
        </div>
        <StatusPill meta={meta} />
      </div>

      <AdvanceButton meta={meta} advancing={advancing} onClick={() => onAdvance(request.id, meta.next)} />
    </div>
  );
}

function ConversationRow({ conversation, onOpen }) {
  const time = new Date(conversation.updated_at).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <button
      onClick={() => onOpen(conversation.id)}
      style={{
        display: "block",
        width: "100%",
        textAlign: "left",
        background: colors.card,
        border: `0.5px solid ${colors.line}`,
        borderRadius: 14,
        padding: "14px 18px",
        marginBottom: 12,
        cursor: "pointer",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <p style={{ fontFamily: fonts.display, fontSize: 17, color: colors.ink, margin: 0, fontWeight: 500 }}>
          {conversation.table_label ? `Table ${conversation.table_label}` : `Guest ${conversation.session_id.slice(0, 8)}`}
        </p>
        <span style={{ fontSize: 12, color: colors.inkSoft, flexShrink: 0 }}>{time}</span>
      </div>
      <p
        style={{
          fontSize: 13,
          color: colors.inkSoft,
          margin: "6px 0 0",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {conversation.last_message || "(no messages)"}
      </p>
      <p style={{ fontSize: 11, color: colors.inkSoft, margin: "4px 0 0" }}>
        {conversation.message_count} message{conversation.message_count === 1 ? "" : "s"}
      </p>
    </button>
  );
}

function ConversationDetail({ conversationId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getBotConversation(conversationId)
      .then((data) => !cancelled && setDetail(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(27, 46, 44, 0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 20,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 480,
          maxHeight: "85vh",
          background: colors.bg,
          borderRadius: 16,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px 18px",
            borderBottom: `0.5px solid ${colors.line}`,
            flexShrink: 0,
          }}
        >
          <p style={{ fontFamily: fonts.display, fontSize: 17, color: colors.ink, margin: 0, fontWeight: 500 }}>
            {detail?.table_label ? `Table ${detail.table_label}` : "Guest conversation"}
          </p>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer", color: colors.inkSoft, fontSize: 20, lineHeight: 1 }}
          >
            ×
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
          {error && <p style={{ fontSize: 13, color: colors.terracotta }}>{error}</p>}
          {!detail && !error && <p style={{ fontSize: 13, color: colors.inkSoft }}>Loading…</p>}
          {detail?.messages.map((m, i) => (
            <div
              key={i}
              style={{
                alignSelf: m.role === "assistant" ? "flex-start" : "flex-end",
                maxWidth: "85%",
                background: m.role === "assistant" ? colors.card : colors.ink,
                color: m.role === "assistant" ? colors.ink : colors.bg,
                border: m.role === "assistant" ? `0.5px solid ${colors.line}` : "none",
                borderRadius: m.role === "assistant" ? "4px 14px 14px 14px" : "14px 4px 14px 14px",
                padding: "9px 13px",
                fontSize: 13.5,
                lineHeight: 1.4,
              }}
            >
              {m.content}
              {m.proposed_order?.length > 0 && (
                <div style={{ marginTop: 6, fontSize: 12, opacity: 0.85 }}>
                  {m.proposed_order.map((it, ii) => (
                    <div key={ii}>
                      {it.quantity}× {it.name} — ${it.price.toFixed(2)}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 4 }}>
                {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function StaffApp() {
  const [staff, setStaff] = useState(() => getStoredStaff());
  const signedIn = !!staff;
  const [activeTab, setActiveTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [ordersError, setOrdersError] = useState(null);
  const [requestsError, setRequestsError] = useState(null);
  const [conversationsError, setConversationsError] = useState(null);
  const [advancingOrderId, setAdvancingOrderId] = useState(null);
  const [advancingRequestId, setAdvancingRequestId] = useState(null);
  const [orderTypeFilter, setOrderTypeFilter] = useState("all");
  const [openConversationId, setOpenConversationId] = useState(null);

  const handleUnauthorized = () => {
    clearStoredStaff();
    setStaff(null);
  };

  const handleSignOut = () => {
    clearStoredStaff();
    setStaff(null);
  };

  // Only fetch what this role is actually allowed to see — skips a
  // guaranteed-403 request and matches what the backend would return anyway.
  const refresh = () => {
    if (TAB_ROLES.orders.includes(staff.role)) {
      getOrders()
        .then((data) => {
          setOrders(data);
          setOrdersError(null);
        })
        .catch((err) => (err.unauthorized ? handleUnauthorized() : setOrdersError(err.message)));
    }

    getRequests()
      .then((data) => {
        setRequests(data);
        setRequestsError(null);
      })
      .catch((err) => (err.unauthorized ? handleUnauthorized() : setRequestsError(err.message)));

    if (TAB_ROLES.bot.includes(staff.role)) {
      getBotConversations()
        .then((data) => {
          setConversations(data);
          setConversationsError(null);
        })
        .catch((err) => (err.unauthorized ? handleUnauthorized() : setConversationsError(err.message)));
    }
  };

  // Live updates over a websocket — the backend pings on every order/request
  // change, and we just refetch. The 30s interval is a safety net for if the
  // socket silently drops; the socket itself also reconnects on its own with
  // backoff, so real-time recovers well before that 30s poll would.
  useEffect(() => {
    if (!signedIn) return;
    refresh();

    let socket;
    let reconnectTimer;
    let stopped = false;
    let attempt = 0;

    const connect = () => {
      socket = new WebSocket(getWebSocketUrl());

      socket.onopen = () => {
        attempt = 0;
      };

      socket.onmessage = () => refresh();

      socket.onclose = (event) => {
        if (stopped) return;
        // 4401 = main.py's websocket handler rejected the token (expired or
        // invalid) — that won't fix itself by retrying, so bounce to login
        // instead of reconnecting forever against a session that's dead.
        if (event.code === 4401) {
          handleUnauthorized();
          return;
        }
        const delay = Math.min(1000 * 2 ** attempt, 30000);
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();

    const id = setInterval(refresh, 30000);

    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      clearInterval(id);
      socket.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  const handleAdvanceOrder = async (orderId, nextStatus) => {
    setAdvancingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      refresh();
    } catch (err) {
      if (err.unauthorized) handleUnauthorized();
      else setOrdersError(err.message);
    } finally {
      setAdvancingOrderId(null);
    }
  };

  const handleAdvanceRequest = async (requestId, nextStatus) => {
    setAdvancingRequestId(requestId);
    try {
      await updateRequestStatus(requestId, nextStatus);
      refresh();
    } catch (err) {
      if (err.unauthorized) handleUnauthorized();
      else setRequestsError(err.message);
    } finally {
      setAdvancingRequestId(null);
    }
  };

  if (!signedIn) {
    return <StaffLoginScreen onSuccess={setStaff} />;
  }

  const availableTabs = TABS.filter((tab) => TAB_ROLES[tab.key].includes(staff.role));
  // Falls back to the first tab this role can actually see — matters right
  // after sign-in, when activeTab still holds the "orders" default and this
  // role might not have access to it (e.g. shisha).
  const effectiveTab = availableTabs.some((tab) => tab.key === activeTab) ? activeTab : availableTabs[0]?.key;

  const shishaRequests = requests.filter((r) => r.type === "call_shisha");
  const otherRequests = requests.filter((r) => r.type !== "call_shisha");
  // Tab badges count only what still needs attention — the Done column
  // itself still shows done requests, so they don't just vanish.
  const openCount = (list) => list.filter((r) => r.status !== "done").length;

  const groupByStatus = (list) =>
    REQUEST_STATUS_ORDER.map((status) => ({
      status,
      items: list.filter((r) => r.status === status),
    }));

  const groupedRequests = groupByStatus(otherRequests);
  const groupedShisha = groupByStatus(shishaRequests);

  const typeFilteredOrders =
    orderTypeFilter === "all" ? orders : orders.filter((o) => o.order_type === orderTypeFilter);

  // Every status always gets a column, even an empty one — so "New" isn't in
  // one place today and somewhere else tomorrow depending on what's in it.
  const groupedOrders = ORDER_STATUS_ORDER.map((status) => ({
    status,
    items: typeFilteredOrders.filter((o) => o.status === status),
  }));

  const requestsSection = (grouped, emptyLabel) => (
    <>
      {requestsError && (
        <p style={{ fontSize: 13, color: colors.terracotta, marginBottom: 12 }}>{requestsError}</p>
      )}
      <StatusBoard
        columns={grouped}
        metaMap={REQUEST_STATUS_META}
        emptyLabel={emptyLabel}
        renderItem={(request) => (
          <RequestCard
            key={request.id}
            request={request}
            onAdvance={handleAdvanceRequest}
            advancing={advancingRequestId === request.id}
          />
        )}
      />
    </>
  );

  return (
    <div style={{ background: colors.bg, minHeight: "100vh", fontFamily: fonts.body }}>
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "28px 20px 60px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
          <p style={{ fontFamily: fonts.display, fontSize: 26, color: colors.ink, margin: 0, fontWeight: 500 }}>
            Al Jawad — Staff
          </p>
          <button
            onClick={handleSignOut}
            style={{
              background: "none",
              border: "none",
              color: colors.inkSoft,
              fontSize: 13,
              cursor: "pointer",
              padding: "4px 0",
            }}
          >
            Sign out
          </button>
        </div>
        <p style={{ fontSize: 13, color: colors.inkSoft, margin: "0 0 20px" }}>
          Signed in as {staff.name} · Updates automatically every few seconds.
        </p>

        <div style={{ display: "flex", gap: 8, marginBottom: 28, borderBottom: `0.5px solid ${colors.line}` }}>
          {availableTabs.map((tab) => {
            const active = tab.key === effectiveTab;
            let count = 0;
            if (tab.key === "orders") count = orders.filter((o) => o.status !== "paid").length;
            if (tab.key === "requests") count = openCount(otherRequests);
            if (tab.key === "shisha") count = openCount(shishaRequests);

            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                style={{
                  background: "none",
                  border: "none",
                  borderBottom: active ? `2px solid ${colors.ink}` : "2px solid transparent",
                  padding: "0 4px 10px",
                  marginBottom: -1,
                  fontSize: 14,
                  fontWeight: 600,
                  color: active ? colors.ink : colors.inkSoft,
                  cursor: "pointer",
                }}
              >
                {tab.label}
                {count > 0 && <span style={{ color: colors.terracotta }}> · {count}</span>}
              </button>
            );
          })}
        </div>

        {effectiveTab === "orders" && (
          <section>
            <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
              {ORDER_TYPE_FILTERS.map(({ key, label }) => {
                const active = orderTypeFilter === key;
                const count = key === "all" ? orders.length : orders.filter((o) => o.order_type === key).length;
                return (
                  <button
                    key={key}
                    onClick={() => setOrderTypeFilter(key)}
                    style={{
                      background: active ? colors.ink : colors.card,
                      color: active ? colors.bg : colors.ink,
                      border: `0.5px solid ${active ? colors.ink : colors.line}`,
                      borderRadius: 20,
                      padding: "6px 14px",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {label} {count > 0 && `(${count})`}
                  </button>
                );
              })}
            </div>

            {ordersError && (
              <p style={{ fontSize: 13, color: colors.terracotta, marginBottom: 12 }}>{ordersError}</p>
            )}
            <StatusBoard
              columns={groupedOrders}
              metaMap={ORDER_STATUS_META}
              emptyLabel="No orders here."
              renderItem={(order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onAdvance={handleAdvanceOrder}
                  advancing={advancingOrderId === order.id}
                />
              )}
            />
          </section>
        )}

        {effectiveTab === "requests" && (
          <section>{requestsSection(groupedRequests, "No open requests.")}</section>
        )}

        {effectiveTab === "shisha" && (
          <section>{requestsSection(groupedShisha, "No open shisha requests.")}</section>
        )}

        {effectiveTab === "bot" && (
          <section>
            {conversationsError && (
              <p style={{ fontSize: 13, color: colors.terracotta, marginBottom: 12 }}>{conversationsError}</p>
            )}
            {conversations.length === 0 ? (
              <p style={{ fontSize: 13, color: colors.inkSoft }}>No AI Waiter conversations yet.</p>
            ) : (
              conversations.map((c) => (
                <ConversationRow key={c.id} conversation={c} onOpen={setOpenConversationId} />
              ))
            )}
          </section>
        )}
      </div>

      {openConversationId && (
        <ConversationDetail conversationId={openConversationId} onClose={() => setOpenConversationId(null)} />
      )}
    </div>
  );
}
