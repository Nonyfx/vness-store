import ClearCart from "../../components/ClearCart";
import BrandLogo from "../../components/BrandLogo";
import BackButton from "../../components/BackButton";
import { verifyOrderPayment } from "../../lib/orders";
import { getData } from "../../lib/store";
import { whatsappLink } from "../../lib/whatsapp";

export const dynamic = "force-dynamic";

export default async function Success({ searchParams }) {
  const params = await searchParams;
  const orderId = typeof params?.order === "string" ? params.order : "";
  const reference = typeof params?.reference === "string" ? params.reference : typeof params?.trxref === "string" ? params.trxref : "";
  let paymentState = "pending";
  if (orderId && reference) {
    try { paymentState = await verifyOrderPayment(orderId, reference); }
    catch (error) { console.error("[v0] Payment verification unavailable", error); }
  }
  const { site } = await getData();
  const waLink = whatsappLink(site, `Hello VNESS, I have a question about my order${orderId ? ` ${orderId.slice(0, 8)}` : ""}.`);

  return (
    <main className="success">
      <BackButton fallback="/" label="Back to store" />
      <BrandLogo variant="full" className="success-logo" alt="VNESS crest" />
      {orderId && <ClearCart />}
      {paymentState === "paid" ? (
        <><h1>Payment confirmed</h1><p>Your VNESS order is saved. We will contact you to confirm delivery.</p></>
      ) : (
        <><h1>Order received</h1><p>Your payment is still being confirmed by Paystack. We have saved the checkout details and will update the order status after verification.</p></>
      )}
      {orderId && <p className="order-reference">Order reference: {orderId}</p>}{orderId && <p><a className="account-text-button" href={`/track?order=${encodeURIComponent(orderId)}`}>Track this order</a></p>}
      <div className="success-actions">
        <a className="btn" href="/">Back to the store</a>
        {waLink && <a className="btn btn-outline" href={waLink} target="_blank" rel="noreferrer">Chat on WhatsApp</a>}
      </div>
    </main>
  );
}
