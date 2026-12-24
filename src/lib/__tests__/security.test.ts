import { describe, expect, it } from "vitest";
import { AttemptLimiter } from "@/lib/rateLimit";
import { safeRedirectPath } from "@/lib/redirect";
import { blankGps } from "@/lib/photoPrivacy";
import { parseShopFields } from "@/lib/shopInput";

describe("safeRedirectPath", () => {
  it("keeps paths of this app", () => {
    expect(safeRedirectPath("/shops/new?city=berlin#x")).toBe("/shops/new?city=berlin#x");
  });

  it.each([null, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/.//evil.example", "javascript:alert(1)"])(
    "sends %j to the start page",
    (from) => expect(safeRedirectPath(from)).toBe("/")
  );
});

describe("AttemptLimiter", () => {
  it("blocks after max attempts until the window ends", () => {
    const l = new AttemptLimiter(2, 1000);
    expect(l.take("a", 0)).toBe(0);
    expect(l.take("a", 0)).toBe(0);
    expect(l.take("a", 400)).toBe(600);
    expect(l.take("b", 400)).toBe(0);
    expect(l.take("a", 1000)).toBe(0);
  });

  it("does not count refunded attempts", () => {
    const l = new AttemptLimiter(1, 1000);
    for (let i = 0; i < 5; i++) {
      expect(l.take("a", 0)).toBe(0);
      l.refund("a");
    }
  });
});

/** Minimal EXIF block: orientation 6 plus a GPS latitude of 51/1 3/1 7/1. */
function exif(le: boolean): Buffer {
  const b = Buffer.alloc(26 + 12 + 6 + 12 + 6 + 24);
  const w16 = (v: number, o: number) => (le ? b.writeUInt16LE(v, o) : b.writeUInt16BE(v, o));
  const w32 = (v: number, o: number) => (le ? b.writeUInt32LE(v, o) : b.writeUInt32BE(v, o));
  b.write(le ? "II" : "MM", 0, "latin1");
  w16(42, 2);
  w32(8, 4);
  w16(2, 8);
  w16(0x0112, 10); w16(3, 12); w32(1, 14); w16(6, 18); // orientation
  w16(0x8825, 22); w16(4, 24); w32(1, 26); w32(38, 30); // GPS IFD at 38
  w16(1, 38);
  w16(2, 40); w16(5, 42); w32(3, 44); w32(56, 48); // latitude, 3 rationals at 56
  [51, 1, 3, 1, 7, 1].forEach((v, i) => w32(v, 56 + i * 4));
  return b;
}

describe("blankGps", () => {
  const wrappers: [string, Buffer][] = [
    ["JPEG/HEIC", Buffer.from("Exif\0\0", "latin1")],
    ["PNG", Buffer.from("eXIf", "latin1")],
    ["WebP", Buffer.from("EXIF\x50\0\0\0", "latin1")],
  ];
  for (const le of [true, false]) {
    it.each(wrappers)(`removes the position but keeps the orientation (%s, ${le ? "little" : "big"} endian)`, (_n, head) => {
      const before = Buffer.concat([Buffer.from("xx"), head, exif(le), Buffer.from("picture data")]);
      const after = blankGps(Buffer.from(before));
      const t = 2 + head.length;
      expect(after.length).toBe(before.length);
      expect(after.subarray(t + 38, t + 80).every((x) => x === 0)).toBe(true);
      expect(after.subarray(0, t + 38)).toEqual(before.subarray(0, t + 38));
      expect(after.toString("latin1")).toContain("picture data");
    });
  }

  it("removes the position from XMP", () => {
    const xmp = `<x exif:GPSLatitude="51,3.1N" a="1"><exif:GPSLongitude>13,44E</exif:GPSLongitude>`;
    expect(blankGps(Buffer.from(xmp)).toString()).toBe(
      `<x exif:GPSLatitude="0000000" a="1"><exif:GPSLongitude>000000</exif:GPSLongitude>`
    );
  });

  it("survives truncated and malformed EXIF", () => {
    const full = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), exif(true)]);
    for (let n = 0; n <= full.length; n++) expect(() => blankGps(Buffer.from(full.subarray(0, n)))).not.toThrow();
    const bad = Buffer.from(full);
    bad.fill(0xff, 10);
    expect(() => blankGps(bad)).not.toThrow();
  });
});

describe("parseShopFields", () => {
  const shop = { name: "A", address: "B", lat: 52, lng: 13 };
  it("rejects impossible positions, wrong types and oversized text", () => {
    expect(parseShopFields(shop).ok).toBe(true);
    for (const bad of [{ lat: 91 }, { lng: Infinity }, { lat: NaN }, { name: 5 }, { notes: "x".repeat(5001) }]) {
      expect(parseShopFields({ ...shop, ...bad }).ok).toBe(false);
    }
    expect(parseShopFields(null).ok).toBe(false);
  });
});
