import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import type { NewAccount } from "./accountInput";
import { accountConflict, createAccount, generateInviteToken, INVITE_TTL_MS, InviteError, looksLikeToken } from "./invites";

export const MAX_GROUP_NAME = 40;

/** Oldest membership first: that member manages the group, and leaving passes the role on. */
const memberOrder = [{ joinedAt: "asc" }, { userId: "asc" }] satisfies Prisma.GroupMemberOrderByWithRelationInput[];

export class GroupError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export interface GroupInfo {
  id: string;
  name: string;
  ownerId: string;
  members: { id: string; name: string }[];
  /** Current invite link token, or null if there is none or it has expired. */
  invite: { token: string; expiresAt: string } | null;
}

export function parseGroupName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!name) throw new GroupError("Gruppenname erforderlich", 400);
  if (name.length > MAX_GROUP_NAME) throw new GroupError(`Name darf höchstens ${MAX_GROUP_NAME} Zeichen haben`, 400);
  return name;
}

/** The groups a user belongs to, oldest first. Never expose these to non-members. */
export async function getGroupsOf(userId: string, now = new Date()): Promise<GroupInfo[]> {
  const groups = await prisma.group.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "asc" },
    include: { members: { orderBy: memberOrder, select: { user: { select: { id: true, name: true } } } } },
  });
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    ownerId: g.members[0].user.id,
    members: g.members.map((m) => m.user),
    invite:
      g.inviteToken && g.inviteExpiresAt && g.inviteExpiresAt > now
        ? { token: g.inviteToken, expiresAt: g.inviteExpiresAt.toISOString() }
        : null,
  }));
}

const freshLink = (now: Date) => ({
  inviteToken: generateInviteToken(),
  inviteExpiresAt: new Date(now.getTime() + INVITE_TTL_MS),
});

export async function createGroup(userId: string, name: string, now = new Date()) {
  return prisma.group.create({
    data: { name, ...freshLink(now), members: { create: { userId } } },
    select: { id: true },
  });
}

/** Non-members get the same 404 as for a group that does not exist. */
async function membership(tx: Prisma.TransactionClient, groupId: string, userId: string) {
  const members = await tx.groupMember.findMany({ where: { groupId }, orderBy: memberOrder, select: { userId: true } });
  if (!members.some((m) => m.userId === userId)) throw new GroupError("Gruppe nicht gefunden", 404);
  return { isOwner: members[0].userId === userId, count: members.length };
}

async function requireOwner(tx: Prisma.TransactionClient, groupId: string, userId: string) {
  if (!(await membership(tx, groupId, userId)).isOwner) {
    throw new GroupError("Das kann nur, wer die Gruppe verwaltet", 403);
  }
}

export async function renameGroup(groupId: string, userId: string, name: string) {
  await prisma.$transaction(async (tx) => {
    await requireOwner(tx, groupId, userId);
    await tx.group.update({ where: { id: groupId }, data: { name } });
  });
}

export async function deleteGroup(groupId: string, userId: string) {
  await prisma.$transaction(async (tx) => {
    await requireOwner(tx, groupId, userId);
    await tx.group.delete({ where: { id: groupId } });
  });
}

/** Any member may create a new link; the previous one stops working. */
export async function renewInviteLink(groupId: string, userId: string, now = new Date()) {
  await prisma.$transaction(async (tx) => {
    await membership(tx, groupId, userId);
    await tx.group.update({ where: { id: groupId }, data: freshLink(now) });
  });
}

/** Leave the group, or (as its manager) remove someone else. The last one out deletes the group. */
export async function removeMember(groupId: string, actorId: string, userId: string) {
  await prisma.$transaction(async (tx) => {
    const { count } = await membership(tx, groupId, actorId);
    if (actorId !== userId) await requireOwner(tx, groupId, actorId);
    const removed = await tx.groupMember.deleteMany({ where: { groupId, userId } });
    if (removed.count === 0) throw new GroupError("Mitglied nicht gefunden", 404);
    if (count === 1) {
      await tx.group.delete({ where: { id: groupId } });
    } else if (actorId !== userId) {
      // Otherwise the removed person could come straight back with the old link.
      await tx.group.update({ where: { id: groupId }, data: { inviteToken: null, inviteExpiresAt: null } });
    }
  });
}

/** The group behind an invite link, if the link is still valid. */
export async function findGroupByInvite(token: unknown, now = new Date(), tx: Prisma.TransactionClient = prisma) {
  if (!looksLikeToken(token)) return null;
  const group = await tx.group.findUnique({
    where: { inviteToken: token },
    select: { id: true, name: true, inviteExpiresAt: true, _count: { select: { members: true } } },
  });
  if (!group?.inviteExpiresAt || group.inviteExpiresAt <= now) return null;
  return { id: group.id, name: group.name, memberCount: group._count.members };
}

const invalidLink = () => new InviteError("Einladungslink ungültig oder abgelaufen", 410);

async function addMember(tx: Prisma.TransactionClient, token: unknown, userId: string, now: Date) {
  const group = await findGroupByInvite(token, now, tx);
  if (!group) throw invalidLink();
  await tx.groupMember.upsert({
    where: { groupId_userId: { groupId: group.id, userId } },
    update: {},
    create: { groupId: group.id, userId },
  });
  return group;
}

/** Joins an existing account to the group. Joining twice is harmless. */
export async function joinGroup(token: unknown, userId: string, now = new Date()) {
  return prisma.$transaction((tx) => addMember(tx, token, userId, now));
}

/** Creates an account via a group link and joins the group in one step. */
export async function registerViaGroup(token: unknown, account: NewAccount, now = new Date()) {
  // Checked before hashing: this is reachable without a login and hashing is expensive.
  if (!(await findGroupByInvite(token, now))) throw invalidLink();
  const passwordHash = await bcrypt.hash(account.password, 10);
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await createAccount(tx, account, passwordHash);
      await addMember(tx, token, user.id, now);
      return user;
    });
  } catch (e) {
    throw accountConflict(e);
  }
}
