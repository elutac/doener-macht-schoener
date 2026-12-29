"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  Home,
  LogIn,
  LogOut,
  Map,
  Plus,
  Store,
  Trophy,
} from "lucide-react";

const LINKS = [
  { href: "/", label: "Start", long: "Übersicht", icon: Home },
  { href: "/shops", label: "Läden", long: "Läden", icon: Store },
  { href: "/rankings", label: "Ranking", long: "Rankings", icon: Trophy },
  { href: "/cities", label: "Städte", long: "Städte", icon: Building2 },
  { href: "/map", label: "Karte", long: "Karte", icon: Map },
  { href: "/dashboard", label: "Statistik", long: "Statistik", icon: BarChart3 },
];

const MOBILE = ["/", "/shops", "/rankings", "/map"];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/shops") return pathname === "/shops" || /^\/shops\/(?!new)/.test(pathname);
  return pathname.startsWith(href);
}

export default function Nav({ userName }: { userName: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const loginHref = `/login${pathname !== "/" ? `?from=${encodeURIComponent(pathname)}` : ""}`;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  const mobileLinks = LINKS.filter((l) => MOBILE.includes(l.href));

  return (
    <>
      <nav className="sticky top-0 z-[1000] border-b border-line/70 bg-night/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            {/* very narrow phones: the logged-in buttons leave room for either the icon or the title */}
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-xl ${userName ? "max-[359px]:hidden" : ""}`}>🥙</span>
            {/* two lines wherever the header is tight: phones, and lg where the full link row appears */}
            <span className="truncate font-display text-[13px] font-bold leading-tight text-ink sm:text-lg lg:text-sm xl:text-lg">
              Döner <span className="block text-gold sm:inline lg:block xl:inline">macht schöner</span>
            </span>
          </Link>

          <div className="hidden items-center gap-0.5 lg:flex">
            {LINKS.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm transition ${
                    active ? "bg-raised text-ink" : "text-ink/55 hover:text-ink"
                  }`}
                >
                  <l.icon size={16} className={active ? "text-gold" : ""} />
                  {l.long}
                </Link>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link
              href="/cities"
              className={`btn-ghost h-10 w-10 p-0 lg:hidden ${isActive(pathname, "/cities") ? "text-gold" : ""}`}
              aria-label="Städte"
            >
              <Building2 size={19} />
            </Link>
            <Link
              href="/dashboard"
              className={`btn-ghost h-10 w-10 p-0 lg:hidden ${isActive(pathname, "/dashboard") ? "text-gold" : ""}`}
              aria-label="Statistik"
            >
              <BarChart3 size={19} />
            </Link>
            {userName ? (
              <>
                <Link href="/ratings/new" className="btn-primary hidden sm:inline-flex" aria-label="Neue Bewertung">
                  <Plus size={16} /> Bewertung
                </Link>
                <Link
                  href="/account"
                  className="flex items-center gap-2 rounded-xl px-1 sm:border-l sm:border-line sm:pl-3 hover:text-gold"
                  aria-label="Konto"
                  title="Konto & Einladungen"
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full bg-raised text-xs font-bold text-gold ${pathname === "/account" ? "ring-1 ring-gold" : ""}`}>
                    {userName.slice(0, 1)}
                  </span>
                  <span className="hidden text-sm text-ink/70 md:inline lg:hidden xl:inline">{userName}</span>
                </Link>
                <button onClick={logout} className="btn-ghost h-10 w-10 p-0" aria-label="Abmelden" title="Abmelden">
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <Link href={loginHref} className="btn hidden sm:inline-flex">
                <LogIn size={16} /> Anmelden
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Mobile bottom tab bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-[1000] border-t border-line/70 bg-night/90 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-1 pt-1">
          {mobileLinks.slice(0, 2).map((l) => (
            <TabLink key={l.href} {...l} active={isActive(pathname, l.href)} />
          ))}
          {userName ? (
            <Link
              href="/ratings/new"
              aria-label="Neue Bewertung"
              className="mx-auto -mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold text-night shadow-glow active:scale-95"
            >
              <Plus size={26} strokeWidth={2.5} />
            </Link>
          ) : (
            <Link href={loginHref} className="flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium text-gold">
              <span className="flex h-7 w-12 items-center justify-center rounded-full bg-gold-soft">
                <LogIn size={18} />
              </span>
              Anmelden
            </Link>
          )}
          {mobileLinks.slice(2).map((l) => (
            <TabLink key={l.href} {...l} active={isActive(pathname, l.href)} />
          ))}
        </div>
      </nav>
    </>
  );
}

function TabLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium ${active ? "text-gold" : "text-ink/50"}`}
    >
      <span className={`flex h-7 w-12 items-center justify-center rounded-full transition ${active ? "bg-gold-soft" : ""}`}>
        <Icon size={20} />
      </span>
      {label}
    </Link>
  );
}
