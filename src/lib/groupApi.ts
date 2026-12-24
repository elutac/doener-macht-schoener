import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { GroupError } from "@/lib/groups";
import { InviteError } from "@/lib/invites";

/** Shared wrapper of the group endpoints: needs a login, maps known errors to JSON responses. */
export async function withGroupUser(run: (user: SessionUser) => Promise<unknown>, status = 200) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });
  try {
    return NextResponse.json((await run(user)) ?? { ok: true }, { status });
  } catch (e) {
    if (e instanceof GroupError || e instanceof InviteError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  return (await req.json().catch(() => null)) ?? {};
}
