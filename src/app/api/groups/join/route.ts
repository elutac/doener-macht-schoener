import { NextRequest } from "next/server";
import { readBody, withGroupUser } from "@/lib/groupApi";
import { joinGroup } from "@/lib/groups";

export async function POST(req: NextRequest) {
  const { token } = await readBody(req);
  return withGroupUser(async (user) => ({ group: await joinGroup(token, user.id) }));
}
