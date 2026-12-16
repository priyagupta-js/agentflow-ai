import { Geist, Geist_Mono } from "next/font/google";

import { Providers } from "@/components/providers";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata = {
  title: { default: "AgentFlow AI", template: "%s · AgentFlow AI" },
  description: "Multi-agent customer support with human-in-the-loop review",
};

export default function RootLayout({ children }) {
  return (
    // "dark" is also set here so the first paint is dark (no white flash).
    // suppressHydrationWarning: next-themes edits <html> before React loads.
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="bg-background text-foreground min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
