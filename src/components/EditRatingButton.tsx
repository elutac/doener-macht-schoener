"use client";

import { Pencil } from "lucide-react";
import { EDIT_RATING_EVENT } from "@/components/RatingForm";
import type { Kind } from "@/lib/scoring";

/** Opens one of your own ratings in the rating form and scrolls to it. */
export default function EditRatingButton({ kind }: { kind: Kind }) {
  return (
    <button
      type="button"
      className="btn px-2 py-1.5"
      title="Bewertung bearbeiten"
      aria-label="Bewertung bearbeiten"
      onClick={() => {
        window.dispatchEvent(new CustomEvent(EDIT_RATING_EVENT, { detail: kind }));
        document.getElementById("bewerten")?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      <Pencil size={14} />
    </button>
  );
}
