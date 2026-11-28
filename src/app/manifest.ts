import type { MetadataRoute } from "next"

// Web app manifest: lets staff "Add to Home Screen" on the iPad so the app
// opens full screen in landscape, without the Safari address bar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Joey's Pet Studio",
    short_name: "Pet Studio",
    description: "Bookings, pet hotel, customers and checkout for Joey's Pet Studio.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "landscape",
    background_color: "#F2F2F7",
    theme_color: "#F2F2F7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
