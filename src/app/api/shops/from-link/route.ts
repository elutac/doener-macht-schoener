import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AttemptLimiter } from "@/lib/rateLimit";
import { LinkError, shopFromLink } from "@/lib/shopFromLink";

const limiter = new AttemptLimiter(20, 5 * 60 * 1000);

/** Reads a pasted Google Maps link and returns values for the shop form. Saves nothing. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const link = typeof body?.link === "string" ? body.link.trim() : "";
  if (!link || link.length > 4000) return NextResponse.json({ error: "Bitte einen Google-Maps-Link einfügen." }, { status: 400 });
  if (limiter.take(user.id) > 0) {
    return NextResponse.json({ error: "Zu viele Links auf einmal. Versuch es in ein paar Minuten nochmal." }, { status: 429 });
  }
  try {
    return NextResponse.json({ place: await shopFromLink(link) });
  } catch (e) {
    if (e instanceof LinkError) return NextResponse.json({ error: e.message }, { status: 422 });
    return NextResponse.json({ error: "Der Link konnte nicht gelesen werden." }, { status: 502 });
  }
}
