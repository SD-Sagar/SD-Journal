import {
  Caveat,
  Geist,
  Geist_Mono,
  Lora,
  Playfair_Display,
} from "next/font/google";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const loraSerif = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const caveatHand = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "SD-Journal — Personal Journal, Notes & Bookmarks",
  description:
    "A personal productivity sanctuary for sticky notes, daily journaling with sentence-level photo memories, and organized bookmarks.",
  applicationName: "SD-Journal",
  icons: {
    icon: [
      { url: "/Neon%20SD-Journal%20Emblem.png", type: "image/png", sizes: "1254x1254" },
    ],
    shortcut: ["/Neon%20SD-Journal%20Emblem.png"],
    apple: [
      { url: "/Neon%20SD-Journal%20Emblem.png", type: "image/png", sizes: "1254x1254" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "SD-Journal",
    statusBarStyle: "black-translucent",
  },
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#040812" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${loraSerif.variable} ${caveatHand.variable} ${playfairDisplay.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <TooltipProvider delayDuration={250}>
            {children}
            <Toaster richColors position="bottom-right" />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
