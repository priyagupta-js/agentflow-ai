# AgentFlow AI — Architecture

> Source of truth for the design. Update it whenever a feature, endpoint, table or agent changes, and add a row to the **Change Log** (§13).

| Field | Value |
|---|---|
| Version | 1.0 — rebuilt from scratch for learning |
| Status | Phase 1 complete (design agreed, nothing built yet) |
| Time box | 2 days |
| Goal | Learn AI agents, multi-agent pipelines, embeddings, vector DB and RAG, and ship the project |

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

```
Customer submits form ──► Ticket saved (status: new)
                              │
                              ▼  background task starts the pipeline (status: processing)
        ┌──────────────────────────────────────────────────────────┐
        │ 1. Classifier   → category, priority, sentiment          │
        │ 2. Retriever    → rewrites ticket into a search query,   │
        │                   embeds it, searches Chroma (top-k)     │
        │ 3. Resolver     → drafts reply using ONLY those articles │
        │ 4. Reviewer     → checks grounding / tone / completeness │
        └──────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┴────────────────┐
              ▼                                ▼
   status: pending_review              status: escalated
   (QA passed)                         (QA flagged / angry + critical)
              │                                │
              └──────── Support agent reviews ─┘
                     edit · approve & send · reject
                              │
                              ▼
                     status: sent → customer sees reply on status page
```

The frontend **polls** the run while it's in progress (decision 4B) and shows each agent step live.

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
| Frontend | Next.js (App Router) **JavaScript**, Tailwind CSS, **shadcn/ui**, lucide icons |
| Backend | Python, FastAPI, Pydantic | — |
| Python tooling | **uv** (env + dependencies)
| Relational data | **SQLite + SQLAlchemy**, tables created on startup (no migration tool) |
| Vector DB | **ChromaDB** (local, persistent) | — |
| LLM + embeddings | **NVIDIA API** (OpenAI-compatible) via the `openai` Python SDK | — |
| Pipeline execution | **FastAPI BackgroundTasks + frontend polling** |
| Roles | Customer portal + support dashboard |
| Orchestration | Custom Python code. **No LangChain / LangGraph in v2** (planned for a later phase, to compare) | — |

### Why two databases

| Store | Holds | Why |
|---|---|---|
| SQLite | Tickets, runs, agent steps, replies | Normal records: filter, update status, join |
| Chroma | Help-article embeddings + metadata | Similarity search by meaning |

---

## 6. NVIDIA API Constraints

| Fact | Design response |
|---|---|
| OpenAI-compatible endpoint `https://integrate.api.nvidia.com/v1` | Use the `openai` SDK with a custom `base_url` |
| Free tier ≈ 1,000 credits (≈ 1 call each) | ~200 tickets total. Small KB, embed articles once, avoid unnecessary reruns |
| 40 requests/minute | Retry with backoff on HTTP 429 |
| Embedding model needs `input_type` | Articles embedded as `passage`, ticket queries as `query` |
| Models | Chat and embedding model names live in config (chosen in Phase 3) |

---

## 7. Data Model (draft, finalized in Phase 3)

### SQLite

| Table | Key columns |
|---|---|
| `tickets` | id (UUID), customer_name, customer_email, subject, message, status, category, priority, sentiment, created_at, updated_at |
| `pipeline_runs` | id, ticket_id, status (queued/running/succeeded/failed), started_at, finished_at, error |
| `agent_steps` | id, run_id, agent, order, status, input (JSON), output (JSON), model, latency_ms, tokens, error |
| `replies` | id, ticket_id, run_id, draft, final_text, confidence, cited_article_ids, review_verdict, review_issues, status (pending/sent/rejected), reviewed_by, reviewed_at |
| `kb_articles` | id, title, content, category, tags (source of truth; embeddings live in Chroma) |

### Chroma

| Collection | Per item |
|---|---|
| `kb_articles` | id = article id, document = title + content, embedding, metadata: category, title |

### Ticket status

`new → processing → pending_review → sent`, with side exits `escalated`, `rejected` (can re-run), `failed`.

---

## 8. API (draft, finalized in Phase 3)

| Method | Path | Used by |
|---|---|---|
| POST | `/api/tickets` | Customer portal (submit) |
| GET | `/api/tickets/{id}/status` | Customer portal (status + sent reply) |
| GET | `/api/tickets` | Dashboard (list, filters) |
| GET | `/api/tickets/{id}` | Dashboard (detail) |
| POST | `/api/tickets/{id}/runs` | Dashboard (start / re-run pipeline) |
| GET | `/api/runs/{id}` | Dashboard (poll run + steps) |
| PATCH | `/api/replies/{id}` | Dashboard (edit draft) |
| POST | `/api/replies/{id}/send` · `/reject` | Dashboard (human decision) |
| GET / POST / PATCH / DELETE | `/api/kb/articles` | Dashboard (manage help articles; re-embeds on change) |
| GET | `/api/kb/search?q=` | Dashboard (test the vector search directly) |
| GET | `/api/health` | Both |

---

## 9. Frontend Pages (draft)

| Route | Role | Content |
|---|---|---|
| `/support` | Customer | Contact form (name, email, subject, message) |
| `/support/tickets/[id]` | Customer | Status of their request; the reply once sent |
| `/dashboard` | Support | KPIs (open, needs review, escalated, sent) + recent tickets |
| `/dashboard/tickets` | Support | Table with status/category/priority filters |
| `/dashboard/tickets/[id]` | Support | Ticket, live agent timeline, draft reply (pencil to edit), Approve & send / Reject |
| `/dashboard/kb` | Support | Help articles + "test search" box showing similarity scores |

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
│   │   ├── routes/            # tickets, runs, replies, kb, health
│   │   ├── services/          # business logic
│   │   ├── llm/               # NVIDIA client (chat + embeddings)
│   │   ├── rag/               # Chroma setup, indexing, search
│   │   ├── agents/            # classifier, retriever, resolver, reviewer + prompts/
│   │   └── orchestrator.py    # runs the 4 agents
│   ├── data/kb_articles.json  # seed help articles
│   ├── pyproject.toml         # uv
│   └── .env.example
├── frontend/
│   ├── src/app/support/...    # customer portal
│   ├── src/app/dashboard/...  # support dashboard
│   ├── src/components/        # shadcn ui + app components
│   ├── src/lib/               # api.js, config.js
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
| `NVIDIA_API_KEY`, `NVIDIA_BASE_URL`, `CHAT_MODEL`, `EMBEDDING_MODEL`, `DATABASE_URL`, `CHROMA_PATH`, `RETRIEVAL_TOP_K`, `CORS_ORIGINS`, `LLM_MAX_RETRIES` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_POLL_INTERVAL_MS` |

---

## 12. Build Phases (learn one thing at a time)

| Phase | Build | You will understand |
|---|---|---|
| 0 | Reset repo (v1 archived as tag `v1-archive`) | ✅ Done |
| 1 | Project definition, architecture, CLAUDE.md, this doc | ✅ Done |
| 2 | Initial files: Next.js (JS) + FastAPI skeletons, `.env.example`, health check end to end | Project structure, env config, how frontend talks to backend |
| 3 | Backend: SQLite models, ticket/reply/KB APIs, NVIDIA client test call | REST design, SQLAlchemy, Pydantic, calling an LLM API |
| 4 | Frontend: customer portal + dashboard wired to backend | Next.js routing, fetching data, forms, polling |
| 5 | **Discuss first**: RAG concepts, workflow, then build Chroma + 4 agents + orchestrator | Embeddings, vector search, RAG, multi-agent orchestration |
| Later | LangChain / LangGraph version, compare with custom code; graph DB experiment; auth | Frameworks vs plain code |

---

## 13. Decision & Change Log

| Date | Change |
|---|---|
| 2026-12-16 | v2 started from scratch. Decisions: 1A SQLite + SQLAlchemy (no Alembic), 2B uv, 3B Tailwind + shadcn, 4B BackgroundTasks + polling, roles A (customer portal + dashboard). LLM: NVIDIA API; vector DB: Chroma; frontend: JavaScript; no LangChain/LangGraph in v2 |
