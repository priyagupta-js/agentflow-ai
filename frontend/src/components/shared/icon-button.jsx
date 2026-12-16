"use client";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Icon-only button. Always has a tooltip and an aria-label, because an icon
 * alone doesn't tell screen-reader users (or new users) what it does.
 */
export function IconButton({ icon: Icon, label, size = "icon-sm", variant = "ghost", ...props }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant={variant} size={size} aria-label={label} {...props} />}>
        <Icon />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
