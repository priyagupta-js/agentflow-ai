"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FilterSelectProps<T extends string> {
  /** Shown when nothing is selected, e.g. "All statuses". */
  allLabel: string;
  value: T | undefined;
  options: { value: T; label: string }[];
  onChange: (value: T | undefined) => void;
  ariaLabel: string;
  className?: string;
}

export function FilterSelect<T extends string>({
  allLabel,
  value,
  options,
  onChange,
  ariaLabel,
  className,
}: FilterSelectProps<T>) {
  const items = [{ value: null, label: allLabel }, ...options];
  return (
    <Select
      items={items}
      value={value ?? null}
      onValueChange={(next) => onChange((next as T | null) ?? undefined)}
    >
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
