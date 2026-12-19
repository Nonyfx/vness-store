import { NextResponse } from "next/server";
import { auth } from "../../../../lib/neon-auth";

const unavailable = () => NextResponse.json({ error: "Authentication is temporarily unavailable." }, { status: 503 });
const handlers = auth?.handler();

export const GET = handlers?.GET || unavailable;
export const POST = handlers?.POST || unavailable;
export const PUT = handlers?.PUT || unavailable;
export const PATCH = handlers?.PATCH || unavailable;
export const DELETE = handlers?.DELETE || unavailable;
