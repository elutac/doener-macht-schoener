import type { Metadata } from "next";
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
      <PasswordForm />
      <InviteManager />
      <TrashLink />
    </div>
  );
}
