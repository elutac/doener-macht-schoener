import { NextRequest } from "next/server";
import { readBody, withGroupUser } from "@/lib/groupApi";
import { createGroup, parseGroupName } from "@/lib/groups";

export async function POST(req: NextRequest) {
  const { name } = await readBody(req);
  return withGroupUser(async (user) => ({ group: await createGroup(user.id, parseGroupName(name)) }), 201);
}
