import { auth } from "./neon-auth";

export async function getSession() {
  try {
    const { data, error } = await auth.getSession();
    if (error || !data?.user || !data.session) return null;
    return data;
  } catch {
    return null;
  }
}

export function isAdminSession(session) {
  const configuredEmail = process.env.VNESS_ADMIN_EMAIL?.trim().toLowerCase();
  const accountEmail = session?.user?.email?.trim().toLowerCase();
  return Boolean(
    configuredEmail &&
    accountEmail &&
    session.user.emailVerified === true &&
    accountEmail === configuredEmail
  );
}

export async function isAdmin() {
  return isAdminSession(await getSession());
}
