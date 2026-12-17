"""Fake LLM for LLM_MODE=mock: no network, no credits, same return types as live.

Use it to build and click through the pipeline and UI without spending NVIDIA credits.
Answers are simple rules, not intelligence — switch to live to judge quality.

Prompt conventions the mock relies on (the real agents use them too):
- customer text is wrapped in <ticket> … </ticket>
- help articles are wrapped in <article id="N"> … </article>
"""

import hashlib
import json
import math
import re
import time

from app.config import get_settings
from app.llm.client import ChatResult

# Keyword → category rules for the fake Classifier (first match wins)
_CATEGORY_KEYWORDS = {
    "billing": ["charge", "charged", "refund", "invoice", "payment", "subscription", "billing", "plan"],
    "account": ["password", "log in", "login", "locked", "sign in", "2fa", "account"],
    "shipping": ["package", "delivery", "delivered", "tracking", "order", "shipping", "return"],
    "technical": ["error", "down", "slow", "loading", "crash", "sync", "bug", "not working"],
    "product": ["export", "feature", "how do i", "download", "data"],
}
_ANGRY = ["unacceptable", "now", "worst", "ridiculous", "furious", "losing money"]
_URGENT = ["urgent", "asap", "immediately", "whole team", "everyone", "losing money"]

_TICKET_RE = re.compile(r"<ticket>(.*?)</ticket>", re.DOTALL)
_ARTICLE_RE = re.compile(r'<article id="(\d+)"')
_WORD_RE = re.compile(r"[a-z0-9]+")
# Common words carry no meaning; without this, "to" alone makes two texts look similar
_STOP_WORDS = {"a", "an", "the", "to", "of", "in", "on", "for", "and", "or", "is", "it", "i", "my", "your",
               "you", "we", "our", "can", "t", "how", "do", "be", "with", "at", "this", "that", "me"}


def _user_text(messages: list[dict]) -> str:
    text = "\n".join(m["content"] for m in messages if m["role"] == "user")
    match = _TICKET_RE.search(text)
    return (match.group(1) if match else text).lower()


def _classify(messages: list[dict]) -> dict:
    text = _user_text(messages)
    category = next(
        (cat for cat, words in _CATEGORY_KEYWORDS.items() if any(w in text for w in words)), "other"
    )
    angry = any(w in text for w in _ANGRY)
    urgent = any(w in text for w in _URGENT)
    return {
        "category": category,
        "priority": "critical" if angry and urgent else "high" if urgent else "medium",
        "sentiment": "angry" if angry else "neutral",
        "reasoning": f"[mock] keyword rules matched category '{category}'",
    }


def _rewrite_query(messages: list[dict]) -> dict:
    words = [w for w in _WORD_RE.findall(_user_text(messages)) if w not in _STOP_WORDS]
    return {"search_query": " ".join(words[:10])}


def _resolve(messages: list[dict]) -> dict:
    ids = sorted({int(i) for m in messages for i in _ARTICLE_RE.findall(m["content"])})
    if not ids:
        return {"reply": "[mock] No help article matched this request.", "cited_article_ids": [], "confidence": 0.2}
    return {
        "reply": "[mock] Hi, thanks for reaching out. Based on our help articles, here is what to do next. "
        "Let us know if anything is still unclear.",
        "cited_article_ids": ids[:2],
        "confidence": 0.8,
    }


def _review(_messages: list[dict]) -> dict:
    return {"verdict": "pass", "issues": [], "scores": {"grounding": 4, "tone": 4, "completeness": 4}}


_RESPONDERS = {
    "classifier": _classify,
    "retriever": _rewrite_query,
    "resolver": _resolve,
    "reviewer": _review,
}


def mock_chat(messages: list[dict], *, purpose: str, model: str) -> ChatResult:
    time.sleep(get_settings().mock_latency_ms / 1000)
    responder = _RESPONDERS.get(purpose)
    text = json.dumps(responder(messages)) if responder else "OK (mock)"
    prompt_chars = sum(len(m["content"]) for m in messages)
    return ChatResult(
        text=text,
        reasoning=None,
        model=f"mock:{model}",
        input_tokens=prompt_chars // 4,  # rough estimate: ~4 characters per token
        output_tokens=len(text) // 4,
        latency_ms=get_settings().mock_latency_ms,
        mocked=True,
    )


def mock_embed(texts: list[str]) -> list[list[float]]:
    """"Hashing trick": each word adds +1/-1 to a fixed slot, then the vector is normalised.
    Texts that share words get similar vectors — a crude stand-in for real meaning."""
    dim = get_settings().mock_embedding_dim
    vectors = []
    for text in texts:
        vec = [0.0] * dim
        for word in _WORD_RE.findall(text.lower()):
            if word in _STOP_WORDS:
                continue
            word = word.removesuffix("s")  # tiny stemming: "charges" ≈ "charge"
            digest = hashlib.md5(word.encode()).digest()  # md5 = stable across runs (not for security)
            slot = int.from_bytes(digest[:4], "big") % dim
            vec[slot] += 1.0 if digest[4] % 2 else -1.0
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        vectors.append([v / norm for v in vec])
    return vectors
