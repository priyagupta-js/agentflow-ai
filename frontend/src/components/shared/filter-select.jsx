"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Dropdown filter with an "All …" option. `value` undefined = no filter. */
export function FilterSelect({ allLabel, value, options, onChange, ariaLabel, className }) {
  const items = [{ value: null, label: allLabel }, ...options];
  return (
    <Select items={items} value={value ?? null} onValueChange={(next) => onChange(next ?? undefined)}>
      <SelectTrigger size="sm" aria-label={ariaLabel} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value ?? "__all"} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
