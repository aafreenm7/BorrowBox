import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BorrowBoxProvider } from "@/context/BorrowBoxContext";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

const plusJakartaSans = localFont({
  src: "./fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BorrowBox — Campus Study Gear Exchange",
  description:
    "Student campus gear borrowing, lending, and marketplace foundation prototype.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-surface text-on-surface font-sans">
        <BorrowBoxProvider>
          <AppShell>{children}</AppShell>
        </BorrowBoxProvider>
      </body>
    </html>
  );
}
