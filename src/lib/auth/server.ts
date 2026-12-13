import { createNeonAuth, type NeonAuth } from "@neondatabase/auth/next/server";

let cachedAuth: NeonAuth | null = null;

export function isNeonAuthConfigured(): boolean {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  return Boolean(baseUrl && secret && secret.length >= 32);
}

export function getNeonAuth(): NeonAuth {
  if (cachedAuth) {
    return cachedAuth;
  }

  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;

  if (!baseUrl || !secret || secret.length < 32) {
    throw new Error(
      "Neon Auth is not configured. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (32+ chars)."
    );
  }

  cachedAuth = createNeonAuth({
    baseUrl,
    cookies: {
      secret,
      sessionDataTtl: 300,
    },
  });

  return cachedAuth;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
}

export async function getServerSession(): Promise<{
  user: AuthenticatedUser;
} | null> {
  if (!isNeonAuthConfigured()) {
    return null;
  }

  try {
    const auth = getNeonAuth();
    const result = await auth.getSession();
    const user = result?.data?.user;
    if (!user?.id || !user?.email) {
      return null;
    }
    return {
      user: {
        id: String(user.id),
        email: String(user.email),
        name: user.name ?? null,
        image: user.image ?? null,
      },
    };
  } catch {
    return null;
  }
}
