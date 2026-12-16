# AgentFlow AI

Multi-agent customer support: AI agents classify tickets, find help articles with RAG (ChromaDB), draft replies and review them; a support agent approves before anything is sent.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design.

## Run locally
```bash
# backend
cd backend && cp .env.example .env    # add your NVIDIA_API_KEY
uv sync && uv run python -m scripts.seed && uv run uvicorn app.main:app --reload

# frontend (new terminal)
cd frontend && cp .env.example .env.local && npm install && npm run dev
```
Open http://localhost:3000 — customer portal at `/support`, support dashboard at `/dashboard`.

## Progress
- [x] Phase 0 — reset
- [x] Phase 1 — architecture
- [x] Phase 2 — skeletons + health check
- [x] Phase 3 — backend (database, APIs, NVIDIA client)
- [x] Phase 4 — frontend (customer portal + support dashboard)
- [ ] Phase 5 — RAG + agents
