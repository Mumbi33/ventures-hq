import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "2027 Ventures HQ",
    short_name: "Ventures HQ",
    description: "Plan, execute, track and celebrate progress across your ventures.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbf8f3",
    theme_color: "#fbf8f3",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today's plan", url: "/planning", icons: [{ src: "/pwa-icon/192", sizes: "192x192" }] },
      { name: "Wins", url: "/wins", icons: [{ src: "/pwa-icon/192", sizes: "192x192" }] },
    ],
  };
}
