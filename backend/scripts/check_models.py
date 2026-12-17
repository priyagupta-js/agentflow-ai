"""Check that every model in .env exists and answers, before the agents depend on them.

Run from backend/ (needs LLM_MODE=live):

  uv run python -m scripts.check_models                 # check the models in .env (~4 credits)
  uv run python -m scripts.check_models --list mistral  # list model ids your key can see (no credits)
  uv run python -m scripts.check_models --try ID ID ... # test candidate models without editing .env
      add --thinking off|on|default (default: default). Reasoning models (Nemotron, Qwen)
      need "off" here, or they spend all the test tokens thinking and return nothing.

NVIDIA adds and retires models often (a retired model returns 404/410), so run this
whenever you change a *_MODEL value.
"""

import argparse
import sys

from openai import APIError, AuthenticationError

from app.config import AgentName, get_settings
from app.llm.client import chat, embed, get_client

PROMPT = [{"role": "user", "content": "Reply with exactly: OK"}]


def check_chat(model: str, thinking: str) -> str:
    # Thinking on needs room to think before it can answer
    result = chat(PROMPT, model=model, thinking=thinking, max_tokens=300 if thinking == "on" else 10)
    answer = result.text.strip()
    if not answer:
        return f"⚠️  {result.latency_ms:>5} ms  → empty answer: reasoning used all tokens → try thinking 'off'"
    # A chat model should follow the instruction. Echoing the prompt (e.g. a translation
    # model) or rambling means it answered, but isn't usable for an agent.
    ok = answer.strip(" .!\"'").upper() == "OK"
    icon = "✅" if ok else "⚠️ "
    note = "" if ok else "  ← didn't follow the instruction: not a usable chat model"
    return f"{icon} {result.latency_ms:>5} ms  → {answer[:30]!r}{note}"


def safe_check(model: str, thinking: str) -> str:
    try:
        return check_chat(model, thinking)
    except AuthenticationError:
        sys.exit("❌ 401: NVIDIA_API_KEY is missing or wrong. Check backend/.env")
    except APIError as error:
        code = getattr(error, "status_code", "?")
        hint = "model not found / retired → pick another Free Endpoint model" if code in (404, 410) else error.message
        return f"❌ {code}: {hint}"[:80]


def list_models(text: str | None) -> None:
    """GET /v1/models: every model id the API lists for your key. Listing costs no credits.
    Listed doesn't guarantee usable (some are retired or need paid access) — use --try next."""
    ids = sorted(m.id for m in get_client().models.list())
    shown = [i for i in ids if not text or text.lower() in i.lower()]
    print("\n".join(shown) or "No model id matches.")
    print(f"\n{len(shown)} of {len(ids)} models. Test candidates with: --try <id> <id> ...")


def try_models(models: list[str], thinking: str) -> None:
    print(f"{'Model':<58} {'Thinking':<9} Result")
    print("─" * 110)
    for model in models:
        print(f"{model:<58} {thinking:<9} {safe_check(model, thinking)}")


def check_configured(s) -> None:
    # Group agents by (model, thinking) so a model shared by two agents is called once
    targets: dict[tuple[str, str], list[str]] = {}
    for agent in AgentName:
        llm = s.agent_llm(agent)
        targets.setdefault((llm.model, llm.thinking), []).append(agent.value)

    print(f"{'Agents':<24} {'Model':<46} {'Thinking':<9} Result")
    print("─" * 110)
    failures = 0
    for (model, thinking), agents in targets.items():
        status = safe_check(model, thinking)
        if not status.startswith("✅"):
            failures += 1
        print(f"{', '.join(agents):<24} {model:<46} {thinking:<9} {status}")

    try:
        vector = embed(["test"], input_type="query")[0]
        status = f"✅ vector length {len(vector)}"
    except APIError as error:
        failures += 1
        status = f"❌ {getattr(error, 'status_code', '?')}: {error.message}"[:80]
    print(f"{'embeddings':<24} {s.embedding_model:<46} {'—':<9} {status}")

    print("\nAll models OK." if not failures else f"\n{failures} model(s) not OK — update .env and run again.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Check NVIDIA models before the agents use them.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--list", nargs="?", const="", metavar="TEXT", help="list model ids (optionally containing TEXT)")
    group.add_argument("--try", dest="try_ids", nargs="+", metavar="ID", help="test these model ids (1 credit each)")
    parser.add_argument(
        "--thinking", choices=["on", "off", "default"], default="default",
        help="reasoning switch for --try (off for Nemotron / Qwen reasoning models)",
    )
    args = parser.parse_args()

    s = get_settings()
    if s.llm_mode != "live":
        sys.exit("LLM_MODE is 'mock'. Set LLM_MODE=live in .env to check the real models.")

    if args.list is not None:
        list_models(args.list)
    elif args.try_ids:
        try_models(args.try_ids, args.thinking)
    else:
        check_configured(s)


if __name__ == "__main__":
    main()
