"""Your first LLM calls: one chat completion + one embedding.

Run from backend/:   uv run python -m scripts.test_llm
Uses 2 of your free NVIDIA credits (0 with LLM_MODE=mock).
"""

import math

from openai import APIError, AuthenticationError

from app.config import get_settings
from app.llm.client import chat, embed


def cosine(a: list[float], b: list[float]) -> float:
    """Similarity of two vectors: 1.0 = same direction (same meaning), ~0 = unrelated."""
    dot = sum(x * y for x, y in zip(a, b, strict=True))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def main() -> None:
    s = get_settings()
    print(f"Mode:            {s.llm_mode}{'  (fake answers, no credits used)' if s.llm_mode == 'mock' else ''}")
    print(f"Base URL:        {s.nvidia_base_url}")
    print(f"Chat model:      {s.chat_model}  (thinking: {s.chat_thinking})")
    print(f"Embedding model: {s.embedding_model}\n")

    try:
        # 1) Chat: a system message sets the behavior, the user message is the input
        result = chat(
            [
                {"role": "system", "content": "You are a concise support assistant."},
                {"role": "user", "content": "In one sentence, what is a support ticket?"},
            ],
            max_tokens=60,
        )
        print("── Chat ──────────────────────────────")
        print(result.text.strip() or "⚠️  Empty answer: the model used all max_tokens on reasoning. "
              "Set CHAT_THINKING=off or raise max_tokens.")
        if result.reasoning:
            print(f"(reasoning, first 200 chars): {result.reasoning[:200]}…")
        print(f"tokens in/out: {result.input_tokens}/{result.output_tokens} · {result.latency_ms} ms\n")

        # 2) Embeddings: 1 call, 3 texts. Similar meaning → similar vectors.
        query, related, unrelated = embed(["I can't log in to my account"], input_type="query") + embed(
            ["How to reset your password", "Tracking your delivery"], input_type="passage"
        )
        print("── Embeddings ────────────────────────")
        print(f"vector length: {len(query)}  first values: {[round(v, 4) for v in query[:5]]}")
        print(f"'can't log in' vs 'reset password': {cosine(query, related):.3f}")
        print(f"'can't log in' vs 'tracking delivery': {cosine(query, unrelated):.3f}")
        print("→ The related pair should score higher. That's the core idea behind RAG search.")

    except AuthenticationError:
        print("❌ 401: NVIDIA_API_KEY is missing or wrong. Check backend/.env")
    except APIError as error:
        status = getattr(error, "status_code", None)
        if status in (404, 410):
            print(f"❌ {status}: model not found or retired. Pick a current model at "
                  "build.nvidia.com/models (filter: Free Endpoint) and update .env")
        else:
            print(f"❌ API error: {error}")


if __name__ == "__main__":
    main()
