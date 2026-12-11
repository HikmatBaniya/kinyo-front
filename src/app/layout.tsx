import type { Metadata } from "next";
import { Bricolage_Grotesque, Fraunces, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const head = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-head", axes: ["opsz"] });
const serif = Fraunces({ subsets: ["latin"], variable: "--font-serif" });
const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = { title: "Kinyo", description: "Your own online store, without the monthly bill in dollars." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: browser extensions (Grammarly, colour pickers, password managers) add
    // attributes to <html>/<body> before React loads. This only ignores attribute diffs on these two tags.
    <html lang="en" className={`${head.variable} ${body.variable} ${serif.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>{children}</body>
    </html>
  );
}
