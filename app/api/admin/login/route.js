import { NextResponse } from "next/server";
import { passwordOk, makeToken } from "../../../../lib/auth";
export const dynamic = "force-dynamic";

export async function POST(req) {
  const { password } = await req.json();
  if (!passwordOk(password)) return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set("vness_admin", makeToken(), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  return res;
}
