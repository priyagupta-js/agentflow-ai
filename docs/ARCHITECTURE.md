# AgentFlow AI — Architecture & Design Decisions

> Phase 1 output. Source of truth for system design. Update this file whenever a feature, endpoint, model or agent changes (see §12 Change Log).

| Field | Value |
|---|---|
| Status | Phase 4 complete (frontend wired to backend, mock pipeline) |
| Build window | 1 day (~11 focused hours) |
| Target roles | AI Agent Engineer · AI Application Developer · Full-Stack AI Developer · Python Backend (AI) |

---

## 1. Problem & Scope

Support teams spend most of their time triaging tickets, searching docs and drafting replies. AgentFlow automates that with a pipeline of specialized Claude agents, and keeps a **human approval gate** before anything reaches a customer.

| In scope (MVP) | Out of scope (documented as future work) |
|---|---|
| Ticket CRUD + filtering/pagination | Real email/Slack/Zendesk ingestion |
| 4-agent pipeline with execution logs | Sending replies to customers |
| Knowledge base CRUD + full-text search | Multi-tenant orgs, RBAC |
| Human-in-the-loop approve / edit / reject | Auth (stretch goal, ADR-009) |
| Dashboard: tickets, agent activity, metrics (tokens, cost, latency) | Vector embeddings (upgrade path, ADR-004) |

---

## 2. Final Tech Stack

| Layer | Choice | Change vs. original | Why |
|---|---|---|---|
| Frontend framework | Next.js (App Router) + **TypeScript** | TS added | Type safety; expected in industry roles |
| Styling / UI | Tailwind CSS v4 + **shadcn/ui** (Base UI "nova" style) + lucide icons + Geist font | shadcn added | Accessible, production-grade components fast |
| Forms | react-hook-form + zod | Added | Typed validation mirroring backend limits |
| Toasts | sonner | Added | Non-blocking feedback for every mutation |
| Server state | **TanStack Query** | Added | Caching, polling of running pipelines, mutations |
| API contract | **OpenAPI → `openapi-typescript` + `openapi-fetch`** | Added | Fully typed client generated from the backend schema (`npm run gen:api`); no drift |
| Backend | Python 3.12 + FastAPI | — | Async, OpenAPI out of the box |
| Validation | Pydantic v2 + pydantic-settings | settings added | Typed config from `.env` |
| ORM | SQLAlchemy 2.0 (async, typed `Mapped[]`) | async specified | Modern idiom |
| Migrations | **Alembic** | Added | Industry-standard schema versioning |
| Database | SQLite (aiosqlite) + **FTS5** | FTS5 added | Zero-infra; Postgres swap via `DATABASE_URL` |
| LLM | Claude API (`anthropic` Python SDK) | — | Tool use, structured outputs |
| Orchestration | **Custom async pipeline** (no LangChain/LangGraph) | Decided | Transparent, testable, strong interview story |
| Background work | FastAPI `BackgroundTasks` | Added | Pipeline runs off the request path; upgrade path ARQ/Celery |
| Py tooling | **uv**, **Ruff** (lint+format), **pytest** + pytest-asyncio | Added | Fast, modern standard |
| FE tooling | npm, ESLint (+ TanStack Query rules), `tsc` typecheck | Added | Standard; npm chosen over pnpm (2026-11-27), one less tool |
| CI | **GitHub Actions** (lint + test, BE & FE) | Added | Green checks on the repo |
| Containers | Docker Compose | Added (stretch) | One-command run for reviewers |

---

## 3. Architecture

```mermaid
flowchart TB
    subgraph FE["Next.js Frontend (TypeScript)"]
        D[Dashboard & Metrics] --- TL[Ticket List / Create]
        TL --- TD[Ticket Detail + Agent Timeline]
        TD --- AQ[Approval Queue] --- KB[KB Manager]
    end

    FE <-->|REST /api/v1 · JSON · polling| API

    subgraph BE["FastAPI Backend"]
        API[API Routers v1] --> SVC[Service Layer]
        SVC --> REPO[Repositories]
        SVC -->|enqueue 202 Accepted| BG[Background Task Runner]
        BG --> ORCH
        subgraph ORCH["Multi-Agent Orchestrator"]
            A1[1. Classification Agent] --> A2[2. Knowledge Retrieval Agent]
            A2 --> A3[3. Resolution Agent]
            A3 --> A4[4. Quality Review Agent]
            A4 -->|revise ≤1x| A3
        end
        ORCH --> LLM[LLM Client Wrapper<br/>retries · timeouts · token & cost tracking]
        ORCH --> REPO
        A2 -->|search_kb tool| REPO
    end

    LLM <--> CLAUDE[(Claude API)]
    REPO <--> DB[(SQLite<br/>tickets · runs · agent_executions<br/>responses · kb_articles + FTS5)]

    A4 -->|pass| HITL{{Human Approval Gate}}
    A4 -->|escalate| ESC[Escalated to human]
    HITL -->|approve / edit / reject| API
```

### Changes from the original diagram

| # | Change | Reason |
|---|---|---|
| 1 | Backend split into **Routers → Services → Repositories** | Separation of concerns; testable business logic |
| 2 | **Background Task Runner** between API and orchestrator | LLM pipeline takes 10–30 s; API returns `202` immediately |
| 3 | **LLM Client Wrapper** in front of Claude | One place for retries, timeouts, model routing, token/cost accounting |
| 4 | **Review → Resolution feedback loop** (max 1 revision) | Self-correction; a real agentic pattern |
| 5 | **Human Approval Gate** + **Escalation** branch drawn explicitly | Core HITL story; nothing is auto-sent |
| 6 | **KB articles + FTS5** shown as the retrieval agent's tool target | Diagram previously didn't show where the KB lives |
| 7 | API ↔ DB path for plain CRUD (not via orchestrator) | Original implied all DB traffic went through agents |

---

## 4. Agent Design

All agents implement one interface:

```python
class BaseAgent(ABC, Generic[InT, OutT]):
    name: str
    model: str
    prompt_version: str
    async def run(self, input: InT, ctx: RunContext) -> OutT: ...
```

`RunContext` carries `run_id`, the LLM client, the DB session and a logger. Every call is recorded in `agent_executions` (input, output, tokens, latency, model, prompt version, error).

| # | Agent | Model tier | Input | Output (Pydantic) | Technique |
|---|---|---|---|---|---|
| 1 | Classification | Haiku (fast/cheap) | Ticket | `category`, `priority`, `urgency`, `sentiment`, `confidence`, `reasoning` | Forced tool call → structured JSON |
| 2 | Knowledge Retrieval | Haiku | Ticket + classification | `articles[]` with `relevance` + `queries_used[]` | **Agentic tool-use loop**: model calls `search_kb(query)` up to 3×, then selects results |
| 3 | Resolution | Sonnet | Ticket + classification + articles (+ reviewer feedback on revision) | `draft_response`, `resolution_steps[]`, `cited_article_ids[]`, `confidence` | Grounded generation; must cite KB IDs |
| 4 | Quality Review | Sonnet | Everything above | `verdict` (`pass`/`revise`/`escalate`), `scores` (grounding, completeness, tone 1–5), `issues[]` | LLM-as-judge with rubric |

Model, `max_tokens`, temperature and prompt version are set per agent in `config/agents.yaml` — never hard-coded.

**Pipeline modes** (`pipeline.mode` in `agents.yaml`, ADR-012): `mock` runs a deterministic, config-driven pipeline (`config/mock_pipeline.yaml`) that writes real runs, executions and drafts without calling Claude, so the UI can be built first. `live` (Phase 5) runs the Claude agents. Both implement the same `Orchestrator` interface and share `StepRecorder`, which persists every step.

### Orchestration flow & routing rules

| Step | Rule |
|---|---|
| Start | `POST /tickets/{id}/runs` → run row `queued`; one active run per ticket (409 otherwise) |
| After classification | `priority=critical` **and** `sentiment=very_negative` → still drafted, but flagged `escalated` |
| After review | `pass` → response `pending_approval` · `revise` → re-run Resolution once with feedback · 2nd `revise` or `escalate` → ticket `escalated` |
| Any agent error | Retried by LLM wrapper (exp. backoff, 3×); then run `failed`, error stored, ticket `failed` |
| Human | Approve → `approved`/ticket `resolved` · Edit → `final_body` saved + approved · Reject → `rejected`, can re-run |

### Prompt engineering standards
- Prompts stored as versioned files in `agents/prompts/` (`classifier.v1.md`); version saved per execution.
- Ticket text wrapped in `<ticket>` tags and declared as untrusted data (prompt-injection defense).
- Structured output via tool schemas generated from the Pydantic models (`model_json_schema()`), then validated with Pydantic on return.

---

## 5. Data Model

| Table | Key columns |
|---|---|
| `tickets` | `id` (UUID), `subject`, `body`, `customer_name`, `customer_email`, `channel`, `status`, `category`, `priority`, `urgency`, `sentiment`, `created_at`, `updated_at` |
| `pipeline_runs` | `id`, `ticket_id` FK, `status` (queued/running/succeeded/failed), `mode` (mock/live), `started_at`, `finished_at`, `duration_ms`, `total_input_tokens`, `total_output_tokens`, `total_cost_usd`, `error` |
| `agent_executions` | `id`, `run_id` FK, `agent_name`, `step_order`, `attempt`, `status`, `model`, `prompt_version`, `input_json`, `output_json`, `input_tokens`, `output_tokens`, `cost_usd`, `latency_ms`, `error`, `created_at`, `finished_at` |
| `ai_responses` | `id`, `ticket_id` FK, `run_id` FK, `version`, `draft_body`, `final_body`, `confidence`, `qa_verdict`, `qa_scores_json`, `cited_article_ids`, `status` (pending_approval/approved/rejected), `reviewed_by`, `review_note`, `reviewed_at` |
| `kb_articles` | `id` (integer; FTS5 rowid), `title`, `content`, `category`, `tags`, `created_at`, `updated_at` |
| `kb_articles_fts` | FTS5 virtual table over `title`, `content`, `tags`, porter stemming, kept in sync by insert/update/delete triggers (created in the initial Alembic migration) |

IDs are UUIDs except `kb_articles`. Deleting a ticket cascades to its runs, executions and responses (blocked with `409` while a run is active).

**Ticket status machine:** `new → processing → pending_approval → resolved` with side exits `escalated`, `failed`, `rejected → processing` (re-run).

---

## 6. API Design (`/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness, DB check, active pipeline mode |
| POST / GET | `/tickets` | Create · list (filters: `status`, `priority`, `category`, `q`; pagination `limit`/`offset`) |
| GET / PATCH / DELETE | `/tickets/{id}` | Read · partial update · delete (`409` if a run is active) |
| POST | `/tickets/{id}/runs` | Trigger pipeline → `202` + queued run (`409` if one is active, `501` if mode unavailable) |
| GET | `/tickets/{id}/runs` | Run history for a ticket |
| GET | `/runs/{id}` | Run detail with ordered agent executions (poll this while running) |
| GET | `/agent-executions` | Recent executions across runs (filter `agent_name`; paginated) |
| GET | `/tickets/{id}/responses` | AI drafts for a ticket (newest version first) |
| GET | `/responses` | All drafts / approval queue (filter `status=pending_approval`; paginated) |
| GET / PATCH | `/responses/{id}` | Read · edit pending draft (stored as `final_body`, AI draft kept) |
| POST | `/responses/{id}/approve` · `/reject` | HITL decisions (`reviewed_by` required; reject needs `review_note`; `409` if already reviewed) |
| POST / GET | `/kb/articles` | Create · list (filter `category`; paginated) |
| GET / PATCH / DELETE | `/kb/articles/{id}` | Read · update · delete |
| GET | `/kb/search?q=&category=&limit=` | FTS5 BM25 search with highlighted snippets (same function the agent's tool uses) |
| GET | `/metrics/overview` | Ticket counts by status, approval rate, runs, avg latency, tokens, cost |
| GET | `/metrics/agents` | Per-agent executions, failures, avg latency and tokens |

Conventions: plural nouns, Pydantic request/response schemas (`TicketCreate`, `TicketRead`, …), consistent error envelope `{"error": {"code", "message", "details"}}` for every error (validation, 404, 409, 500), paginated envelope `{"items", "total", "limit", "offset"}`. Page size defaults to `DEFAULT_PAGE_SIZE` and is capped by `MAX_PAGE_SIZE`. Interactive docs at `/docs`.

---

## 7. Repository Structure

```
agentflow-ai/
├── backend/
│   ├── app/
│   │   ├── main.py                 # app factory, lifespan (engine), CORS, routers, error handlers
│   │   ├── core/                   # config.py, logging.py, errors.py
│   │   ├── db/                     # base.py, session.py
│   │   ├── models/                 # SQLAlchemy ORM models, enums, field limits
│   │   ├── schemas/                # Pydantic DTOs
│   │   ├── repositories/           # DB access only
│   │   ├── services/               # business logic
│   │   ├── api/deps.py             # DI: session, services, pagination, orchestrator
│   │   ├── api/v1/routes/          # tickets, runs, responses, kb, metrics, health
│   │   ├── llm/                    # client.py, pricing.py, tools.py
│   │   ├── agents/                 # base.py, classifier.py, retriever.py, resolver.py, reviewer.py
│   │   │   └── prompts/            # *.v1.md
│   │   └── orchestrator/           # base.py (interface), factory.py, recorder.py, mock.py
│   ├── config/                     # agents.yaml, pricing.yaml, mock_pipeline.yaml (no secrets)
│   ├── alembic/ + alembic.ini      # async migrations; initial one creates FTS5 table + triggers
│   ├── scripts/seed.py             # idempotent demo data loader (--reset, --with-runs)
│   ├── scripts/seed_data/          # kb_articles.json, tickets.json
│   ├── tests/                      # unit (agents w/ fake LLM), API, repositories
│   ├── pyproject.toml
│   └── Dockerfile
├── frontend/
│   ├── src/app/                    # /, /tickets, /tickets/new, /tickets/[id], /approvals, /kb, /agents, error, not-found
│   ├── src/components/ui/          # shadcn (Base UI nova) primitives
│   ├── src/components/shared/      # badges, icon-button, relative-time, states, confirm-dialog, json-block…
│   ├── src/components/{layout,tickets,kb}/  # sidebar, mobile nav, ticket detail, timeline, response panel, KB
│   ├── src/lib/api/                # schema.d.ts (generated), client.ts, hooks.ts, types.ts
│   ├── src/lib/                    # config.ts, labels.ts (tones), format.ts, limits.ts
│   ├── openapi.json                # exported backend schema (npm run gen:api)
│   └── package.json
├── docs/
│   ├── ARCHITECTURE.md             # this file
│   └── adr/                        # one file per decision (§9)
├── .github/workflows/ci.yml
├── docker-compose.yml              # Phase 6
├── backend/.env.example · frontend/.env.example
├── CLAUDE.md                       # instructions for AI coding assistants
└── README.md                       # pitch, screenshots, quickstart
```

---

## 8. Frontend

### Pages

| Route | Content |
|---|---|
| `/` Dashboard | 6 KPI cards (total, ready for review, escalated, approval rate, avg pipeline time, tokens/cost), status distribution bar (each status links to the filtered list), agent performance, recent tickets, live agent activity |
| `/tickets` | Table with search (debounced) + status/priority/category filters **stored in the URL**, pagination, row → detail; auto-refreshes while any ticket is processing |
| `/tickets/new` | react-hook-form + zod form, live character counter, "Run the AI pipeline after creating" (on by default) |
| `/tickets/[id]` | Breadcrumb + copyable ID, classification badges, customer message, **AI draft panel** (confidence meter, QA score pips, issues callout, cited sources → KB, pencil-to-edit with Ctrl+Enter/Esc, original-vs-edited toggle, approve / reject-with-reason, version switcher, reviewer audit line), **live agent timeline** (polls while running; per-step latency, tokens, model, expandable input/output JSON), run history, delete with confirmation |
| `/approvals` | Pending / Approved / Rejected tabs with counts, one-click approve, reject with required reason |
| `/kb` | BM25 search with highlighted snippets + relevance score, category filter, article cards, view/edit/create dialog, delete with confirmation, deep link `/kb?article=<id>` (used by cited sources) |
| `/agents` | Per-agent stat cards (executions, avg latency, avg tokens, failure rate) and a paginated execution log filterable by agent with an input/output inspector |

### Design system (dark theme)

| Aspect | Decision |
|---|---|
| Palette | Zinc neutral surfaces + **indigo** brand accent (tokens in `globals.css`, `.dark` forced on `<html>`) |
| Semantic tones | One mapping for every status (`lib/labels.ts`): green = done/good, amber = needs attention, orange = escalated, red = failed/critical, indigo = in progress, sky = new/info, zinc = inactive |
| Badges | Tinted background + inset ring + optional status dot; in-progress states pulse |
| Actions | Icon-only buttons always have a tooltip + `aria-label` (pencil = edit, trash = delete, copy, history, expand). Primary action is the only filled button per area |
| Feedback | Skeleton loaders, empty states with a next step, error states with retry, toasts for every mutation, confirm dialog only for irreversible deletes |
| Detail | Relative times with exact timestamp on hover, tabular numbers, copy buttons for IDs/emails/replies/JSON, keyboard shortcuts in the editor, responsive (mobile top bar replaces the sidebar) |
| Reviewer identity | No auth yet (ADR-009): reviewer name is editable in the sidebar (pencil) and kept in localStorage; sent as `reviewed_by` |

### Data layer

`lib/api/client.ts` (typed `openapi-fetch` client, `ApiError` from the error envelope) → `lib/api/hooks.ts` (TanStack Query hooks + central query-key factory). Runs poll at `NEXT_PUBLIC_RUN_POLL_INTERVAL_MS` while queued/running; when a run finishes, the ticket, drafts and metrics queries are invalidated. Client errors (4xx) are not retried.

---

## 9. Architecture Decision Records (summary)

| ADR | Decision | Alternatives rejected | Rationale |
|---|---|---|---|
| 001 | Monorepo (`backend/`, `frontend/`) | Two repos | One link on the resume; shared docs/CI |
| 002 | Custom orchestrator for MVP, modeled as an explicit state graph (nodes + conditional edges) behind an `Orchestrator` interface | LangChain (rejected), LangGraph (deferred; see the decision below), CrewAI (rejected) | 4 steps + 1 loop don't need a framework; full control; LangGraph can be added later as a drop-in implementation |
| 003 | Sequential pipeline + bounded revision loop | Free-form autonomous agents | Deterministic, debuggable, cost-bounded |
| 004 | SQLite FTS5 (BM25) for retrieval | Embeddings + vector DB | No extra infra/API; agent writes its own queries, which offsets keyword-search limits. Upgrade: `sqlite-vec` / pgvector |
| 005 | Tool use for structured outputs, validated by Pydantic | Free-text parsing | Reliable schema compliance |
| 006 | Model tiering (Haiku for classify/retrieve, Sonnet for resolve/review) | One model everywhere | Cost/latency optimization — a talking point |
| 007 | BackgroundTasks + polling | Celery/Redis, WebSockets | Zero infra for MVP; interfaces allow swap |
| 008 | Human approval required for every response | Auto-send above confidence threshold | Safety; realistic for support |
| 009 | Auth deferred | JWT now | Time budget; documented as next step |
| 010 | LLM calls mocked in tests (`FakeLLMClient`) | Live API in CI | Deterministic, free, no secrets in CI |
| 011 | No hard-coded values: secrets/environment settings in `.env`, tunable behavior in `config/*.yaml`, both loaded into typed pydantic-settings | Constants scattered in code | 12-factor; tune agents without code changes (§10a) |
| 012 | Mock orchestrator behind the `Orchestrator` interface, selected by `pipeline.mode` | Build agents before the UI | Unblocks Phase 4 with realistic data; the live pipeline drops in without API or UI changes |
| 013 | shadcn/ui on Base UI ("nova"), forced dark theme, semantic tone map | Radix-based shadcn, MUI, light+dark toggle | Matches the installed shadcn config; one consistent visual language; dark is the product's identity |
| 014 | Typed client generated from OpenAPI (`openapi-fetch`) wrapped in TanStack Query hooks | Hand-written fetch + types, axios | Compile-time errors when the API changes; caching, polling and invalidation in one place |

### Decision: LangChain / LangGraph (2026-11-27)

| Option | MVP? | Verdict |
|---|---|---|
| LangChain | No | Rejected. Wraps the Anthropic SDK with abstractions we don't need; harder to debug |
| LangGraph | Not required | Deferred to post-MVP. Our orchestrator uses the same concepts (state, nodes, conditional edges), so swapping in LangGraph's `StateGraph` later is a contained change |
| Custom state-graph orchestrator | Yes | Chosen |

---

## 10. Non-Functional Requirements

| Concern | Approach |
|---|---|
| Reliability | SDK retries + exponential backoff, per-call timeout, run-level failure capture |
| Observability | Structured JSON logs with `run_id`/`ticket_id`; every agent call persisted with tokens, latency, cost |
| Cost control | Model tiering, `max_tokens` caps, max 3 retrieval tool calls, max 1 revision |
| Security | Secrets only in `.env` (`.env.example` committed), CORS allowlist, Pydantic input validation, prompt-injection delimiting |
| Testability | Repositories/services injected via FastAPI `Depends`; LLM client is an interface |
| Portability | `DATABASE_URL` switch to Postgres; Docker Compose |

---

## 10a. Configuration Policy (ADR-011)

**Rule:** no literals for anything that could change between environments or be tuned. Code reads only from the typed `Settings` object.

| Source | Holds | Examples |
|---|---|---|
| `.env` (git-ignored; `.env.example` committed) | Secrets, environment-specific values, API behavior, and paths to the YAML files | `ANTHROPIC_API_KEY`, `DATABASE_URL`, `DB_ECHO`, `CORS_ORIGINS`, `LOG_LEVEL`, `APP_ENV`, `DEFAULT_PAGE_SIZE`, `MAX_PAGE_SIZE`, `KB_SNIPPET_*`, `KB_MIN_TOKEN_LENGTH`, `*_CONFIG_PATH`, `SEED_DATA_DIR` |
| `backend/config/agents.yaml` (committed) | Agent and pipeline behavior | Model per agent, `max_tokens`, `temperature`, prompt version, retry count/backoff, timeouts, max retrieval tool calls, max revisions, confidence/escalation thresholds |
| `backend/config/pricing.yaml` | Price per 1M input/output tokens for each model | Used for cost tracking |
| `backend/config/mock_pipeline.yaml` | Mock pipeline heuristics | Step delay, keyword rules for category/priority/sentiment, escalation rule, response template |
| `backend/scripts/seed_data/*.json` | Demo data | KB articles, tickets |
| `frontend/.env.local` (read only via `src/lib/config.ts`) | Frontend runtime settings | `NEXT_PUBLIC_API_URL` (backend origin), poll intervals (run/metrics/health), page size, search debounce, recent-activity limit, KB highlight markers, default reviewer name |

| Mechanism | Detail |
|---|---|
| Loading | `pydantic-settings` `Settings` loads `.env` and merges the YAML; any YAML key can be overridden by env (`AGENTS__RESOLVER__MODEL=...`) |
| Validation | App fails fast at startup on missing/invalid config |
| Access | Injected via `Depends(get_settings)` (cached); agents receive their own `AgentConfig` slice |
| Stays in code (by design) | Domain enums (`models/enums.py`), field-length limits (`models/limits.py`), DB schema, API paths, HTTP status codes. These are contracts, not configuration |

---

## 11. Build Plan (1 day)

| Phase | Deliverable | Est. |
|---|---|---|
| 1 | Architecture + this doc | 0.5 h ✅ |
| 2 | Repo scaffold, tooling, CLAUDE.md, ARCHITECTURE.md, ADRs, CI, push to GitHub | 1 h ✅ |
| 3 | DB models, Alembic, repositories, services, all CRUD endpoints, seed data, tests. **Includes a mock pipeline** that writes realistic runs/executions so Phase 4 has data | 2 h ✅ |
| 4 | Next.js app, shadcn/ui, generated API types, all pages wired to backend | 3 h ✅ |
| 5 | LLM wrapper, 4 real agents, orchestrator, review loop, cost tracking, agent tests (plan presented before coding) | 3 h |
| 6 | Polish: README with screenshots/GIF, Docker Compose, demo seed, final doc update | 1 h |

---

## 12. Change Log

| Date | Version | Change |
|---|---|---|
| 2026-11-27 | 0.1 | Initial architecture (Phase 1) |
| 2026-11-27 | 0.2 | LangChain/LangGraph decision recorded; configuration policy (ADR-011, §10a) |
| 2026-11-27 | 0.3 | Phase 2 scaffold: per-app `.env.example`, typed `Settings` (env + YAML), frontend `config.ts`, CI workflow |
| 2026-11-27 | 0.4 | Frontend package manager switched to npm (`package-lock.json`); CI uses `npm ci` |
| 2026-11-27 | 0.5 | Phase 3: DB models + Alembic (FTS5), repositories/services, all v1 endpoints, error envelope, JSON logging, mock orchestrator (ADR-012), seed data, 45 tests. Added `/responses`, `/agent-executions`, `/metrics/agents`; runs gained `mode`, `duration_ms` |
| 2026-11-27 | 0.6 | Phase 4: dark-theme Next.js UI (7 pages), typed OpenAPI client + TanStack Query hooks, live pipeline timeline, HITL review panel, KB search UI, design system (§8), ADR-013/014. Frontend env renamed `NEXT_PUBLIC_API_BASE_URL` → `NEXT_PUBLIC_API_URL` (origin); added `scripts/export_openapi.py` |
