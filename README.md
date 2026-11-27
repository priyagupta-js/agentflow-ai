# AgentFlow AI

**Multi-agent customer-support automation platform.** Specialized Claude agents classify tickets, search a knowledge base, draft grounded responses and review their own quality. A human approves every reply before it goes out.

![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)

## Tech stack
| Layer | Stack |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, TanStack Query |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async), Alembic |
| AI | Anthropic Claude API: tool use, structured outputs, multi-agent orchestration |
| Data | SQLite + FTS5 full-text search |
| Tooling | uv, Ruff, pytest, pnpm, ESLint, GitHub Actions |

## Architecture
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quickstart
```bash
# Backend
cd backend
cp .env.example .env        # set ANTHROPIC_API_KEY
uv sync
uv run uvicorn app.main:app --reload    # http://localhost:8000/docs

# Frontend (new terminal)
cd frontend
cp .env.example .env.local
pnpm install
pnpm dev                    # http://localhost:3000
```

## Status
- [x] Phase 1: Architecture
- [x] Phase 2: Scaffold
- [ ] Phase 3: Backend API
- [ ] Phase 4: Frontend
- [ ] Phase 5: AI agents
