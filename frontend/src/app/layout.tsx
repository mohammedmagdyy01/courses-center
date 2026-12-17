import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PlatformNavigation } from "@/components/platform-navigation";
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
  title: "Courses Center",
  description: "Learning platform for courses, payments, progress tracking, and notifications.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground antialiased">
        <div className="platform-canvas">
          <PlatformNavigation>{children}</PlatformNavigation>
        </div>
      </body>
    </html>
  );
}
