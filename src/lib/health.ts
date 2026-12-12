import { prisma } from "@/lib/db";

export type HealthStatus = {
  status: "ok" | "error";
  checks: { database: "ok" | "error" };
  uptimeSeconds: number;
  timestamp: string;
};

const DB_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Liveness + readiness in one: the process answers and SQLite responds to a
 * trivial query. Returns only coarse status values, never error details,
 * paths, versions or data, because the endpoint is public.
 */
export async function checkHealth(timeoutMs = DB_TIMEOUT_MS): Promise<HealthStatus> {
  let database: "ok" | "error" = "ok";
  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`, timeoutMs);
  } catch (err) {
    database = "error";
    // Log server-side only; the response stays generic.
    console.error("[health] database check failed:", err instanceof Error ? err.message : err);
  }
  return {
    status: database === "ok" ? "ok" : "error",
    checks: { database },
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
