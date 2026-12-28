import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} ${SITE.by}`, template: `%s · ${SITE.name}` },
  description: SITE.tagline,
  openGraph: { siteName: `${SITE.name} ${SITE.by}`, type: "website", locale: "en_KE" },
  twitter: { card: "summary_large_image" },
  alternates: { types: { "application/rss+xml": `${SITE.url}/rss.xml` } },
  // Lets Google and its AI answers use full previews and large photos
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  icons: { icon: "/rc-logo.png" },
};

export const viewport: Viewport = { themeColor: "#0b1530" };

// Applies the saved light/dark choice before paint (same setting as raycreatives.co.ke)
const themeScript = `try{if(localStorage.getItem("rc-theme")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;600;700&family=Bricolage+Grotesque:wght@400;500;600;700&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
