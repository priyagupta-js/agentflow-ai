"use client";

import { ThemeProvider } from "next-themes";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

/** App-wide wrappers: dark theme, tooltips, toast notifications. */
export function Providers({ children }) {
  return (
    // forcedTheme="dark": the app is dark-only; next-themes adds class="dark" to <html>
    <ThemeProvider attribute="class" forcedTheme="dark" disableTransitionOnChange>
      <TooltipProvider delay={300}>
        {children}
        <Toaster position="bottom-right" closeButton />
      </TooltipProvider>
    </ThemeProvider>
  );
}
