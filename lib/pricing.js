export function price(items, code, data) {
  const { products, site } = data;
  const lines = (items || [])
    .map((i) => {
      const p = products.find((x) => x.id === i.id);
      return p && !p.soldOut ? { ...p, qty: Math.max(1, Math.min(20, i.qty | 0)) } : null;
    })
    .filter(Boolean);
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const c = (site.codes || {})[(code || "").trim().toUpperCase()];
  const valid = !!c && (!c.expires || new Date(c.expires + "T23:59:59") >= new Date());
  const discount = valid
    ? Math.round(c.type === "percent" ? (subtotal * c.value) / 100 : Math.min(c.value, subtotal))
    : 0;
  const after = subtotal - discount;
  const freeDeliveryEnabled = site.freeDeliveryEnabled !== false;
  const delivery = after === 0 || (freeDeliveryEnabled && after >= site.freeDeliveryFrom) ? 0 : site.deliveryFee;
  return { lines, subtotal, discount, delivery, total: after + delivery, codeOk: valid };
}
