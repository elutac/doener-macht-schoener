import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-5xl">🥙</div>
          <h1 className="mt-3 text-2xl font-bold text-doener-gold">
            Döner macht schöner
          </h1>
          <p className="mt-1 text-sm text-doener-cream/50">
            Bewertungen von Elias & Johanna
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
