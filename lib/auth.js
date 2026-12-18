import crypto from "crypto";
import { cookies } from "next/headers";

const secret = () => process.env.ADMIN_PASSWORD || "";
const sign = () => crypto.createHmac("sha256", secret()).update("vness-admin").digest("hex");
const same = (x, y) => {
  const a = Buffer.from(String(x)), b = Buffer.from(String(y));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export const passwordOk = (p) => !!secret() && same(p, secret());
export const makeToken = () => sign();
export function isAdmin() {
  if (!secret()) return false;
  const c = cookies().get("vness_admin");
  return !!c && same(c.value, sign());
}
