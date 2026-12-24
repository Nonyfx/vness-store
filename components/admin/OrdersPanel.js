"use client";
import { useMemo, useState } from "react";
import { naira } from "../../lib/format";

export default function OrdersPanel({ orders, error, onFulfillment }) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => [
      order.id,
      order.customer?.name,
      order.customer?.email,
      order.customer?.phone,
      order.customer?.address,
      order.status,
      order.fulfillmentStatus,
      order.mode,
      ...(order.items || []).map((item) => item.name),
    ].filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [orders, query]);

  const update = (order, status, estimatedDelivery = order.estimatedDelivery || "") => onFulfillment(order, status, estimatedDelivery);

  return (
    <section>
      <h2>Orders <span className="hint">({orders.length})</span></h2>
      {orders.length > 0 && (
        <div className="admin-filters single">
          <label>Search orders<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Customer name, phone, email, order ID or product" /></label>
        </div>
      )}
      {error ? <p className="msg" role="status">{error}</p> : orders.length === 0 ? <p className="hint">No saved orders yet. New orders appear here after checkout.</p> : visible.length === 0 ? <p className="hint">No orders match that search.</p> : (
        <div className="orders">
          {visible.map((order) => (
            <article className="order" key={order.id}>
              <div className="order-head"><strong>{order.customer?.name || "Customer"} · {naira(order.total)}</strong><span>{order.status} · {order.fulfillmentStatus}</span></div>
              <p>{order.items?.map((item) => `${item.qty} × ${item.name}`).join(", ")}</p>
              <p>{order.customer?.phone} · {order.customer?.email}</p>
              <p>{order.customer?.address}</p>
              <p className="hint">{order.mode === "pod" ? `Pay on delivery · paid ${naira(order.amountPaid)} · balance ${naira(order.balanceDue)}` : `Online · ${naira(order.amountPaid)} paid`}{order.transfer ? " · Bank transfer" : ""} · {new Date(order.createdAt).toLocaleString()}</p>
              <label className="order-status">Fulfillment<select value={order.fulfillmentStatus || "pending"} onChange={(event) => update(order, event.target.value)}><option value="pending">Awaiting payment</option><option value="confirmed">Confirmed</option><option value="processing">Processing</option><option value="shipped">Shipped / with logistics</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select></label><label className="order-status">Estimated arrival<input type="date" value={order.estimatedDelivery || ""} onChange={(event) => update(order, order.fulfillmentStatus || "pending", event.target.value)} /></label>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
