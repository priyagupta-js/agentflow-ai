# AgentFlow AI

**Multi-agent customer-support automation platform.** Specialized Claude agents classify tickets, search a knowledge base, draft grounded responses and review their own quality. A human approves every reply before it goes out.

![CI](https://github.com/priyagupta-js/agentflow-ai/actions/workflows/ci.yml/badge.svg)

## Tech stack
| Layer | Stack |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui (Base UI), TanStack Query, openapi-fetch, react-hook-form + zod |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async), Alembic |
| AI | Anthropic Claude API: tool use, structured outputs, multi-agent orchestration |
| Data | SQLite + FTS5 full-text search |
| Tooling | uv, Ruff, pytest, npm, ESLint, GitHub Actions |

## Architecture
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quickstart
```bash
# Backend
cd backend
cp .env.example .env        # set ANTHROPIC_API_KEY (not needed in mock mode)
uv sync
uv run alembic upgrade head
uv run python -m scripts.seed --with-runs   # demo KB articles + tickets + mock runs
uv run uvicorn app.main:app --reload        # http://localhost:8000/docs

# Frontend (new terminal)
cd frontend
cp .env.example .env.local
npm ci
npm run dev                 # http://localhost:3000
```

## Status
- [x] Phase 1: Architecture
- [x] Phase 2: Scaffold
- [x] Phase 3: Backend API (mock pipeline)
- [x] Phase 4: Frontend (dark theme, live pipeline timeline, review queue)
- [ ] Phase 5: AI agents
