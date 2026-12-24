import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { photoUrl } from "@/lib/photos";
import { formatScore } from "@/lib/scoring";
import { getTrash, type TrashType } from "@/lib/trash";
import { EmptyState, PageHeader } from "@/components/ui";
import RestoreButton from "./RestoreButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Papierkorb" };

interface Item {
  id: string;
  title: string;
  detail: string;
  deletedAt: Date | null;
  image?: string;
}

function Section({ title, type, items }: { title: string; type: TrashType; items: Item[] }) {
  if (items.length === 0) return null;
  return (
    <section className="card p-5">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <ul className="mt-2 divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-3">
            {i.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.image} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{i.title}</div>
              <div className="text-xs text-ink/50">{i.detail}</div>
              <div className="text-xs text-ink/50">
                Gelöscht am {i.deletedAt?.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}
              </div>
            </div>
            <RestoreButton type={type} id={i.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function TrashPage() {
  const { shops, ratings, photos } = await getTrash(await requireUser("/trash"));
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader
        crumbs={[{ href: "/account", label: "Konto" }]}
        title="Papierkorb"
        subtitle="Gelöschtes bleibt gespeichert und kommt beim Wiederherstellen vollständig zurück."
      />
      {shops.length + ratings.length + photos.length === 0 && <EmptyState emoji="🗑️" title="Der Papierkorb ist leer" />}
      <Section
        title="Läden"
        type="shop"
        items={shops.map((s) => ({
          id: s.id,
          title: s.name,
          detail: `${s.city.name} · ${s._count.ratings} ${s._count.ratings === 1 ? "Bewertung" : "Bewertungen"}`,
          deletedAt: s.deletedAt,
        }))}
      />
      <Section
        title="Deine Bewertungen"
        type="rating"
        items={ratings.map((r) => ({
          id: r.id,
          title: r.shop.name,
          detail: `${r.kind === "veggie" ? "Veggie" : "Fleisch"} · ${formatScore(r.overall)}`,
          deletedAt: r.deletedAt,
        }))}
      />
      <Section
        title="Fotos"
        type="photo"
        items={photos.map((p) => ({ id: p.id, title: p.shop.name, detail: "Foto", deletedAt: p.deletedAt, image: photoUrl(p.filename) }))}
      />
    </div>
  );
}
