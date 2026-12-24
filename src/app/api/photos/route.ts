import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { MIME, UPLOAD_DIR, sniffImageExt } from "@/lib/uploads";
import { blankGps } from "@/lib/photoPrivacy";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_FILES = 20;
const EXT_BY_MIME = Object.fromEntries(
  Object.entries(MIME).filter(([ext]) => ext !== "jpeg").map(([ext, m]) => [m, ext])
);

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Next.js cuts request bodies off at 10 MB when middleware is used, so the rest would be unreadable.
  if (Number(req.headers.get("content-length")) > MAX_BYTES) {
    return NextResponse.json({ error: "Zu groß: höchstens 10 MB pro Upload" }, { status: 413 });
  }
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Upload fehlgeschlagen" }, { status: 400 });
  const shopId = form.get("shopId");
  const ratingId = form.get("ratingId");
  const caption = form.get("caption");
  const files = form.getAll("file").filter((f): f is File => f instanceof File);

  if (files.length === 0) return NextResponse.json({ error: "Keine Datei" }, { status: 400 });
  if (files.length > MAX_FILES) {
    return NextResponse.json({ error: `Höchstens ${MAX_FILES} Fotos auf einmal` }, { status: 400 });
  }
  if (typeof shopId !== "string" || !(await prisma.shop.findUnique({ where: { id: shopId, ...LIVE } }))) {
    return NextResponse.json({ error: "Laden nicht gefunden" }, { status: 400 });
  }
  // A photo may only be attached to the uploader's own rating of this shop.
  const rid = typeof ratingId === "string" && ratingId ? ratingId : null;
  if (rid) {
    const rating = await prisma.rating.findUnique({ where: { id: rid, ...LIVE } });
    if (!rating || rating.shopId !== shopId || rating.userId !== user.id) {
      return NextResponse.json({ error: "Bewertung nicht gefunden" }, { status: 400 });
    }
  }
  const uploads: { data: Buffer; ext: string }[] = [];
  for (const file of files) {
    if (!EXT_BY_MIME[file.type]) {
      return NextResponse.json({ error: `${file.name}: nur Bilder erlaubt` }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: `${file.name}: zu groß (max 10 MB)` }, { status: 400 });
    }
    const data = Buffer.from(await file.arrayBuffer());
    // The declared MIME type is client-controlled; the extension (and therefore
    // the Content-Type we serve later) comes from the actual file content.
    const ext = sniffImageExt(data);
    if (!ext) {
      return NextResponse.json({ error: `${file.name}: kein gültiges Bild` }, { status: 400 });
    }
    uploads.push({ data: blankGps(data), ext });
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const photos = [];
  for (const { data, ext } of uploads) {
    // Random name + content-derived extension, never the user's filename.
    const filename = `${randomUUID()}.${ext}`;
    await writeFile(path.join(UPLOAD_DIR, filename), data, { flag: "wx" });
    photos.push(
      await prisma.photo.create({
        data: {
          filename,
          shopId,
          ratingId: rid,
          caption: typeof caption === "string" && caption.trim() ? caption.trim().slice(0, 200) : null,
        },
      })
    );
  }

  return NextResponse.json({ photos }, { status: 201 });
}
