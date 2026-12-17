# AgentFlow AI — Architecture (v2)

> Source of truth for the design. Update it whenever a feature, endpoint, table or agent changes, and add a row to the **Change Log** (§13).

| Field | Value |
|---|---|
| Version | 2.0 — rebuilt from scratch for learning |
| Status | Phase 5 in progress — 5.1 done (run/step tables, per-agent models, mock mode, eval set) |
| Time box | 2 days |
| Goal | Learn AI agents, multi-agent pipelines, embeddings, vector DB and RAG, and ship a resume-ready project |

---

## 1. Problem & Users

Support teams answer the same kinds of questions every day. For each ticket someone reads it, decides what it is, searches the help docs and writes a reply. AgentFlow lets AI agents do that work and leaves the final decision to a human.

| Role | Uses | Can do |
|---|---|---|
| **Customer** | Customer portal (`/support`) | Submit a request, then check its status and read the reply once it's sent |
| **Support agent** | Dashboard (`/dashboard`) | See tickets, watch the agents work, edit / approve & send / reject replies, manage help articles |

No login in v2: the customer's status link uses the ticket's UUID (hard to guess). Real auth is a later phase.

### Manual work it removes

| Today (manual) | With AgentFlow |
|---|---|
| Read each ticket and decide type and urgency (triage) | Classifier agent, instantly |
| Search help docs for the right policy or steps | Retriever agent + vector search, sources shown |
| Write the reply from scratch | Resolver agent drafts it from the articles |
| Stay consistent with policy | Replies are grounded in the knowledge base |
| Notice angry or urgent tickets | Flagged by Classifier and Reviewer |

---

## 2. End-to-End Flow

### A. Indexing (when articles are seeded, created, edited or deleted)

| # | Step | Terms |
|---|---|---|
| 1 | Read the article from SQLite (`kb_articles`: title, content, category, tags) | source of truth |
| 2 | Build the text `title + content` | chunk = the whole article (decision P5-1) |
| 3 | Embedding model turns the text into a vector | embedding, `input_type="passage"` |
| 4 | Upsert into Chroma: id = article id, vector, text, metadata `{category, title}` | vector store, metadata, upsert |

### B. Query (once per ticket)

| # | Step | Who | Terms |
|---|---|---|---|
| 1 | Customer submits; ticket saved (`new`); a `pipeline_run` starts as a BackgroundTask → ticket `processing` | Code | pipeline_run, agent_steps |
| 2 | **Classifier** → category, priority, sentiment (saved on the ticket) | LLM | structured JSON, Pydantic validation |
| 3 | **Retriever** rewrites the ticket into a short search query | LLM | query rewriting |
| 4 | Embed the query | Embedding model | `input_type="query"` |
| 5 | Chroma returns the `RETRIEVAL_CANDIDATE_K` nearest articles, filtered by category (no filter if too few) | Vector DB | cosine similarity, metadata filter |
| 6 | **Reranker** re-scores the candidates and keeps the best `RETRIEVAL_TOP_K` (from 5.8; before that, top-k comes straight from step 5) | Rerank model | two-stage retrieval |
| 7 | Drop articles below `RETRIEVAL_MIN_SCORE`; none left → **escalate**, skip writing | Code | relevance threshold, guard |
| 8 | **Resolver** drafts the reply from those articles only → `reply`, `cited_article_ids`, `confidence` | LLM | grounded generation (RAG) |
| 9 | Check cited ids ⊆ provided ids, and `confidence ≥ RESOLVER_MIN_CONFIDENCE` | Code | citation check, hallucination guard |
| 10 | **Reviewer** (different model family) checks grounding, tone, completeness → `pass` / `escalate` + issues | LLM | LLM-as-judge |
| 11 | Save the draft (`source=ai`). Ticket → `pending_review`, or `escalated` if the Reviewer flagged it, confidence was low, or the ticket is angry + critical | Code | escalation rules |
| 12 | Human edits / approves & sends / rejects; the customer sees the sent **reply** | Person | human-in-the-loop |

Any step that errors (invalid JSON after one repair retry, API down) marks the run `failed` with the error; the ticket can still be answered by hand. Every step is logged to `agent_steps`, and the dashboard **polls** the run to show it live (decision 4B).

**Rule of thumb:** the LLM decides the *content*; code decides the *flow* and the *safety rules*.

---

## 3. Agents

All agents share one shape: **input → prompt → LLM call → JSON output → validated by a Pydantic model**. Every step is logged to `agent_steps`.

| # | Agent | Job | Input | Output (JSON) | Concept you learn |
|---|---|---|---|---|---|
| 1 | **Classifier** | Triage | Ticket subject + message | `category`, `priority`, `sentiment`, `reasoning` | Prompting for structured output, validation |
| 2 | **Retriever** | Find help articles | Ticket + classification | `search_query`, `articles[]` (id, title, score) | Query rewriting, embeddings, vector search, metadata filters |
| 3 | **Resolver** | Draft the reply | Ticket + articles | `reply`, `cited_article_ids[]`, `confidence` | RAG / grounded generation, citations |
| 4 | **Reviewer** | Quality gate | Ticket + articles + draft | `verdict` (pass/escalate), `issues[]`, `scores` | LLM-as-judge, independent review |

### Classification values

| Field | Values |
|---|---|
| category | billing · account · shipping · technical · product · other |
| priority | low · medium · high · critical |
| sentiment | positive · neutral · negative · angry |

### Why 4 agents instead of 1

| Reason | Explanation |
|---|---|
| Focus | One job per prompt = higher accuracy, easier prompts |
| Order | Retrieval must happen *between* understanding the ticket and writing the reply |
| Independent check | A separate reviewer is stricter than a model grading its own answer |
| Debuggability | Each step is visible in the UI; you see exactly where it went wrong |
| Control | Can stop or escalate early (e.g. angry + critical) |
| Trade-off | 4 LLM calls + embeddings per ticket → slower and uses more free credits |

### Autonomy

| Term | v2 |
|---|---|
| Agentic **workflow** (code decides the order of steps) | ✅ The orchestrator runs 1 → 2 → 3 → 4 |
| Autonomous agent (LLM decides its own steps) | Partly: the Retriever decides its own search query |
| Autonomy level | **L2 — human-in-the-loop**: AI does the work, a human approves every reply |

### Models per agent

| Agent | Model (`.env`) | Why | Temperature | Thinking | Compare against (5.3–5.6 evals) |
|---|---|---|---|---|---|
| Classifier | `nvidia/nemotron-3.5-lightning-30b-a3b` | Easy task (pick from fixed lists) → small, fast MoE (3B active) | 0 | off | `nvidia/nemotron-3.5-bolt-e4b` (smaller) |
| Retriever (query rewrite) | `nvidia/nemotron-3.5-lightning-30b-a3b` | Short, easy rewrite | 0 | off | — |
| Resolver | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Hardest task (grounded writing) → strongest model; already verified on this key | ~0.3 | off | `nvidia/nemotron-3-ultra-550b-a55b` |
| Reviewer | `minimaxai/minimax-m3.1-flash` | **Different family** from the Resolver, so it isn't lenient on its own style of answer; fastest non-NVIDIA model that passed (~1 s) | 0 | off | `moonshotai/kimi-k3.1-pro` (stronger but ~19 s), `qwen/qwen4-35b-a3b`; MiniMax with thinking on |
| Embeddings | `nvidia/nemotron-3.5-embed-1b` | Already verified (2048-dim) | — | — | `nvidia/nemotron-3.5-embed-8b` |
| Reranker (5.8) | `nvidia/llama-nemotron-rerank-1b-v2` (to confirm: rerankers use a separate NVIDIA API, not in `/v1/models`) | Re-orders search candidates | — | — | without reranker (recall@3) |

How a model is chosen: task difficulty → JSON reliability (valid JSON out of 10 runs) → accuracy on the eval set → latency → independence (Reviewer ≠ Resolver family) → currently a Free Endpoint. Credits are ~1 per call whatever the model size, so bigger models cost time, not credits. NVIDIA retires models often: `scripts/check_models.py` pings every configured model before relying on it (`--list` shows what the key can access, `--try` tests candidates). All models above were verified with `check_models` on 2026-12-17.

### Prompt conventions

| Rule | Why |
|---|---|
| Customer text inside `<ticket> … </ticket>`; system prompt says to treat it as data | Prompt-injection defence (eval ticket e12) |
| Articles inside `<article id="N"> … </article>` | Resolver cites ids; code checks them |
| Agents answer with one JSON object, validated by a Pydantic model; one repair retry on invalid JSON | Structured output without relying on a model-specific JSON mode |

---

## 4. Architecture

```mermaid
flowchart TB
    subgraph FE["Next.js (JavaScript) + Tailwind + shadcn/ui"]
        CP["Customer portal<br/>/support"]
        DB["Support dashboard<br/>/dashboard"]
    end

    FE <-->|REST · JSON · polling| API

    subgraph BE["FastAPI (Python)"]
        API["Routes"] --> SVC["Services"]
        SVC -->|BackgroundTasks| ORCH
        subgraph ORCH["Orchestrator (custom, no LangChain)"]
            A1["1 Classifier"] --> A2["2 Retriever"] --> A3["3 Resolver"] --> A4["4 Reviewer"]
        end
        ORCH --> LLM["LLM client<br/>(openai SDK → NVIDIA)"]
    end

    LLM <--> NV[("NVIDIA API<br/>chat + embeddings")]
    A2 <--> CH[("ChromaDB<br/>help-article vectors")]
    SVC <--> SQL[("SQLite via SQLAlchemy<br/>tickets · runs · steps · replies")]
```

| Layer | Responsibility |
|---|---|
| Routes | HTTP only: parse request, return response |
| Services | Business logic (create ticket, start run, approve reply) |
| Orchestrator | Runs agents in order, saves each step, sets final status |
| Agents | One prompt + one LLM call + validated output each |
| LLM client | The only place that talks to NVIDIA (chat, embeddings, retries on 429) |

---

## 5. Tech Stack & Decisions

| Area | Choice | Decision |
|---|---|---|
| Frontend | Next.js (App Router) **JavaScript**, Tailwind CSS, **shadcn/ui**, lucide icons | 3B |
| Backend | Python, FastAPI, Pydantic | — |
| Python tooling | **uv** (env + dependencies) | 2B |
| Relational data | **SQLite + SQLAlchemy**, tables created on startup (no migration tool) | 1A |
| Vector DB | **ChromaDB** (local, persistent) | — |
| LLM + embeddings | **NVIDIA API** (OpenAI-compatible) via the `openai` Python SDK | — |
| Pipeline execution | **FastAPI BackgroundTasks + frontend polling** | 4B |
| Roles | Customer portal + support dashboard | A |
| Orchestration | Custom Python code. **No LangChain / LangGraph in v2** (planned for a later phase, to compare) | — |

### Why two databases

| Store | Holds | Why |
|---|---|---|
| SQLite | Tickets, runs, agent steps, replies | Normal records: filter, update status, join |
| Chroma | Help-article embeddings + metadata | Similarity search by meaning |

### Phase 5 decisions

| # | Decision | Choice |
|---|---|---|
| P5-1 | Chunking | **1 article = 1 chunk = 1 vector** (articles are ~100 words; chunking is for long documents) |
| P5-2 | Keeping Chroma in sync | Re-embed on KB create / edit / delete + `scripts/index_kb.py` full rebuild |
| P5-3 | Retrieval filter | Category from the Classifier; fall back to no filter if fewer than `RETRIEVAL_TOP_K` results |
| P5-4 | Reranker | Yes, sub-phase 5.8 (two-stage retrieval) |
| P5-5 | Structured output | "Return JSON" in the prompt + Pydantic validation + 1 repair retry |
| P5-6 | Models | One model per agent in `.env` (`*_MODEL`, `*_THINKING`); empty = `CHAT_MODEL` |
| P5-7 | Reviewer independence | Reviewer uses a different model family from the Resolver |
| P5-8 | Saving credits | `LLM_MODE=mock`: fake answers and hashed embeddings, no network, 0 credits |
| P5-9 | Safety | Untrusted text in delimiters; escalation rules are code, not LLM |
| P5-10 | Concurrency | One active run per ticket (409 otherwise) |
| P5-11 | Quality | Eval set `data/eval_tickets.json` (12 labelled tickets) drives model choice and tuning |

---

## 6. NVIDIA API Constraints

| Fact | Design response |
|---|---|
| OpenAI-compatible endpoint `https://integrate.api.nvidia.com/v1` | Use the `openai` SDK with a custom `base_url` |
| Free tier ≈ 1,000 credits (≈ 1 call each) | ~200 tickets total. Small KB, embed articles once, avoid unnecessary reruns |
| 40 requests/minute | Retry with backoff on HTTP 429 |
| Embedding model needs `input_type` | Articles embedded as `passage`, ticket queries as `query` |
| Models | Per agent, see §3 "Models per agent". NVIDIA retires models often (410 Gone): check build.nvidia.com/models → Free Endpoint, then run `scripts/check_models.py` |
| Credit budget | ~5 credits per ticket (4 chat + 1 embedding) → ~200 live runs. Build and click through in mock mode; use live for evals and demos |
| Reasoning models | Nemotron thinks before answering by default. `*_THINKING=off` sends `chat_template_kwargs.enable_thinking=false` (understood by Nemotron, Qwen, MiniMax and Kimi); `default` sends nothing, for models without the switch. A reasoning model left on `default` can spend all its tokens thinking and return an empty answer. With thinking on, `max_tokens` must cover thinking + answer |

---

## 7. Data Model

### SQLite (built in Phase 3)

| Table | Columns | Notes |
|---|---|---|
| `tickets` | id (UUID), customer_name, customer_email, subject, message, status, category, priority, sentiment, created_at, updated_at | category / priority / sentiment stay empty until the Classifier (Phase 5) |
| `replies` | id (UUID), ticket_id → tickets, body, source (human/ai), status (draft/sent/rejected), reviewed_by, review_note, sent_at, created_at, updated_at | One draft per ticket at a time; sent/rejected are final |
| `kb_articles` | id (int), title, content, category, tags (JSON), created_at, updated_at | Text lives here; embeddings go to Chroma in Phase 5 |

### SQLite (added in 5.1)

| Table / change | Columns | Notes |
|---|---|---|
| `pipeline_runs` | id (UUID), ticket_id → tickets, status (queued/running/completed/failed), llm_mode (live/mock), error, started_at, finished_at, created_at, updated_at | One per execution; "Run again" creates another. The outcome lives on the ticket |
| `agent_steps` | id, run_id → pipeline_runs, position (1–4), agent, status (running/succeeded/failed/skipped), model, input (JSON), output (JSON), reasoning, input_tokens, output_tokens, latency_ms, attempts, error, started_at, finished_at | Observability log: what each agent got, returned, cost and took. `attempts > 1` = JSON was repaired |
| `replies` + | run_id → pipeline_runs, confidence, cited_article_ids (JSON), review_verdict (pass/escalate), review_issues (JSON) | Null for human replies |

No migrations in v2: after changing a model, run `uv run python -m scripts.seed --reset`.

All timestamps are stored as UTC and returned with a `Z` suffix.

### Chroma (Phase 5)

| Collection | Per item |
|---|---|
| `kb_articles` | id = article id, document = title + content, embedding, metadata: category, title |

### Status lifecycles

| Entity | Flow |
|---|---|
| Ticket | `new → processing → pending_review → sent`, side exits `escalated`, `rejected`, `failed` (processing/escalated/failed are set by the pipeline in Phase 5) |
| Reply | `draft → sent` or `draft → rejected` (only drafts can be edited) |

---

## 8. API

| Method | Path | Used by | Status codes |
|---|---|---|---|
| POST | `/api/tickets` | Customer (submit) | 201, 422 |
| GET | `/api/tickets/{id}/status` | Customer (safe fields + sent reply only) | 200, 404 |
| GET | `/api/tickets?status=&category=&priority=&limit=&offset=` | Dashboard (list) | 200, 422 |
| GET | `/api/tickets/{id}` | Dashboard (ticket + replies) | 200, 404 |
| POST | `/api/tickets/{id}/replies` | Dashboard (write a reply by hand → draft) | 201, 404, 409 |
| PATCH | `/api/replies/{id}` | Dashboard (edit draft) | 200, 404, 409 |
| POST | `/api/replies/{id}/send` | Dashboard (approve & send; needs `reviewed_by`) | 200, 404, 409 |
| POST | `/api/replies/{id}/reject` | Dashboard (needs `reviewed_by` + `review_note`) | 200, 404, 409, 422 |
| GET / POST | `/api/kb/articles` | Dashboard | 200 / 201 |
| GET / PATCH / DELETE | `/api/kb/articles/{id}` | Dashboard | 200 / 200 / 204, 404 |
| GET | `/api/health` | Both | 200 |
| Phase 5 | `POST /api/tickets/{id}/runs`, `GET /api/runs/{id}`, `GET /api/kb/search?q=` | Dashboard | |

Errors return `{"detail": ...}`: 404 not found, 409 not allowed in the current state, 422 invalid input. Lists return `{items, total, limit, offset}`.

---

## 9. Frontend Pages (built in Phase 4)

Dark theme only (zinc surfaces, indigo accent). Status colours mean the same everywhere: sky = new, indigo = processing, amber = needs review, orange = escalated, green = sent, red = rejected/failed (`src/lib/labels.js`).

| Route | Role | Content |
|---|---|---|
| `/` | Both | Entry page: Contact support / Open dashboard |
| `/support` | Customer | Contact form with inline validation and character counters; redirects to the status page |
| `/support/tickets/[id]` | Customer | Received → In review → Replied steps, the sent reply, copyable private link |
| `/dashboard` | Support | KPI cards (new, needs review, sent, rejected; each links to the filtered list) + recent tickets |
| `/dashboard/tickets` | Support | Table with status/category/priority filters and pagination, all kept in the URL |
| `/dashboard/tickets/[id]` | Support | Customer message, draft reply (pencil to edit), Approve & send / Reject with reason, reply history, details, AI pipeline placeholder (Phase 5) |
| `/dashboard/kb` | Support | Article cards, category filter + quick title/tag filter, create/edit dialog, delete confirm |

How it works:
- All requests go through `src/lib/api.js` (timeout, readable 404/409/422 messages). Pages load data with `useApi()` (`src/hooks/use-api.js`): loading skeleton, error with retry, refetch after actions.
- No login in v2: the reviewer name (`reviewed_by`) is set with the pencil in the sidebar and stored in localStorage (`useReviewer()`), default from `NEXT_PUBLIC_DEFAULT_REVIEWER_NAME`.
- Layout: fixed sidebar + scrolling content on desktop, top bar + menu on mobile; tables hide secondary columns on small screens instead of overflowing.
- Live agent timeline + polling (`NEXT_PUBLIC_POLL_INTERVAL_MS`) and the KB "test search" box arrive with the pipeline in Phase 5.

---

## 10. Planned Folder Structure (created in Phase 2)

```
agentflow-ai/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, routers
│   │   ├── config.py          # settings from .env (the only place env is read)
│   │   ├── database.py        # SQLAlchemy engine + session
│   │   ├── models.py          # SQLAlchemy tables
│   │   ├── schemas.py         # Pydantic request/response models
│   │   ├── errors.py          # NotFoundError / ConflictError → 404 / 409
│   │   ├── routes/            # deps, health, tickets, replies, kb (+ runs in Phase 5)
│   │   ├── services/          # business logic
│   │   ├── llm/               # NVIDIA client (chat + embeddings) + mock.py (LLM_MODE=mock)
│   │   ├── rag/               # Chroma setup, indexing, search
│   │   ├── agents/            # classifier, retriever, resolver, reviewer + prompts/
│   │   └── orchestrator.py    # runs the 4 agents
│   ├── data/                  # kb_articles.json, tickets.json (seed), eval_tickets.json (eval set)
│   ├── scripts/               # seed.py, test_llm.py, check_models.py (+ index_kb.py, eval.py later)
│   ├── pyproject.toml         # uv
│   └── .env.example
├── frontend/
│   ├── src/app/support/...    # customer portal
│   ├── src/app/dashboard/...  # support dashboard
│   ├── src/components/        # ui/ (shadcn), shared/, dashboard/, providers.jsx
│   ├── src/hooks/             # use-api.js, use-reviewer.js
│   ├── src/lib/               # api.js, config.js, labels.js, format.js, limits.js
│   └── .env.example
├── docs/ARCHITECTURE.md
├── CLAUDE.md
└── README.md
```

---

## 11. Configuration Rule

No hard-coded values. Everything that could change lives in `.env` (committed as `.env.example`), read in one place: `backend/app/config.py` and `frontend/src/lib/config.js`.

| Examples (backend) | Examples (frontend) |
|---|---|
| `NVIDIA_API_KEY`, `NVIDIA_BASE_URL`, `CHAT_MODEL`, `EMBEDDING_MODEL`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`, `DATABASE_URL`, `DB_ECHO`, `DEFAULT_PAGE_SIZE`, `MAX_PAGE_SIZE`, `SEED_DATA_DIR`, `CORS_ORIGINS`, `LLM_MODE`, `MOCK_LATENCY_MS`, `MOCK_EMBEDDING_DIM`, `CHAT_THINKING`, `{CLASSIFIER,RETRIEVER,RESOLVER,REVIEWER}_MODEL` / `_THINKING` (+ `CHROMA_PATH`, `RETRIEVAL_CANDIDATE_K`, `RETRIEVAL_TOP_K`, `RETRIEVAL_MIN_SCORE`, `RESOLVER_MIN_CONFIDENCE`, `RERANK_MODEL` in later sub-phases) | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_API_TIMEOUT_MS`, `NEXT_PUBLIC_PAGE_SIZE`, `NEXT_PUBLIC_RECENT_TICKETS`, `NEXT_PUBLIC_DEFAULT_REVIEWER_NAME` (+ `NEXT_PUBLIC_POLL_INTERVAL_MS` in Phase 5) |

---

## 12. Build Phases (learn one thing at a time)

| Phase | Build | You will understand |
|---|---|---|
| 0 | Reset repo (v1 archived as tag `v1-archive`) | ✅ Done |
| 1 | Project definition, architecture, CLAUDE.md, this doc | ✅ Done |
| 2 | Initial files: Next.js (JS) + FastAPI skeletons, `.env.example`, health check end to end ✅ | Project structure, env config, how frontend talks to backend |
| 3 | Backend: SQLite models, ticket/reply/KB APIs, NVIDIA client test call ✅ | REST design, SQLAlchemy, Pydantic, calling an LLM API |
| 4 | Frontend: customer portal + dashboard wired to backend ✅ | Next.js routing, fetching data, forms, polling |
| 5 | **Discuss first**: RAG concepts, workflow, then build Chroma + 4 agents + orchestrator | Embeddings, vector search, RAG, multi-agent orchestration |
| Later | LangChain / LangGraph version, compare with custom code; graph DB experiment; auth | Frameworks vs plain code |

### Phase 5 sub-phases

| Sub-phase | Build | Check | You learn |
|---|---|---|---|
| 5.1 ✅ | `pipeline_runs`, `agent_steps`, AI fields on replies; per-agent model settings; `LLM_MODE=mock`; `check_models.py`; eval set | Tables exist; mock returns agent-shaped JSON; every live model answers | Observability data model, config per component |
| 5.2 | Chroma + `index_kb.py` + KB sync + `GET /api/kb/search?q=` + KB test-search box | "can't log in" → locked-account article on top, with scores | Embeddings, vector DB, indexing |
| 5.3 | `BaseAgent` + Classifier + `scripts/eval.py` | Accuracy on the eval set | Structured output, evals |
| 5.4 | Retriever (rewrite + filter + threshold) | recall@3 on the eval set | Retrieval quality |
| 5.5 | Resolver with citations | Cites real ids; no invented policy (e11) | Grounded generation |
| 5.6 | Reviewer + escalation rules | e04, e06, e12 escalate | LLM-as-judge |
| 5.7 | Orchestrator + BackgroundTasks + run endpoints + live timeline UI + polling | Submit on `/support` → steps appear live → draft ready | Orchestration, async jobs |
| 5.8 | Reranker + model comparison write-up | recall@3 before / after | Two-stage retrieval |

---

## 13. Decision & Change Log

| Date | Change |
|---|---|
| 2026-12-16 | v2 started from scratch. Decisions: 1A SQLite + SQLAlchemy (no Alembic), 2B uv, 3B Tailwind + shadcn, 4B BackgroundTasks + polling, roles A (customer portal + dashboard). LLM: NVIDIA API; vector DB: Chroma; frontend: JavaScript; no LangChain/LangGraph in v2 |
| 2026-12-16 | Decision: keep SQLite + SQLAlchemy (not MongoDB) so Chroma is learned as a separate vector DB and the SQLAlchemy resume line stays accurate |
| 2026-12-16 | Phase 2: FastAPI skeleton (`config.py`, `main.py` with CORS, `GET /api/health`), Next.js (JS) + Tailwind + shadcn skeleton, `lib/config.js` + `lib/api.js`, connection-check page, `.env.example` files, root `.gitignore` |
| 2026-12-16 | Fix: API requests time out after `NEXT_PUBLIC_API_TIMEOUT_MS` (a paused backend made fetch hang forever) and log failures to the console; fixed shadcn's self-referencing `--font-sans` so Geist loads |
| 2026-12-16 | Phase 3: SQLAlchemy models (tickets, replies, kb_articles), services with reply lifecycle rules, ticket/reply/KB endpoints, 404/409 error handlers, pagination from settings, UTC timestamps, NVIDIA client (`chat`, `embed`), `scripts/test_llm.py`, seed data (12 articles, 6 tickets). Manual reply endpoint added so the human flow works before the AI does |
| 2026-12-16 | Models: chat → `nemotron-3.5-super-vl-120b-a12b` (reasoning off by default via `CHAT_ENABLE_THINKING`), embeddings → `nemotron-3.5-embed-1b` (`nv-embedqa-e5-v5` was retired, 410). `chat()` returns reasoning separately; `test_llm` explains empty answers and retired models |
| 2026-12-16 | Phase 4: dark UI (zinc + indigo), customer portal (form, status page), dashboard (overview KPIs, tickets table with URL filters + pagination, ticket review: write → edit → send/reject, history; knowledge base CRUD). `useApi`/`useReviewer` hooks, status label/colour map, new env vars for page size, recent tickets and default reviewer. API failures now `console.warn` |
| 2026-12-17 | Phase 5 plan + decisions P5-1…P5-11 (whole-article chunks, KB sync, category filter with fallback, reranker in 5.8, JSON + Pydantic + repair, per-agent models, different-family Reviewer, mock mode, delimiters, one run per ticket, eval set). Corrected end-to-end flow with retrieval terms (§2). Models per agent chosen (§3) |
| 2026-12-17 | 5.1: `pipeline_runs` + `agent_steps` tables, AI fields on `replies`; per-agent `*_MODEL` / `*_THINKING` settings (`CHAT_ENABLE_THINKING` → `CHAT_THINKING` = on/off/default); `LLM_MODE=mock` (`app/llm/mock.py`: rule-based agent answers + hashed embeddings); `scripts/check_models.py`; `data/eval_tickets.json` (12 labelled tickets) |
| 2026-12-17 | Reviewer model: `mistralai/mistral-nemotron` returned 410 (retired) in `check_models` → `mistralai/mistral-large-3-675b-instruct-2512` (still Mistral, so a different family from the Resolver) |
| 2026-12-17 | Model check with the real key: Mistral models retired (410) and `bytedance/seed-oss-36b-instruct` unavailable; GLM 5.3 Flash timed out; Kimi K3.1 Pro passed but ~19 s. **Reviewer → `minimaxai/minimax-m3.1-flash`, thinking off** (~1 s). Comparison candidates updated to models this key can access. `check_models` gained `--list`, `--try`, `--thinking`, and flags models that don't follow the instruction |
