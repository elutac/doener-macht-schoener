import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canRestorePhoto, isPhotoDeleted } from "@/lib/trash";
import { isSafeFilename, MIME, UPLOAD_DIR } from "@/lib/uploads";
import { blankGps } from "@/lib/photoPrivacy";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  if (!isSafeFilename(name)) return new NextResponse("Not found", { status: 404 });
  const photo = await prisma.photo.findFirst({
    where: { filename: name },
    include: { shop: { select: { deletedAt: true } }, rating: { select: { deletedAt: true, userId: true } } },
  });
  if (!photo) return new NextResponse("Not found", { status: 404 });
  // Deleted photos keep their file; only those who could restore them still see it.
  const deleted = isPhotoDeleted(photo);
  if (deleted && !canRestorePhoto(await getCurrentUser(), photo)) {
    return new NextResponse("Not found", { status: 404 });
  }
  try {
    // Uploads are cleaned when stored; this covers photos from before that.
    const data = blankGps(await readFile(path.join(UPLOAD_DIR, name)));
    const ext = name.split(".").pop()!.toLowerCase();
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        // Filenames are random UUIDs and never reused → cache forever.
        "Cache-Control": deleted ? "private, no-store" : "private, max-age=31536000, immutable",
        // Never let a browser reinterpret an upload as HTML/script.
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
