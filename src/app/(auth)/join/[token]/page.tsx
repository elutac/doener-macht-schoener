import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findGroupByInvite } from "@/lib/groups";
import RegisterForm from "@/components/RegisterForm";
import JoinButton from "./JoinButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gruppeneinladung", robots: { index: false } };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [group, user] = await Promise.all([findGroupByInvite(token), getCurrentUser()]);
  if (group && user) {
    const member = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: group.id, userId: user.id } } });
    if (member) redirect("/groups");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-8">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative w-full max-w-sm animate-fade-up">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gold-soft text-5xl shadow-glow">🥙</div>
          <h1 className="mt-5 break-words font-display text-3xl font-bold">{group?.name ?? "Gruppeneinladung"}</h1>
          {group && (
            <p className="mt-1.5 text-sm text-ink/50">
              Einladung in eine Gruppe mit {group.memberCount} {group.memberCount === 1 ? "Person" : "Leuten"} bei Döner macht schöner
            </p>
          )}
        </div>
        {!group ? (
          <div className="card p-6 text-center text-sm text-ink/70">
            Dieser Einladungslink ist ungültig oder abgelaufen. Frag in der Gruppe nach einem neuen.
          </div>
        ) : user ? (
          <JoinButton token={token} userName={user.name} />
        ) : (
          <>
            <Link href={`/login?from=${encodeURIComponent(`/join/${token}`)}`} className="btn mb-4 w-full py-2.5">
              Ich habe schon ein Konto
            </Link>
            <RegisterForm token={token} endpoint="/api/auth/join" redirectTo="/groups" submitLabel="Konto anlegen & beitreten" />
          </>
        )}
        <Link href="/" className="mt-5 flex items-center justify-center gap-1.5 text-sm text-ink/50 hover:text-gold">
          <ArrowLeft size={14} /> {user ? "Zur Übersicht" : "Ohne Anmeldung ansehen"}
        </Link>
      </div>
    </main>
  );
}
