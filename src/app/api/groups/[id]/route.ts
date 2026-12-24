import { NextRequest } from "next/server";
import { readBody, withGroupUser } from "@/lib/groupApi";
import { deleteGroup, parseGroupName, renameGroup } from "@/lib/groups";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const { name } = await readBody(req);
  return withGroupUser((user) => renameGroup(id, user.id, parseGroupName(name)));
}

/** Deletes only the group. Ratings belong to the people and stay. */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return withGroupUser((user) => deleteGroup(id, user.id));
}
