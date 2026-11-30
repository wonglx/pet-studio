import type { Metadata, Viewport } from "next"
import { Inter, Noto_Sans_SC } from "next/font/google"

import { PressFeedback } from "@/components/layout/press-feedback"

import "./globals.css"

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
})

// Fallback for Chinese customer / pet names. Not preloaded because it is large;
// the browser only downloads the characters it needs.
const notoSansSC = Noto_Sans_SC({
  variable: "--font-noto-sc",
  weight: ["400", "500", "700"],
  display: "swap",
  preload: false,
})

export const metadata: Metadata = {
  title: "Joey's Pet Studio",
  description: "Bookings, pet hotel, customers and checkout for Joey's Pet Studio.",
  applicationName: "Joey's Pet Studio",
  // "Add to Home Screen" on iPad: open full screen, like a normal app.
  appleWebApp: {
    capable: true,
    title: "Pet Studio",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF9E5",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${notoSansSC.variable} h-full`}>
      <body className="min-h-full">
        <PressFeedback />
        {children}
      </body>
    </html>
  )
}
