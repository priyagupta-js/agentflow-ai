"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { IconButton } from "./icon-button";

const RESET_MS = 1500;

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), RESET_MS);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  return (
    <IconButton
      icon={copied ? Check : Copy}
      label={copied ? "Copied" : label}
      size="icon-xs"
      onClick={copy}
      className={copied ? "text-emerald-400" : "text-muted-foreground"}
    />
  );
}
