import type { Metadata } from "next";
import "./globals.css";
import NativeAppSetup from "@/components/NativeAppSetup";

export const metadata: Metadata = {
  title: "Kinyo",
  description: "Your own online store, without the monthly bill in dollars.",
  applicationName: "Kinyo",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Kinyo",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: browser extensions (Grammarly, colour pickers, password managers) add
    // attributes to <html>/<body> before React loads. This only ignores attribute diffs on these two tags.
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <NativeAppSetup />
        {children}
        
      </body>
    </html>
  );
}
