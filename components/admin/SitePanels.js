"use client";

export function NoticePanel({ site, onSiteChange }) {
  return (
    <section>
      <h2>Notice board</h2>
      <p className="hint">One message per line. They slide across the top of the store.</p>
      <textarea rows="5" value={(site.notices || []).join("\n")} onChange={(event) => onSiteChange({ notices: event.target.value.split("\n") })} />
    </section>
  );
}

export function DeliveryPanel({ site, onSiteChange }) {
  return (
    <section>
      <h2>Delivery and pay on delivery</h2>
      <div className="two">
        <label>Delivery fee (₦)<input type="number" min="0" value={site.deliveryFee} onChange={(event) => onSiteChange({ deliveryFee: Number(event.target.value) })} /></label>
        <label className="chk"><input type="checkbox" checked={site.freeDeliveryEnabled !== false} onChange={(event) => onSiteChange({ freeDeliveryEnabled: event.target.checked })} /> Enable free delivery threshold</label>
        <label>Free delivery from (₦)<input type="number" min="0" value={site.freeDeliveryFrom} onChange={(event) => onSiteChange({ freeDeliveryFrom: Number(event.target.value) })} /></label>
        <label>Default commitment fee (₦)<input type="number" min="0" value={site.commitmentFee} onChange={(event) => onSiteChange({ commitmentFee: Number(event.target.value) })} /></label>
      </div>
      <p className="hint">Set a product-specific commitment fee in its product row to override the default. The largest applicable fee in the cart is collected once per order. Paystack bank transfer needs a payment of at least ₦100.</p>

      <h2>WhatsApp contact</h2>
      <div className="two">
        <label>WhatsApp contact number<input value={site.whatsapp || ""} placeholder="e.g. 2348012345678" onChange={(event) => onSiteChange({ whatsapp: event.target.value })} /></label>
      </div>
      <p className="hint">Use the full number with country code, digits only (no plus sign or spaces). Customers see it as a floating WhatsApp button on the store, a link in the footer, a help link in the cart, and a button on the order confirmation page. Leave it empty to hide the button.</p>
    </section>
  );
}

export function CategoriesPanel({ site, onSiteChange }) {
  return (
    <section>
      <h2>Product categories</h2>
      <label>One category per line<textarea rows="6" value={(site.categories || []).join("\n")} onChange={(event) => onSiteChange({ categories: event.target.value.split("\n") })} /></label>
      <p className="hint">Categories appear as filter buttons on the store and in each product&apos;s category menu. Press Save changes after editing.</p>
    </section>
  );
}

export function DiscountCodesPanel({ codes, onCodeChange, onAddCode, onRemoveCode }) {
  return (
    <section>
      <h2>Discount codes</h2>
      {codes.length === 0 && <p className="hint">No discount codes yet.</p>}
      {codes.map((code, index) => (
        <div className="crow" key={index}>
          <input aria-label="Discount code" placeholder="CODE" value={code.code} onChange={(event) => onCodeChange(index, { code: event.target.value.toUpperCase() })} />
          <select aria-label="Discount type" value={code.type} onChange={(event) => onCodeChange(index, { type: event.target.value })}><option value="percent">% off</option><option value="fixed">₦ off</option></select>
          <input aria-label="Discount value" type="number" min="0" value={code.value} onChange={(event) => onCodeChange(index, { value: Number(event.target.value) })} />
          <input aria-label="Discount expiry" type="date" value={code.expires || ""} onChange={(event) => onCodeChange(index, { expires: event.target.value })} />
          <button className="del" onClick={() => onRemoveCode(index)}>Remove</button>
        </div>
      ))}
      <button className="ghost" onClick={onAddCode}>+ Add code</button>
      <p className="hint">The date is the last day the code works. Leave it empty for no expiry.</p>
    </section>
  );
}
