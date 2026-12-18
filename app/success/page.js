import { verifyOrderPayment } from "../../lib/orders";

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

  return (
    <main className="success">
      {paymentState === "paid" ? (
        <><h1>Payment confirmed</h1><p>Your VNESS order is saved. We will contact you to confirm delivery.</p></>
      ) : (
        <><h1>Order received</h1><p>Your payment is still being confirmed by Paystack. We have saved the checkout details and will update the order status after verification.</p></>
      )}
      {orderId && <p className="order-reference">Order reference: {orderId.slice(0, 8)}</p>}
      <a className="btn" href="/">Back to the store</a>
    </main>
  );
}
