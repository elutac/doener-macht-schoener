import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Döner macht schöner",
    short_name: "Döner",
    description: "Döner-Läden entdecken, bewerten und vergleichen",
    start_url: "/",
    display: "standalone",
    background_color: "#110f0c",
    theme_color: "#110f0c",
    lang: "de",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
