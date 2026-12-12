import { ImageResponse } from "next/og";

/** App icon drawn with shapes only (no emoji/font downloads at runtime). */
export function appIcon(size: number) {
  const s = size / 100;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#110f0c",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Stylised döner in pita: bread wedge + filling stripes */}
        <div
          style={{
            width: 64 * s,
            height: 64 * s,
            borderRadius: `${32 * s}px ${32 * s}px ${32 * s}px ${6 * s}px`,
            transform: "rotate(-45deg)",
            background: "#f2a93b",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 4 * s,
            boxShadow: `0 0 0 ${4 * s}px rgba(242,169,59,0.25)`,
          }}
        >
          <div style={{ width: 40 * s, height: 7 * s, borderRadius: 4 * s, background: "#8a3d1c", transform: "rotate(45deg)" }} />
          <div style={{ width: 34 * s, height: 7 * s, borderRadius: 4 * s, background: "#5cbf72", transform: "rotate(45deg)" }} />
          <div style={{ width: 26 * s, height: 7 * s, borderRadius: 4 * s, background: "#e5484d", transform: "rotate(45deg)" }} />
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}
