import { NextResponse } from "next/server";

// Used by Docker/hosting platforms to confirm the app is up.
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    status: "ok",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
