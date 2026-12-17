import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "해율이의 홈워크 캘린더",
    short_name: "홈워크 캘린더",
    description: "공부하고 포인트를 모아 킥보드를 사요",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F7FA",
    theme_color: "#1B2A4A",
    lang: "ko",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}