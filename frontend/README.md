# AgentFlow AI — Frontend

Next.js (App Router) dashboard for the multi-agent support pipeline. Dark theme, shadcn/ui (Base UI), TanStack Query, typed API client generated from the backend's OpenAPI schema. See [ARCHITECTURE.md §8](../docs/ARCHITECTURE.md#8-frontend).

```bash
cp .env.example .env.local     # backend origin, poll intervals, UI settings
npm ci
npm run dev                    # http://localhost:3000 (backend must run on NEXT_PUBLIC_API_URL)

npm run lint
npm run typecheck
npm run build
npm run gen:api                # re-export backend OpenAPI + regenerate src/lib/api/schema.d.ts
```

| Path | Purpose |
|---|---|
| `src/app/` | Routes: dashboard, tickets, ticket detail, new ticket, approvals, knowledge base, agents |
| `src/components/ui/` | shadcn primitives (`npx shadcn@latest add <component>`) |
| `src/components/shared/` | Badges, icon buttons with tooltips, relative time, empty/error states, dialogs |
| `src/lib/api/` | Generated schema, typed client, React Query hooks |
| `src/lib/config.ts` | The only place that reads `NEXT_PUBLIC_*` env vars |
| `src/lib/labels.ts` | Labels and semantic color tones for every status |
