import type { Metadata } from "next";
import Link from "next/link";
import { UserRound, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import PasswordForm from "./PasswordForm";
import InviteManager from "./InviteManager";
import TrashLink from "./TrashLink";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Konto" };

export default async function AccountPage() {
  const user = await requireUser("/account");
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader eyebrow="Konto" title={user.name} subtitle={user.email} />
      {user.isAdmin && (
        <p className="text-sm text-ink/55">
          <span className="chip mr-1.5 text-gold">Admin</span>
          Du kannst Läden, Städte und Stadtteile löschen und „Läden finden“ nutzen.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/groups" className="btn py-3"><Users size={16} className="text-gold" /> Meine Gruppen</Link>
        <Link href={`/users/${user.id}`} className="btn py-3"><UserRound size={16} className="text-gold" /> Mein Profil</Link>
      </div>
      <PasswordForm />
      <InviteManager />
      <TrashLink />
    </div>
  );
}
