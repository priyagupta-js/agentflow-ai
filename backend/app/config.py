"""App settings, loaded from environment variables / the .env file.

This is the ONLY place the backend reads configuration. Everything else imports
`get_settings()`. If a required value is missing, the app refuses to start.
"""

from dataclasses import dataclass
from enum import StrEnum
from functools import lru_cache
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

# "on" / "off" send Nemotron's reasoning switch; "default" sends nothing
# (use it for models without a reasoning mode, e.g. Mistral or Llama).
Thinking = Literal["on", "off", "default"]


class AgentName(StrEnum):
    CLASSIFIER = "classifier"
    RETRIEVER = "retriever"
    RESOLVER = "resolver"
    REVIEWER = "reviewer"


@dataclass(frozen=True)
class AgentLLM:
    """Which model an agent calls, and whether to turn reasoning on."""

    model: str
    thinking: Thinking


class Settings(BaseSettings):
    # Read values from backend/.env; ignore keys this class doesn't define.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- App ---
    app_name: str
    app_version: str
    app_env: str
    api_prefix: str
    cors_origins: list[str]  # JSON list in .env, e.g. ["http://localhost:3000"]

    # --- Database ---
    database_url: str  # e.g. sqlite:///./agentflow.db
    db_echo: bool  # True = print every SQL statement (great for learning)

    # --- Pagination ---
    default_page_size: int
    max_page_size: int

    # --- LLM mode ---
    # live = real NVIDIA calls (uses credits) · mock = fake answers, no network, 0 credits
    llm_mode: Literal["live", "mock"]
    mock_latency_ms: int  # mock calls sleep this long, so the UI shows real "running" states
    mock_embedding_dim: int  # length of fake embedding vectors

    # --- NVIDIA API (OpenAI-compatible) ---
    nvidia_api_key: SecretStr  # SecretStr hides the value if settings are printed/logged
    nvidia_base_url: str
    llm_timeout_seconds: float
    llm_max_retries: int  # the openai SDK retries 429/5xx with backoff automatically

    # Default chat model (scripts, and any agent whose model is left empty)
    chat_model: str
    chat_thinking: Thinking

    # One model per agent (Phase 5). Empty = use CHAT_MODEL.
    classifier_model: str
    classifier_thinking: Thinking
    retriever_model: str
    retriever_thinking: Thinking
    resolver_model: str
    resolver_thinking: Thinking
    reviewer_model: str
    reviewer_thinking: Thinking

    embedding_model: str

    # --- Seed data ---
    seed_data_dir: str

    def agent_llm(self, agent: AgentName) -> AgentLLM:
        model = getattr(self, f"{agent}_model") or self.chat_model
        return AgentLLM(model=model, thinking=getattr(self, f"{agent}_thinking"))


@lru_cache  # read .env once, then reuse the same object
def get_settings() -> Settings:
    return Settings()
