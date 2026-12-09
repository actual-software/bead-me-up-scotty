import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { connection } from "next/server";
import { appTitle } from "@/lib/app-title";
import { getBranding } from "@/lib/branding";
import { BrandingProvider } from "@/components/branding";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  // Branding comes from launch-time env vars, so read it per request.
  await connection();
  const brand = getBranding();
  return {
    title: appTitle(brand.name),
    description: "A local web UI for the beads (bd) issue tracker",
    // Bump the ?v= when the brand logo changes; browsers cache favicons hard.
    icons: brand.hasLogo
      ? { icon: "/api/brand/logo?v=2", apple: "/api/brand/logo?v=2" }
      : {
          icon: [
            { url: "/favicon.ico", sizes: "48x48" },
            { url: "/icon.svg", type: "image/svg+xml" },
          ],
          apple: "/apple-icon.png",
        },
  };
}

async function branding() {
  await connection();
  return getBranding();
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full">
        <BrandingProvider value={await branding()}>
          <Providers>{children}</Providers>
        </BrandingProvider>
      </body>
    </html>
  );
}
