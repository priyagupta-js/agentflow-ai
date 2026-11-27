# AgentFlow AI — Backend

FastAPI service with the multi-agent orchestrator. See the [root README](../README.md) and [ARCHITECTURE.md](../docs/ARCHITECTURE.md).

```bash
cp .env.example .env      # then set ANTHROPIC_API_KEY
uv sync
uv run uvicorn app.main:app --reload
uv run pytest
uv run ruff check . && uv run ruff format --check .
```
