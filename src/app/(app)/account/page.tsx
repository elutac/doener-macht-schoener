import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import PasswordForm from "./PasswordForm";
import InviteManager from "./InviteManager";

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
      <PasswordForm />
      <InviteManager />
    </div>
  );
}
