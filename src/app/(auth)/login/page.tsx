import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative w-full max-w-sm animate-fade-up">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gold-soft text-5xl shadow-glow">🥙</div>
          <h1 className="mt-5 font-display text-3xl font-bold">
            Döner <span className="text-gold">macht schöner</span>
          </h1>
          <p className="mt-1.5 text-sm text-ink/50">Anmelden, um Läden und Bewertungen zu pflegen</p>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
        <Link href="/" className="mt-5 flex items-center justify-center gap-1.5 text-sm text-ink/50 hover:text-gold">
          <ArrowLeft size={14} /> Ohne Anmeldung ansehen
        </Link>
      </div>
    </main>
  );
}
