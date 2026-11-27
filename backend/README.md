# AgentFlow AI — Backend

FastAPI service with the multi-agent orchestrator. See the [root README](../README.md) and [ARCHITECTURE.md](../docs/ARCHITECTURE.md).

```bash
cp .env.example .env                        # then set ANTHROPIC_API_KEY (not needed in mock mode)
uv sync
uv run alembic upgrade head                 # create/upgrade the database
uv run python -m scripts.seed --with-runs   # demo data; --reset to start over
uv run uvicorn app.main:app --reload        # http://localhost:8000/docs
uv run pytest
uv run ruff check . && uv run ruff format --check .
```

| Setting | Where |
|---|---|
| Secrets, DB URL, CORS, pagination, search | `.env` (see `.env.example`) |
| Agent models, tokens, thresholds, `pipeline.mode` | `config/agents.yaml` |
| Model prices | `config/pricing.yaml` |
| Mock pipeline heuristics | `config/mock_pipeline.yaml` |
