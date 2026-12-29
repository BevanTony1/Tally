import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { themeScript } from "@/app/lib/theme";
import "./globals.css";
import { cn } from "@/lib/utils";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tally",
  description: "My project application",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script can add data-theme before React loads
    <html lang="en" className={cn("h-full", "antialiased", geistMono.variable, "font-sans", inter.variable)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }}/>
      </head>
      <body className="min-h-full flex flex-col">
            <main className="flex-1">
              {children}
            </main>
        </body>
    </html>
  );
}
