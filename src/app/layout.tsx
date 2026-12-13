import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { UpdateNotice } from "@/components/UpdateNotice";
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
  title: "SlabCheck — Pokémon TCG PSA Slab Verifier",
  description:
    "Scan your Pokémon TCG PSA slab barcode or cert ID, fetch the official PSA photo, compare side-by-side or with stacked transparency, and get an instant visual similarity rating.",
};

export const viewport: Viewport = {
  themeColor: "#C81E2B",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900 font-sans">
        {children}
        <UpdateNotice />
      </body>
    </html>
  );
}
