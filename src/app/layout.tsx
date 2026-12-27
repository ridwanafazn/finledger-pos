import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Toaster } from "sonner";
import { Splash, SplashScript } from "@/components/layout/splash";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  display: "swap",
  // The width axis sets the condensed shelf prices from the same file.
  axes: ["wdth"],
  variable: "--font-archivo",
});

export const metadata: Metadata = {
  title: {
    default: "zLedger",
    template: "%s - zLedger",
  },
  description:
    "Kiosk belanja zLedger. Bayar dengan saldo dan A-Poin, lalu lihat jurnal dua sisi dari setiap transaksi.",
  applicationName: "zLedger",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffcf1a",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={archivo.variable} suppressHydrationWarning>
      <head>
        <SplashScript />
      </head>
      <body className="min-h-dvh">
        <Splash />
        {children}
        <Toaster
          position="top-center"
          theme="light"
          closeButton
          toastOptions={{
            classNames: { toast: "!rounded-md !text-sm !font-sans" },
          }}
        />
      </body>
    </html>
  );
}
