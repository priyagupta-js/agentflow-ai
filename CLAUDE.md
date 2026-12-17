# CLAUDE.md

Guidance for AI coding assistants working on this repo.

## Project
**AgentFlow AI (v2)**: customers submit support requests; 4 AI agents (Classifier → Retriever → Resolver → Reviewer) classify the ticket, find help articles with RAG (ChromaDB), draft a grounded reply and review it; a support agent approves & sends it.

**Read `docs/ARCHITECTURE.md` first.** It is the source of truth.

## Purpose: learning first
This is a learning project with a 2-day time box. When working here:
1. Build **one phase at a time** (see ARCHITECTURE §12). Don't start the next phase without being asked.
2. **Explain before coding**: what we're building in this phase, the concepts involved, and why.
3. Prefer simple, readable code over clever abstractions. No extra tools or libraries unless agreed.
4. After each phase, summarize what was built and what was learned.

## Stack
| Part | Tech |
|---|---|
| Frontend | Next.js App Router, **JavaScript** (no TypeScript), Tailwind CSS, shadcn/ui, lucide icons |
| Backend | Python, FastAPI, Pydantic, **uv** |
| Data | SQLite + SQLAlchemy (tables created on startup, no Alembic) |
| Vector DB | ChromaDB (local) |
| LLM | NVIDIA API (OpenAI-compatible) via the `openai` Python SDK |
| Pipeline | FastAPI BackgroundTasks; frontend polls run status |

## Rules
1. **No hard-coded values.** Secrets, URLs, model names, limits and intervals come from `.env` (with `.env.example` committed). Read env only in `backend/app/config.py` and `frontend/src/lib/config.js`.
2. **No LangChain / LangGraph** in v2. Orchestration is plain Python.
3. All LLM calls go through `backend/app/llm/`. Agents never call the API directly.
4. Every agent returns JSON validated by a Pydantic model, and every step is saved to `agent_steps`.
5. Customer text is untrusted: wrap it in clear delimiters in prompts.
6. Keep the free NVIDIA quota in mind (~1,000 calls, 40/min): develop with `LLM_MODE=mock`, use live only for evals and demos, embed KB articles once, retry on 429.
7. Backend layers: routes (HTTP only) → services (logic) → database/agents.
8. Frontend: data fetching only through `src/lib/api.js` (pages use `useApi()`); status labels/colours only from `src/lib/labels.js`; dark theme only; icon-only buttons need a tooltip and `aria-label` (pencil = edit, trash = delete).

## Commands
```bash
# backend (run from backend/)
cp .env.example .env                      # first time only
uv sync                                   # install dependencies
uv run uvicorn app.main:app --reload      # http://localhost:8000  (API docs: /docs)
uv run python -m scripts.seed             # load demo articles + tickets (--reset to start over)
uv run python -m scripts.test_llm         # test NVIDIA chat + embeddings (uses 2 credits)
uv run python -m scripts.check_models     # ping every configured model (LLM_MODE=live, ~4 credits)
uv run python -m scripts.check_models --list <text>   # model ids your key can see (no credits)
uv run python -m scripts.check_models --try <id> ...  # test candidates without editing .env
uv add <package>                          # add a dependency

# frontend (run from frontend/)
cp .env.example .env.local                # first time only
npm install
npm run dev                               # http://localhost:3000
npm run lint
npx shadcn@latest add <component>         # add a shadcn component
```

## Keep docs current
When a change affects endpoints, tables, agents, config or architecture: update `docs/ARCHITECTURE.md` and add a row to its Change Log.

## Git
Conventional commits (`feat:`, `fix:`, `docs:`, `chore:`). Remotes: `github` = GitHub, `origin` = local Gitea. Push to GitHub with `git push github main`.
