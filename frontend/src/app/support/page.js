"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { submitTicket } from "@/lib/api";
import { limits } from "@/lib/limits";

const EMPTY = { customer_name: "", customer_email: "", subject: "", message: "" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // quick check; the backend does the real validation
const MESSAGE_MIN = 10;

function validate(form) {
  const errors = {};
  if (!form.customer_name.trim()) errors.customer_name = "Please enter your name.";
  if (!EMAIL_RE.test(form.customer_email.trim())) errors.customer_email = "Enter a valid email address.";
  if (!form.subject.trim()) errors.subject = "Add a short subject.";
  if (form.message.trim().length < MESSAGE_MIN) errors.message = `Tell us a bit more (at least ${MESSAGE_MIN} characters).`;
  return errors;
}

export default function SupportPage() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined })); // clear as they fix it
  };

  async function onSubmit(event) {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
      const ticket = await submitTicket(body);
      router.push(`/support/tickets/${ticket.id}?new=1`);
    } catch (error) {
      toast.error("Couldn't send your request", { description: error.message });
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">How can we help?</h1>
        <p className="text-muted-foreground text-sm">
          Describe the problem and we&apos;ll get back to you. You&apos;ll get a private link to follow your request.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New support request</CardTitle>
          <CardDescription>All fields are required.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="name"
                label="Your name"
                value={form.customer_name}
                onChange={set("customer_name")}
                error={errors.customer_name}
                max={limits.nameMax}
                autoComplete="name"
                placeholder="Jane Doe"
              />
              <TextField
                id="email"
                label="Email"
                type="email"
                value={form.customer_email}
                onChange={set("customer_email")}
                error={errors.customer_email}
                autoComplete="email"
                placeholder="jane@example.com"
              />
            </div>
            <TextField
              id="subject"
              label="Subject"
              value={form.subject}
              onChange={set("subject")}
              error={errors.subject}
              max={limits.subjectMax}
              placeholder="e.g. I was charged twice this month"
            />
            <TextField
              id="message"
              label="Message"
              multiline
              value={form.message}
              onChange={set("message")}
              error={errors.message}
              max={limits.textMax}
              hint="Include order numbers, error messages or steps you already tried."
              className="[&_textarea]:min-h-40"
              placeholder="What happened, and what did you expect?"
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                {submitting ? <Spinner data-icon="inline-start" /> : <Send data-icon="inline-start" />}
                {submitting ? "Sending…" : "Send request"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
