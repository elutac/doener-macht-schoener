import { NextRequest } from "next/server";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { setupTempDatabase } from "@/test/sqlite";

const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { checkHealth } = await import("@/lib/health");
const { GET, HEAD } = await import("@/app/api/health/route");
const { middleware } = await import("@/middleware");

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

describe("GET /api/health", () => {
  it("returns 200 and ok when the database responds", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = await res.json();
    expect(body).toMatchObject({ status: "ok", checks: { database: "ok" } });
    expect(typeof body.uptimeSeconds).toBe("number");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });

  it("returns 503 without leaking error details when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(prisma, "$queryRaw").mockRejectedValue(
      new Error("SQLITE_CANTOPEN: unable to open file:/data/secret-path.db"),
    );
    const res = await GET();
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ status: "error", checks: { database: "error" } });
    expect(text).not.toContain("SQLITE");
    expect(text).not.toContain("/data");
  });

  it("only exposes the expected keys", async () => {
    const body = await (await GET()).json();
    expect(Object.keys(body).sort()).toEqual(["checks", "status", "timestamp", "uptimeSeconds"]);
  });

  it("HEAD mirrors the status code with an empty body", async () => {
    expect((await HEAD()).status).toBe(200);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(prisma, "$queryRaw").mockRejectedValue(new Error("down"));
    const res = await HEAD();
    expect(res.status).toBe(503);
    expect(await res.text()).toBe("");
  });
});

describe("checkHealth", () => {
  it("reports an error when the database hangs past the timeout", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(prisma, "$queryRaw").mockReturnValue(
      new Promise(() => {}) as unknown as ReturnType<typeof prisma.$queryRaw>,
    );
    const health = await checkHealth(20);
    expect(health.status).toBe("error");
    expect(health.checks.database).toBe("error");
  });
});

describe("middleware", () => {
  it("lets /api/health through without a session", async () => {
    const res = await middleware(new NextRequest("http://localhost/api/health"));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("still blocks other private API routes without a session", async () => {
    const res = await middleware(new NextRequest("http://localhost/api/healthz", { method: "POST" }));
    expect(res.status).toBe(401);
  });
});
