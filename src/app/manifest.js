export default function manifest() {
  return {
    id: "/",
    name: "OfferA — Local offers, close by",
    short_name: "OfferA",
    description: "Discover useful offers from local businesses around you.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#F5F5F7",
    theme_color: "#3454d1",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" },
    ],
  };
}
