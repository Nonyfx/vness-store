import { createNeonAuth } from "@neon/auth/next/server";

const baseUrl = process.env.NEON_AUTH_BASE_URL;
const cookieSecret = process.env.BETTER_AUTH_SECRET;

const authReady = Boolean(baseUrl && cookieSecret && cookieSecret.length >= 32);

export const auth = authReady
  ? createNeonAuth({
      baseUrl,
      cookies: {
        secret: cookieSecret,
        sameSite: process.env.NODE_ENV === "development" ? "none" : "lax",
      },
    })
  : null;
