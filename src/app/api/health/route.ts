import { NextResponse } from "next/server";
import { checkHealth } from "@/lib/health";

// Never cache or prerender: every call must hit the running app and the DB.
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const health = await checkHealth();
  return NextResponse.json(health, {
    status: health.status === "ok" ? 200 : 503,
    headers: NO_CACHE,
  });
}

export async function HEAD() {
  const health = await checkHealth();
  return new NextResponse(null, {
    status: health.status === "ok" ? 200 : 503,
    headers: NO_CACHE,
  });
}
