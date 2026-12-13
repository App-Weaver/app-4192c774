import { NextResponse, type NextRequest } from "next/server";
import { getNeonAuth, isNeonAuthConfigured } from "@/lib/auth/server";

const PUBLIC_PATHS = new Set([
  "/",
  "/auth/sign-in",
  "/auth/sign-up",
  "/api/version",
]);

function isProtectedPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return false;
  if (pathname.startsWith("/auth/")) return false;
  if (pathname.startsWith("/api/")) return false;
  return true;
}

export async function proxy(request: NextRequest) {
  if (!isNeonAuthConfigured()) {
    return NextResponse.next();
  }

  const hasVerifier = request.nextUrl.searchParams.has(
    "neon_auth_session_verifier"
  );
  const pathname = request.nextUrl.pathname;

  if (hasVerifier || isProtectedPath(pathname)) {
    const auth = getNeonAuth();
    return auth.middleware({ loginUrl: "/auth/sign-in" })(request);
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon\\.ico|icon\\.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
