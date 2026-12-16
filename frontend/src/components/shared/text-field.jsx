"use client";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Label + input/textarea + character counter + error message, wired for accessibility
 * (aria-invalid, aria-describedby). `multiline` switches to a textarea.
 */
export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  max,
  multiline,
  showCount = multiline,
  className,
  ...props
}) {
  const Control = multiline ? Textarea : Input;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const nearLimit = max && value.length > max * 0.9;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <div className="flex items-baseline justify-between gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {showCount && max && (
          <span className={cn("tabular text-[11px]", nearLimit ? "text-amber-400" : "text-muted-foreground")}>
            {value.length.toLocaleString()} / {max.toLocaleString()}
          </span>
        )}
      </div>
      <Control
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={max}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...props}
      />
      {hint && !error && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}
