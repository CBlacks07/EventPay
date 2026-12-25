import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";
import { Providers } from "@/components/providers";
import { site } from "@/lib/site";

// Une seule famille : condensée pour les titres, normale pour le texte
const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz", "wdth"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  // Adresse publique du site (sert aux aperçus WhatsApp). À définir au déploiement.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: `${site.name} : les événements au Togo`,
  description: site.description,
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${bricolage.variable} antialiased`}>
      <body className="bg-nuit font-sans text-blanc">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
