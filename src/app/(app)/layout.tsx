import { getCurrentUser } from "@/lib/auth";
import Nav from "@/components/Nav";
import RaterFilterBar from "@/components/RaterFilterBar";
import { getRaterFilter } from "@/lib/raterFilter";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, raters] = await Promise.all([getCurrentUser(), getRaterFilter()]);
  return (
    <>
      <Nav userName={user?.name ?? null} />
      <main className="mx-auto max-w-6xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-5 sm:pt-10 lg:pb-16">
        {/* Guests have no groups, so they always see everyone's ratings. */}
        {user && <RaterFilterBar groups={raters.groups} selection={raters.selection} />}
        {children}
      </main>
    </>
  );
}
