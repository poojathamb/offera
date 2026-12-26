import photoUrls from "@/lib/photo-urls.json";
import "./globals.css";
import { VisitProvider } from "@/components/visit-sharing";
import { AppProvider, Toasts } from "@/components/store";

export const metadata = {
  applicationName: "OfferA",
  manifest: "/manifest.webmanifest",
  title: {
    default: "OfferA | Local offers, close by",
    template: "%s · OfferA",
  },
  description:
    "Find useful offers from trusted local businesses around you. Save a deal, visit the shop and redeem it in a few taps.",
  keywords: ["Kolhapur offers", "deals near me", "local discounts", "OfferA", "hyperlocal marketplace"],
  openGraph: {
    title: "OfferA | Local offers, close by",
    description: "Discover and redeem offers from trusted local businesses.",
    siteName: "OfferA",
    type: "website",
    images: [{ url: photoUrls["https://images.pexels.com/photos/17223838/pexels-photo-17223838.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200"], width: 1200, height: 627 }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F5F5F7" }, { media: "(prefers-color-scheme: dark)", color: "#17181E" }],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="system" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          rel="icon"
          href="/icon.svg"
        />
      </head>
      <body suppressHydrationWarning>
        <AppProvider>
          <VisitProvider>{children}</VisitProvider>
          <Toasts />
        </AppProvider>
      </body>
    </html>
  );
}
