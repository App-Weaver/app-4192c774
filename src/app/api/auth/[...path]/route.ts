import { NextResponse } from "next/server";
import { getNeonAuth, isNeonAuthConfigured } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function handleAuth(
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH",
  request: Request,
  context: RouteContext
) {
  if (!isNeonAuthConfigured()) {
    return NextResponse.json(
      {
        error: "auth_not_configured",
        message: "Neon Auth environment variables are not configured.",
      },
      { status: 503 }
    );
  }

  const handlers = getNeonAuth().handler();
  return handlers[method](request, context);
}

export function GET(request: Request, context: RouteContext) {
  return handleAuth("GET", request, context);
}

export function POST(request: Request, context: RouteContext) {
  return handleAuth("POST", request, context);
}

export function PUT(request: Request, context: RouteContext) {
  return handleAuth("PUT", request, context);
}

export function DELETE(request: Request, context: RouteContext) {
  return handleAuth("DELETE", request, context);
}

export function PATCH(request: Request, context: RouteContext) {
  return handleAuth("PATCH", request, context);
}
