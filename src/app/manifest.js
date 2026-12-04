export default function manifest() {
  return {
    name: "SD-Journal",
    short_name: "SD-Journal",
    description:
      "Personal productivity sanctuary for sticky notes, daily journaling with sentence-level photo memories, and organized bookmarks.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#050507",
    icons: [
      {
        src: "/Neon%20SD-Journal%20Emblem.png",
        sizes: "1254x1254",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/Neon%20SD-Journal%20Emblem.png",
        sizes: "1254x1254",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
