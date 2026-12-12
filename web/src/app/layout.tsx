import type { Metadata, Viewport } from "next";
import { DM_Sans, Inter } from "next/font/google";

import { Toaster } from "@/components/ui/Toaster";

import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
/** Light geometric headings, as on the landing page. */
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Barterly",
  description:
    "Barterly: trade skills for stays across India, and find talent for your stay, café or tour.",
};

export const viewport: Viewport = {
  themeColor: "#FBF8F3",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${dmSans.variable}`}>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
