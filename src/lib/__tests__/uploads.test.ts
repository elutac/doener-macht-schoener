import { describe, expect, it } from "vitest";
import { isSafeFilename, sniffImageExt } from "@/lib/uploads";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe("sniffImageExt", () => {
  it("detects supported image types from magic bytes", () => {
    expect(sniffImageExt(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(sniffImageExt(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(sniffImageExt(bytes("GIF89a"))).toBe("gif");
    expect(sniffImageExt(bytes("RIFF", [0, 0, 0, 0], "WEBP"))).toBe("webp");
    expect(sniffImageExt(bytes([0, 0, 0, 0x1c], "ftypavif"))).toBe("avif");
    expect(sniffImageExt(bytes([0, 0, 0, 0x18], "ftypheic"))).toBe("heic");
  });

  it("rejects non-images regardless of what the client claims", () => {
    expect(sniffImageExt(bytes("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffImageExt(bytes("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(sniffImageExt(bytes([0, 0, 0, 0x18], "ftypmp42"))).toBeNull();
    expect(sniffImageExt(new Uint8Array())).toBeNull();
  });
});

describe("isSafeFilename", () => {
  it("only allows generated names with image extensions", () => {
    expect(isSafeFilename("0b1c-42.png")).toBe(true);
    expect(isSafeFilename("../etc/passwd")).toBe(false);
    expect(isSafeFilename("x.svg")).toBe(false);
  });
});
