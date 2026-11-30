import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Calendayo",
    short_name: "Calendayo",
    description:
      "Calendario personal interactivo con pagos recurrentes, tareas, checklists, citas, alarmas y temas personalizables.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    lang: "es",
    background_color: "#ffffff",
    theme_color: "#f4f8fc",
    categories: ["productivity", "lifestyle", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Mis Tareas",
        short_name: "Tareas",
        url: "/tareas",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Pagos",
        short_name: "Pagos",
        url: "/pagos",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Alarmas",
        short_name: "Alarmas",
        url: "/alarmas",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
