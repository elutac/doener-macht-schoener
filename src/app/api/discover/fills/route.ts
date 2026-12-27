import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { undoFills } from "@/lib/shopFill";

/** Take back all values added from Overture Maps. */
export async function DELETE() {
  const { error } = await requireAdmin();
  if (error) return error;
  return NextResponse.json({ undone: await undoFills() });
}
