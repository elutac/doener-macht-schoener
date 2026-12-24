import { NextRequest, NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { validateNewAccount } from "@/lib/accountInput";
import { readBody } from "@/lib/groupApi";
import { registerViaGroup } from "@/lib/groups";
import { InviteError } from "@/lib/invites";

/** Public: create an account through a group's invite link, join the group and log in. */
export async function POST(req: NextRequest) {
  const body = await readBody(req);
  const parsed = validateNewAccount(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const user = await registerViaGroup(body.token, parsed.value);
    await createSession(user);
    return NextResponse.json({ user: { name: user.name } }, { status: 201 });
  } catch (e) {
    if (e instanceof InviteError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
