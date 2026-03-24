import type { Metadata } from "next";
import { DM_Sans, DM_Serif_Display } from "next/font/google";
import SideNav from "@/components/navigation/SideNav";
import BottomNav from "@/components/navigation/BottomNav";
import PageTransition from "@/components/animations/PageTransition";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const dmSerif = DM_Serif_Display({
  variable: "--font-dm-serif",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "NestPad",
  description: "A warm, couple-first collaborative space.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${dmSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground transition-colors duration-500">
        <div className="min-h-[100dvh] flex lg:flex-row">
          {/* Desktop navigation */}
          <SideNav />
          {/* Main column */}
          <div className="flex-1 flex flex-col min-w-0">
            <main className="flex-1 pb-[84px] lg:pb-0 overflow-x-hidden">
              <PageTransition>{children}</PageTransition>
            </main>
          </div>
          {/* Mobile navigation */}
          <BottomNav />
        </div>
      </body>
    </html>
  );
}

