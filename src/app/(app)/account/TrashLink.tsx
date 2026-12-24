import Link from "next/link";
import { ChevronRight, Trash2 } from "lucide-react";

export default function TrashLink() {
  return (
    <Link href="/trash" className="card card-hover flex items-center gap-3 p-5">
      <Trash2 size={18} className="shrink-0 text-gold" />
      <span className="flex-1">
        <span className="block font-display text-lg font-semibold">Papierkorb</span>
        <span className="block text-sm text-ink/55">Gelöschte Läden, Bewertungen und Fotos wiederherstellen</span>
      </span>
      <ChevronRight size={18} className="text-ink/45" />
    </Link>
  );
}
