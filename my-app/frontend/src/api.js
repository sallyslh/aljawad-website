// Talks to the FastAPI backend (my-app/backend). Empty string means "same
// origin, relative path" — vite.config.js's dev-server proxy forwards
// /orders, /requests, /health, and /ws through to localhost:8000 for us, so
// the browser never needs to know the backend's address at all. That's what
// makes this work identically whether opened via localhost, a phone on the
// same WiFi, or through a single ngrok tunnel — one origin, always. Set
// VITE_API_URL to override this only for a real separate-domain deployment.
export const API_URL = import.meta.env.VITE_API_URL || "";

// crypto.randomUUID() only exists in a "secure context" (HTTPS, or
// localhost) — a plain http:// deployment (like S3 static hosting with no
// CloudFront/HTTPS in front of it) doesn't get it, and calling it throws
// instead of returning undefined, which crashes the whole app before it can
// even render. These IDs are never security-sensitive (just need to be
// unique, not unguessable), so a plain fallback is safe here.
export function generateUUID() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const TABLE_STORAGE_KEY = "aj-table-label";

// Reads ?table=12 from the URL (what a QR code links to). Falls back to
// whatever was last seen, via localStorage, so a refresh without the query
// param doesn't forget which table this session belongs to.
export function readTableLabelFromUrl() {
  const fromUrl = new URLSearchParams(window.location.search).get("table");
  if (fromUrl) {
    localStorage.setItem(TABLE_STORAGE_KEY, fromUrl);
    return fromUrl;
  }
  return localStorage.getItem(TABLE_STORAGE_KEY);
}

// Used when someone types their table number in by hand (no QR code yet).
export function saveTableLabel(label) {
  localStorage.setItem(TABLE_STORAGE_KEY, label);
}

export async function sendRequest(tableLabel, type) {
  const res = await fetch(`${API_URL}/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table_label: tableLabel, type }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed (${res.status})`);
  }

  return res.json();
}

// --- Staff dashboard: everything below needs a signed-in staff session ---

const STAFF_TOKEN_STORAGE = "aj-staff-token";
const STAFF_INFO_STORAGE = "aj-staff-info";

// The staff object last returned by login() — { id, name, role } — read back
// on page load so a reload doesn't drop a still-valid session.
export function getStoredStaff() {
  try {
    const raw = localStorage.getItem(STAFF_INFO_STORAGE);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearStoredStaff() {
  localStorage.removeItem(STAFF_TOKEN_STORAGE);
  localStorage.removeItem(STAFF_INFO_STORAGE);
}

function getAuthToken() {
  return localStorage.getItem(STAFF_TOKEN_STORAGE);
}

// The names shown on the "tap your name to sign in" screen — no PIN needed
// to see this list.
export async function getStaffList() {
  const res = await fetch(`${API_URL}/auth/staff`);
  if (!res.ok) throw new Error(`Couldn't load staff list (${res.status})`);
  return res.json();
}

// Verifies a PIN against the server (the only place PINs are checked) and,
// on success, stores the session for every staff call below.
export async function login(staffId, pin) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ staff_id: staffId, pin }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Sign-in failed (${res.status})`);
  }
  const data = await res.json();
  localStorage.setItem(STAFF_TOKEN_STORAGE, data.access_token);
  localStorage.setItem(STAFF_INFO_STORAGE, JSON.stringify(data.staff));
  return data.staff;
}

function staffHeaders() {
  return { Authorization: `Bearer ${getAuthToken() || ""}` };
}

// A browser WebSocket can't send custom headers, so the session token
// travels as a query param instead — main.py checks it the same way. Built
// from the current page's own address (same-origin, proxied by Vite — see
// API_URL above) rather than API_URL, since that's now empty by default.
export function getWebSocketUrl() {
  const token = encodeURIComponent(getAuthToken() || "");
  if (API_URL) {
    // Separate-domain deployment (frontend on S3, backend elsewhere) —
    // derive ws(s):// from the backend's own URL, not the page's, since
    // there's no dev-server proxy making them look like the same origin.
    const wsUrl = new URL(API_URL);
    wsUrl.protocol = wsUrl.protocol === "https:" ? "wss:" : "ws:";
    wsUrl.pathname = "/ws";
    wsUrl.search = `token=${token}`;
    return wsUrl.toString();
  }
  const wsProtocol = window.location.protocol === "https:" ? "wss" : "ws";
  return `${wsProtocol}://${window.location.host}/ws?token=${token}`;
}

// Thrown when the stored session gets rejected (expired, or never set) —
// callers can check err.unauthorized to send the user back to the login
// screen instead of just showing a generic error.
function unauthorizedError() {
  const err = new Error("Session expired — please sign in again.");
  err.unauthorized = true;
  return err;
}

// checkout = { orderType, tableLabel, customerName, customerPhone, deliveryAddress }
// idempotencyKey: same value across retries of the same cart, so a retry
// after a dropped response hands back the original order instead of placing
// a duplicate — see App.jsx, which generates it.
export async function placeOrder(checkout, cart, note, idempotencyKey) {
  const items = cart.map((line) => ({
    menu_item_slug: line.dishId,
    quantity: line.qty,
    notes: line.notes || (line.removed.length ? `No ${line.removed.join(", ")}` : null),
  }));

  const res = await fetch(`${API_URL}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      order_type: checkout.orderType,
      table_label: checkout.tableLabel || null,
      customer_name: checkout.customerName || null,
      customer_phone: checkout.customerPhone || null,
      delivery_address: checkout.deliveryAddress || null,
      items,
      note: note?.trim() || null,
      idempotency_key: idempotencyKey || null,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Order failed (${res.status})`);
  }

  return res.json();
}

// --- AI waiter chat: sends the whole conversation so far (the backend has
// no session/memory of its own) and gets back either a text reply, a
// proposed order to review, or both.

export async function sendBotMessage(messages, currentOrder, tableLabel) {
  const res = await fetch(`${API_URL}/bot/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages,
      current_order: currentOrder?.length
        ? currentOrder.map((it) => ({
            menu_item_slug: it.menu_item_slug,
            quantity: it.quantity,
            notes: it.notes || null,
          }))
        : null,
      // Same anonymous per-browser id "my orders" already uses — lets staff
      // see this chat as one continuous conversation, and match it to the
      // guest's actual order if one gets placed from it.
      session_id: getSessionId(),
      table_label: tableLabel || null,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Chat failed (${res.status})`);
  }

  return res.json();
}

// --- Customer-side order tracking: which orders this browser has placed ---
// The backend has no concept of "my orders" (no customer accounts), and an
// order no longer always has a table (pickup/delivery don't), so the list of
// placed order ids is scoped to this browser via a random id generated once
// and kept in localStorage — not to a table label.

const SESSION_ID_KEY = "aj-session-id";

function getSessionId() {
  let id = localStorage.getItem(SESSION_ID_KEY);
  if (!id) {
    id = generateUUID();
    localStorage.setItem(SESSION_ID_KEY, id);
  }
  return id;
}

function placedOrdersKey() {
  return `aj-placed-orders-${getSessionId()}`;
}

export function getPlacedOrderIds() {
  try {
    const raw = localStorage.getItem(placedOrdersKey());
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addPlacedOrderId(orderId) {
  const ids = getPlacedOrderIds();
  if (!ids.includes(orderId)) {
    localStorage.setItem(placedOrdersKey(), JSON.stringify([...ids, orderId]));
  }
}

// Used by the customer's "My orders" page — no staff key needed, anyone can
// look up an order by id (see routes/orders.py's open GET /orders/{id}).
export async function getOrder(orderId) {
  const res = await fetch(`${API_URL}/orders/${orderId}`);
  if (!res.ok) throw new Error(`Couldn't load order ${orderId} (${res.status})`);
  return res.json();
}

// Used by the staff dashboard to list every order (newest first).
export async function getOrders() {
  const res = await fetch(`${API_URL}/orders`, { headers: staffHeaders() });
  if (res.status === 401) throw unauthorizedError();
  if (!res.ok) throw new Error(`Couldn't load orders (${res.status})`);
  return res.json();
}

// Used by the staff dashboard's "mark in progress / done / paid" buttons.
export async function updateOrderStatus(orderId, status) {
  const res = await fetch(`${API_URL}/orders/${orderId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...staffHeaders() },
    body: JSON.stringify({ status }),
  });
  if (res.status === 401) throw unauthorizedError();
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Couldn't update order (${res.status})`);
  }
  return res.json();
}

// Used by the staff dashboard to list every "call waiter / more water / ..."
// request (newest first).
export async function getRequests() {
  const res = await fetch(`${API_URL}/requests`, { headers: staffHeaders() });
  if (res.status === 401) throw unauthorizedError();
  if (!res.ok) throw new Error(`Couldn't load requests (${res.status})`);
  return res.json();
}

// Used by the staff dashboard's "mark acknowledged / done" buttons on a request.
export async function updateRequestStatus(requestId, status) {
  const res = await fetch(`${API_URL}/requests/${requestId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...staffHeaders() },
    body: JSON.stringify({ status }),
  });
  if (res.status === 401) throw unauthorizedError();
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Couldn't update request (${res.status})`);
  }
  return res.json();
}

// Used by the staff dashboard's Bot Chats tab to list every guest
// conversation with the AI waiter, most recently active first.
export async function getBotConversations() {
  const res = await fetch(`${API_URL}/bot/conversations`, { headers: staffHeaders() });
  if (res.status === 401) throw unauthorizedError();
  if (!res.ok) throw new Error(`Couldn't load conversations (${res.status})`);
  return res.json();
}

// Used by the staff dashboard to open one conversation's full transcript.
export async function getBotConversation(conversationId) {
  const res = await fetch(`${API_URL}/bot/conversations/${conversationId}`, { headers: staffHeaders() });
  if (res.status === 401) throw unauthorizedError();
  if (!res.ok) throw new Error(`Couldn't load conversation (${res.status})`);
  return res.json();
}
