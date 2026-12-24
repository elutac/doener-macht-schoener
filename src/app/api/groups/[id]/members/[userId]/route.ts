import { NextRequest } from "next/server";
import { withGroupUser } from "@/lib/groupApi";
import { removeMember } from "@/lib/groups";

/** Leave the group (own id) or remove a member (manager only). */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; userId: string }> }) {
  const { id, userId } = await params;
  return withGroupUser((user) => removeMember(id, user.id, userId));
}
