"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { PageHeader } from "@/components/shared/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, unwrap } from "@/lib/api/client";
import { useCreateTicket } from "@/lib/api/hooks";
import type { TicketChannel } from "@/lib/api/types";
import { channelLabel, channels } from "@/lib/labels";
import { limits } from "@/lib/limits";
import { cn } from "@/lib/utils";

const schema = z.object({
  subject: z.string().trim().min(1, "Subject is required").max(limits.subjectMax),
  customer_name: z.string().trim().min(1, "Customer name is required").max(limits.nameMax),
  customer_email: z.email("Enter a valid email address"),
  channel: z.enum(channels as [TicketChannel, ...TicketChannel[]]),
  body: z.string().trim().min(1, "Message is required").max(limits.bodyMax),
  runPipeline: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

export function NewTicketForm() {
  const router = useRouter();
  const createTicket = useCreateTicket();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      subject: "",
      customer_name: "",
      customer_email: "",
      channel: "email",
      body: "",
      runPipeline: true,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const bodyLength = useWatch({ control: form.control, name: "body" }).length;

  async function onSubmit({ runPipeline, ...values }: FormValues) {
    try {
      const ticket = await createTicket.mutateAsync(values);
      if (runPipeline) {
        await unwrap(
          api.POST("/api/v1/tickets/{ticket_id}/runs", { params: { path: { ticket_id: ticket.id } } }),
        );
      }
      toast.success("Ticket created", {
        description: runPipeline ? "AI agents are drafting a reply." : undefined,
      });
      router.push(`/tickets/${ticket.id}`);
    } catch (error) {
      toast.error("Couldn't create ticket", { description: errorMessage(error) });
    }
  }

  const channelItems = channels.map((c) => ({ value: c, label: channelLabel[c] }));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        eyebrow={
          <Link href="/tickets" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs">
            <ArrowLeft className="size-3" /> Tickets
          </Link>
        }
        title="New ticket"
        description="Log a customer request. The AI pipeline can draft a reply for review right away."
      />

      <Card>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={!!errors.subject}>
                <FieldLabel htmlFor="subject">Subject</FieldLabel>
                <Input id="subject" placeholder="e.g. Charged twice this month" aria-invalid={!!errors.subject} {...form.register("subject")} />
                <FieldError errors={[errors.subject]} />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={!!errors.customer_name}>
                  <FieldLabel htmlFor="customer_name">Customer name</FieldLabel>
                  <Input id="customer_name" autoComplete="off" aria-invalid={!!errors.customer_name} {...form.register("customer_name")} />
                  <FieldError errors={[errors.customer_name]} />
                </Field>
                <Field data-invalid={!!errors.customer_email}>
                  <FieldLabel htmlFor="customer_email">Customer email</FieldLabel>
                  <Input id="customer_email" type="email" autoComplete="off" aria-invalid={!!errors.customer_email} {...form.register("customer_email")} />
                  <FieldError errors={[errors.customer_email]} />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="channel">Channel</FieldLabel>
                <Controller
                  control={form.control}
                  name="channel"
                  render={({ field }) => (
                    <Select items={channelItems} value={field.value} onValueChange={(v) => field.onChange(v)}>
                      <SelectTrigger id="channel" className="w-full sm:w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {channelItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field data-invalid={!!errors.body}>
                <div className="flex items-baseline justify-between">
                  <FieldLabel htmlFor="body">Message</FieldLabel>
                  <span className={cn("tabular text-xs", bodyLength > limits.bodyMax ? "text-destructive" : "text-muted-foreground")}>
                    {bodyLength.toLocaleString()} / {limits.bodyMax.toLocaleString()}
                  </span>
                </div>
                <Textarea id="body" rows={7} placeholder="Paste the customer's message…" aria-invalid={!!errors.body} {...form.register("body")} />
                <FieldError errors={[errors.body]} />
              </Field>

              <Field orientation="horizontal" className="rounded-lg bg-indigo-500/[0.06] p-3 ring-1 ring-indigo-400/15">
                <input
                  id="runPipeline"
                  type="checkbox"
                  className="mt-0.5 size-4 accent-indigo-500"
                  {...form.register("runPipeline")}
                />
                <div className="space-y-0.5">
                  <FieldLabel htmlFor="runPipeline" className="flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-indigo-300" />
                    Run the AI pipeline after creating
                  </FieldLabel>
                  <FieldDescription>Classify, search the knowledge base and draft a reply for approval.</FieldDescription>
                </div>
              </Field>
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-4 justify-end gap-2 border-t border-white/5 py-3">
            <Link href="/tickets" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Cancel
            </Link>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting && <Spinner data-icon="inline-start" />}
              Create ticket
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
