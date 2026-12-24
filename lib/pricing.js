export function price(items, code, data) {
  const { products, site } = data;
  const lines = (items || []).map((item) => {
    const product = products.find((candidate) => candidate.id === item.id);
    if (!product || product.soldOut) return null;
    const qty = Math.max(1, Math.min(20, item.qty | 0));
    const selections = {};
    let unitPrice = Number(product.price) || 0;
    const selected = item.options && typeof item.options === "object" ? item.options : {};
    for (const group of product.variants || []) {
      const option = (group.options || []).find((entry) => entry.label === selected[group.name]);
      if (option) { selections[group.name] = option.label; unitPrice += Number(option.price) || 0; }
      else if ((group.options || []).length) selections[group.name] = group.options[0].label;
    }
    const selectedBundleIds = Array.isArray(item.bundleItems) ? item.bundleItems : (product.bundleItems || []).map((entry) => entry.id);
    const bundleItems = (product.bundleItems || []).filter((entry) => selectedBundleIds.includes(entry.id)).map((entry) => ({ id: entry.id, name: entry.name, price: Number(entry.price) || 0 }));
    const removedBundleValue = (product.bundleItems || []).filter((entry) => !selectedBundleIds.includes(entry.id)).reduce((sum, entry) => sum + (Number(entry.price) || 0), 0);
    unitPrice = Math.max(0, unitPrice - removedBundleValue);
    const selectedAddonIds = Array.isArray(item.addons) ? item.addons : (product.addons || []).map((entry) => entry.id);
    const addons = (product.addons || []).filter((entry) => selectedAddonIds.includes(entry.id)).map((entry) => ({ id: entry.id, name: entry.name, price: Number(entry.price) || 0 }));
    const removedAddonValue = (product.addons || []).filter((entry) => !selectedAddonIds.includes(entry.id)).reduce((sum, entry) => sum + (Number(entry.price) || 0), 0);
    unitPrice = Math.max(0, unitPrice - removedAddonValue);
    return { ...product, qty, options: selections, bundleItems, addons, unitPrice, lineTotal: unitPrice * qty };
  }).filter(Boolean);
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const config = (site.codes || {})[(code || "").trim().toUpperCase()];
  const valid = !!config && (!config.expires || new Date(config.expires + "T23:59:59") >= new Date());
  const discount = valid ? Math.round(config.type === "percent" ? subtotal * config.value / 100 : Math.min(config.value, subtotal)) : 0;
  const after = subtotal - discount;
  const productFreeShipping = lines.length > 0 && lines.every((line) => line.freeShipping === true);
  const delivery = after === 0 || productFreeShipping || (site.freeDeliveryEnabled !== false && after >= site.freeDeliveryFrom) ? 0 : site.deliveryFee;
  return { lines, subtotal, discount, delivery, total: after + delivery, codeOk: valid };
}
