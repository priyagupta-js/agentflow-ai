import { ArrowRight, Bot, LayoutDashboard, LifeBuoy, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/dashboard/logo";
import { Button } from "@/components/ui/button";

const STEPS = [
  { icon: Sparkles, title: "Classify", text: "Category, priority and sentiment for every new ticket." },
  { icon: Bot, title: "Draft", text: "Agents search the help center and write a grounded reply." },
  { icon: ShieldCheck, title: "Approve", text: "A support agent reviews, edits and sends. Nothing goes out unchecked." },
];

/** Entry page: pick a side — customer portal or support dashboard. */
export default function Home() {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden">
      {/* soft indigo glow behind the hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-96 max-w-3xl rounded-full bg-indigo-600/20 blur-3xl"
      />

      <header className="relative mx-auto flex h-16 w-full max-w-5xl items-center px-6">
        <Logo />
      </header>

      <main className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <span className="text-muted-foreground mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs">
          <span className="size-1.5 rounded-full bg-indigo-400" />
          Multi-agent support · human in the loop
        </span>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Support replies drafted by AI, <span className="text-indigo-400">approved by people</span>
        </h1>
        <p className="text-muted-foreground mt-4 max-w-xl text-base text-pretty">
          Customers send a question. A pipeline of agents classifies it, finds the right help articles and drafts an
          answer. Your team reviews every reply before it&apos;s sent.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" render={<Link href="/support" />} nativeButton={false}>
            <LifeBuoy data-icon="inline-start" />
            Contact support
          </Button>
          <Button size="lg" variant="outline" render={<Link href="/dashboard" />} nativeButton={false}>
            <LayoutDashboard data-icon="inline-start" />
            Open dashboard
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>

        <ol className="mt-16 grid w-full gap-3 text-left sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="bg-card/60 rounded-xl p-5 ring-1 ring-white/[0.06]">
              <div className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-300 ring-1 ring-indigo-400/20">
                  <Icon className="size-4" />
                </span>
                <span className="text-muted-foreground tabular text-xs">0{i + 1}</span>
              </div>
              <h2 className="mt-4 text-sm font-medium">{title}</h2>
              <p className="text-muted-foreground mt-1 text-sm">{text}</p>
            </li>
          ))}
        </ol>
      </main>

      <footer className="text-muted-foreground relative py-6 text-center text-xs">AgentFlow AI · learning project</footer>
    </div>
  );
}
