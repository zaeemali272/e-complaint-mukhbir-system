import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppAuthProvider } from "@/components/auth/app-auth-provider";
import { PwaInstall } from "@/components/pwa/pwa-install";
import { isClerkConfigured } from "@/lib/clerk-config";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "E-Complaint & Mukhbir Authentication System",
  description:
    "Role-based civic crime reporting, local Mukhbir verification, and police station FIR management portal.",
  applicationName: "E-Complaint",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "E-Complaint",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#01411c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkConfigured = isClerkConfigured();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <AppAuthProvider clerkConfigured={clerkConfigured}>
          {children}
          <PwaInstall />
        </AppAuthProvider>
      </body>
    </html>
  );
}
