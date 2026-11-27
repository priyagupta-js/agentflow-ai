"use client";

import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type ButtonProps = React.ComponentProps<typeof Button>;

interface IconButtonProps extends Omit<ButtonProps, "children" | "size"> {
  icon: LucideIcon;
  /** Accessible name and tooltip text (icon-only buttons always get both). */
  label: string;
  size?: "icon" | "icon-sm" | "icon-xs" | "icon-lg";
  shortcut?: string;
}

export function IconButton({
  icon: Icon,
  label,
  size = "icon-sm",
  variant = "ghost",
  shortcut,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant={variant} size={size} aria-label={label} {...props} />}
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut && <span className="text-muted-foreground ml-1.5">{shortcut}</span>}
      </TooltipContent>
    </Tooltip>
  );
}
