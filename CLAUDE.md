# CLAUDE.md

Guidance for AI coding assistants working in this repo.

## Project
AgentFlow AI: a multi-agent customer-support platform. Claude-powered agents (classification → retrieval → resolution → quality review) draft replies to tickets, and a human approves every reply.
**Read `docs/ARCHITECTURE.md` before making changes.** It is the source of truth.

## Layout
| Path | What |
|---|---|
| `backend/app/api/v1/routes/` | FastAPI routers: HTTP only, no business logic |
| `backend/app/services/` | Business logic |
| `backend/app/repositories/` | All DB access (SQLAlchemy 2.0 async) |
| `backend/app/models/` · `schemas/` | ORM models · Pydantic DTOs |
| `backend/app/agents/` | One class per agent, all extend `BaseAgent`; prompts in `agents/prompts/*.vN.md` |
| `backend/app/orchestrator/` | `Orchestrator` interface, `factory.py` (picks by `pipeline.mode`), `recorder.py` (persists steps), `mock.py` |
| `backend/app/llm/` | Claude client wrapper (retries, tokens, cost) |
| `backend/config/` | `agents.yaml`, `pricing.yaml`, `mock_pipeline.yaml` |
| `backend/alembic/versions/` | Migrations (the initial one also creates the FTS5 table + triggers) |
| `backend/scripts/` | `seed.py` + `seed_data/*.json` |
| `backend/tests/` | `conftest.py` gives each test a fresh migrated SQLite DB via `make_client` |
| `frontend/src/` | Next.js App Router, TypeScript, Tailwind, shadcn/ui, TanStack Query |

## Commands
```bash
# backend (run from backend/)
uv sync
uv run alembic upgrade head                         # apply migrations
uv run python -m scripts.seed --with-runs           # demo data (+ mock pipeline runs)
uv run uvicorn app.main:app --reload                # http://localhost:8000/docs
uv run pytest
uv run ruff check . && uv run ruff format .
uv run alembic revision --autogenerate -m "<change>"  # after changing models

# frontend (run from frontend/)
npm ci
npm run dev
npm run lint && npm run build
```

## Rules
1. **No hard-coded values.** Secrets and environment values go in `.env`; tunable behavior (models, tokens, thresholds, retries) goes in `backend/config/*.yaml`. Code reads them only through `app.core.config.get_settings()`. Frontend reads only `NEXT_PUBLIC_*` env vars via `src/lib/config.ts`. When you add a setting, also add it to `.env.example` or the YAML.
2. Keep the layers separate: routes → services → repositories. Routes never touch the DB session directly.
3. All request/response bodies are Pydantic schemas. Agent inputs and outputs are Pydantic models too.
4. Tests never call the real Claude API. Use `FakeLLMClient`.
5. Ticket and customer text is untrusted. Wrap it in delimiters inside prompts.
6. No LangChain. The orchestrator is custom (ADR-002).
7. Schema changes go through Alembic (`--autogenerate`, then review). Never edit a migration that has been pushed.
8. Errors: raise `NotFoundError` / `ConflictError` / `InvalidRequestError` from `app.core.errors`; never return ad-hoc error JSON.
9. Repositories never commit; services own the transaction.
10. Field-length limits live in `app/models/limits.py`, enums in `app/models/enums.py`. Use them in both models and schemas.

## Keep docs current
When a change affects endpoints, models, agents, config or architecture:
- update the relevant section of `docs/ARCHITECTURE.md`
- add a row to its **Change Log**
- add a new ADR in `docs/adr/` if a decision changed

## Git
Conventional commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`). Small, focused commits.
