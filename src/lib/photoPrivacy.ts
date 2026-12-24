/**
 * Phone photos carry the GPS position where they were taken. Photos are public
 * here, so that would publish e.g. somebody's home address for a delivered döner.
 *
 * Blanks the GPS data in place (same file size), which works the same for JPEG,
 * PNG, WebP, HEIC and AVIF and leaves the picture and its orientation untouched.
 */
export function blankGps(buf: Buffer): Buffer {
  for (const start of tiffStarts(buf)) blankTiffGps(buf, start);
  blankXmpGps(buf);
  return buf;
}

/** Offsets of all EXIF (TIFF) blocks, with the marker each image format puts in front. */
function tiffStarts(buf: Buffer): number[] {
  const starts: number[] = [];
  const isTiff = (o: number) => {
    const head = buf.toString("latin1", o, o + 4);
    return head === "II*\0" || head === "MM\0*";
  };
  // JPEG/HEIC/AVIF: "Exif\0\0" + TIFF · PNG: "eXIf" + TIFF · WebP: "EXIF" + 4-byte size + TIFF
  for (const [marker, skip] of [["Exif\0\0", 6], ["eXIf", 4], ["EXIF", 8]] as const) {
    for (let i = buf.indexOf(marker, 0, "latin1"); i !== -1; i = buf.indexOf(marker, i + 1, "latin1")) {
      if (isTiff(i + skip)) starts.push(i + skip);
    }
  }
  return starts;
}

const TYPE_SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
const GPS_IFD_TAG = 0x8825;

function blankTiffGps(buf: Buffer, start: number): void {
  const le = buf[start] === 0x49;
  const u16 = (o: number) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o: number) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const inside = (o: number, len: number) => o >= start && o + len <= buf.length;

  const ifd0 = start + u32At(start + 4);
  if (!inside(ifd0, 2)) return;
  const n = u16(ifd0);
  for (let i = 0; i < n; i++) {
    const entry = ifd0 + 2 + i * 12;
    if (!inside(entry, 12)) return;
    if (u16(entry) !== GPS_IFD_TAG) continue;
    const gps = start + u32(entry + 8);
    if (!inside(gps, 2)) continue;
    const m = u16(gps);
    for (let j = 0; j < m; j++) {
      const e = gps + 2 + j * 12;
      if (!inside(e, 12)) break;
      const size = (TYPE_SIZE[u16(e + 2)] ?? 0) * u32(e + 4);
      const value = start + u32(e + 8);
      if (size > 4 && inside(value, size)) buf.fill(0, value, value + size);
      buf.fill(0, e, e + 12);
    }
    buf.fill(0, gps, gps + 2); // no entries left
  }

  function u32At(o: number) {
    return inside(o, 4) ? u32(o) : 0;
  }
}

/** Editors may repeat the position as XMP text: exif:GPSLatitude="51,3.1N" or <exif:GPSLatitude>…</…>. */
function blankXmpGps(buf: Buffer): void {
  for (const tag of ["GPSLatitude", "GPSLongitude", "GPSDestLatitude", "GPSDestLongitude"]) {
    for (let i = buf.indexOf(`:${tag}`, 0, "latin1"); i !== -1; i = buf.indexOf(`:${tag}`, i + 1, "latin1")) {
      const from = i + 1 + tag.length;
      const m = /^(\s*=\s*["']|>)([^"'<]*)/.exec(buf.toString("latin1", from, from + 100));
      if (m) buf.fill("0", from + m[1].length, from + m[0].length);
    }
  }
}
