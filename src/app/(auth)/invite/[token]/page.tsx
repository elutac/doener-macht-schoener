import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { findOpenInvite } from "@/lib/invites";
import RegisterForm from "@/components/RegisterForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Einladung", robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await findOpenInvite(token);
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative w-full max-w-sm animate-fade-up">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gold-soft text-5xl shadow-glow">🥙</div>
          <h1 className="mt-5 font-display text-3xl font-bold">
            Döner <span className="text-gold">macht schöner</span>
          </h1>
          <p className="mt-1.5 text-sm text-ink/50">
            {invite ? `${invite.createdBy.name} hat dich eingeladen` : "Einladung"}
          </p>
        </div>
        {invite ? (
          <RegisterForm token={token} endpoint="/api/auth/invite" />
        ) : (
          <div className="card p-6 text-center text-sm text-ink/70">
            Dieser Einladungslink ist ungültig, wurde schon benutzt oder ist abgelaufen. Frag nach einem neuen.
          </div>
        )}
        <Link href="/" className="mt-5 flex items-center justify-center gap-1.5 text-sm text-ink/50 hover:text-gold">
          <ArrowLeft size={14} /> Ohne Anmeldung ansehen
        </Link>
      </div>
    </main>
  );
}
