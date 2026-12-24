import { NextRequest, NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { validateNewAccount } from "@/lib/accountInput";
import { InviteError, redeemInvite } from "@/lib/invites";

/** Public: turn a one-time invite link into an account, then log in. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) ?? {};
  const parsed = validateNewAccount(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const user = await redeemInvite(String(body.token ?? ""), parsed.value);
    await createSession(user);
    return NextResponse.json({ user: { name: user.name } }, { status: 201 });
  } catch (e) {
    if (e instanceof InviteError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
