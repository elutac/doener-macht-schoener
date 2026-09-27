"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const LINKS = [
  { href: "/", label: "Läden" },
  { href: "/map", label: "Karte" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/shops/new", label: "+ Laden" },
];

export default function Nav({ userName }: { userName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <nav className="sticky top-0 z-[1000] border-b border-doener-border bg-doener-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-lg font-bold text-doener-gold">
            🥙 Döner macht schöner
          </Link>
          <div className="flex gap-1">
            {LINKS.map((l) => {
              const active =
                l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                    active
                      ? "bg-doener-card text-doener-cream"
                      : "text-doener-cream/60 hover:text-doener-cream"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-doener-cream/60">👤 {userName}</span>
          <button
            onClick={logout}
            className="rounded-md border border-doener-border px-3 py-1.5 text-doener-cream/70 hover:bg-doener-card hover:text-doener-cream"
          >
            Abmelden
          </button>
        </div>
      </div>
    </nav>
  );
}
