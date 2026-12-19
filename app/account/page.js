import Account from "../../components/Account";
import { getSession, isAdminSession } from "../../lib/auth";
import { listOrdersForCustomer } from "../../lib/orders";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Your account | VNESS",
  description: "Sign in to follow your VNESS order updates.",
};

export default async function AccountPage({ searchParams }) {
  const params = await searchParams;
  const nextPath = params?.next === "/admin" ? "/admin" : "/account";
  const session = await getSession();
  const verifiedUser = session?.user?.emailVerified ? session.user : null;
  let orders = [];
  let ordersError = "";
  if (verifiedUser) {
    try {
      orders = await listOrdersForCustomer({ userId: verifiedUser.id, email: verifiedUser.email });
    } catch {
      ordersError = "Order history is temporarily unavailable. Please try again later.";
    }
  }

  return (
    <Account
      user={verifiedUser ? { name: verifiedUser.name, email: verifiedUser.email, emailVerified: true } : null}
      isAdmin={isAdminSession(session)}
      orders={orders}
      ordersError={ordersError}
      nextPath={nextPath}
    />
  );
}
