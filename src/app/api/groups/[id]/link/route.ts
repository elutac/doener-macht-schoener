import { NextRequest } from "next/server";
import { withGroupUser } from "@/lib/groupApi";
import { renewInviteLink } from "@/lib/groups";

/** Replace the invite link; the old one stops working. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withGroupUser((user) => renewInviteLink(id, user.id));
}
