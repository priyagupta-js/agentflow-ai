"""The ONLY place that talks to the NVIDIA API.

NVIDIA's API is OpenAI-compatible, so we use the official `openai` SDK and just
point it at NVIDIA's URL. (This is not LangChain — it's a plain HTTP client.)

Two operations:
- chat()  → send messages, get text back            (used by every agent)
- embed() → turn text into vectors (lists of floats) (used by RAG)

With LLM_MODE=mock both return fake results from app/llm/mock.py: no network,
no credits. Callers can't tell the difference, which is the point.
"""

import time
from dataclasses import dataclass
from functools import lru_cache
from typing import Literal

from openai import OpenAI

from app.config import Thinking, get_settings


@lru_cache  # one client for the whole app (it keeps a connection pool)
def get_client() -> OpenAI:
    s = get_settings()
    return OpenAI(
        api_key=s.nvidia_api_key.get_secret_value(),
        base_url=s.nvidia_base_url,
        timeout=s.llm_timeout_seconds,
        # Retries 429 (rate limit: 40/min on the free tier) and 5xx with backoff
        max_retries=s.llm_max_retries,
    )


@dataclass
class ChatResult:
    text: str  # the final answer
    reasoning: str | None  # the model's "thinking", if reasoning was on (else None)
    model: str
    input_tokens: int
    output_tokens: int
    latency_ms: int
    mocked: bool = False  # True when LLM_MODE=mock produced this


def _thinking_body(thinking: Thinking) -> dict:
    """Nemotron's reasoning switch. Not part of the OpenAI API, so it goes in extra_body.
    "default" sends nothing — other model families may reject unknown template options."""
    if thinking == "default":
        return {}
    return {"chat_template_kwargs": {"enable_thinking": thinking == "on"}}


def chat(
    messages: list[dict],
    *,
    purpose: str = "chat",
    model: str | None = None,
    temperature: float = 0.0,
    max_tokens: int = 512,
    thinking: Thinking | None = None,
) -> ChatResult:
    """One chat completion. `messages` = [{"role": "system"|"user"|"assistant", "content": "..."}]

    `purpose`: who is calling (e.g. "classifier"). Mock mode uses it to pick a fake answer.
    `thinking`: "on" / "off" / "default" for this call (None = CHAT_THINKING).
    With reasoning on, max_tokens must leave room for BOTH the thinking and the answer,
    otherwise the answer comes back empty.
    """
    settings = get_settings()
    model = model or settings.chat_model
    thinking = thinking or settings.chat_thinking

    if settings.llm_mode == "mock":
        from app.llm.mock import mock_chat  # imported lazily: live mode never loads it

        return mock_chat(messages, purpose=purpose, model=model)

    started = time.perf_counter()
    response = get_client().chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
        extra_body=_thinking_body(thinking),
    )
    message = response.choices[0].message
    usage = response.usage
    return ChatResult(
        text=message.content or "",
        # Reasoning models return their thinking in a separate field
        reasoning=getattr(message, "reasoning_content", None) or getattr(message, "reasoning", None),
        model=response.model,
        input_tokens=usage.prompt_tokens if usage else 0,
        output_tokens=usage.completion_tokens if usage else 0,
        latency_ms=int((time.perf_counter() - started) * 1000),
    )


def embed(texts: list[str], *, input_type: Literal["passage", "query"]) -> list[list[float]]:
    """Turn texts into embedding vectors.

    NVIDIA's retrieval embedding models need `input_type`:
    - "passage" when indexing documents (help articles)
    - "query"   when embedding the search question (the ticket)
    This isn't part of the OpenAI API, so it goes in `extra_body`.
    """
    if get_settings().llm_mode == "mock":
        from app.llm.mock import mock_embed

        return mock_embed(texts)

    response = get_client().embeddings.create(
        model=get_settings().embedding_model,
        input=texts,
        encoding_format="float",
        extra_body={"input_type": input_type, "truncate": "END"},
    )
    return [item.embedding for item in response.data]
