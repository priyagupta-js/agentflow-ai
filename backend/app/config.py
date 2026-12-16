"""App settings, loaded from environment variables / the .env file.

This is the ONLY place the backend reads configuration. Everything else imports
`get_settings()`. If a required value is missing, the app refuses to start.
"""

from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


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

    # --- NVIDIA API (OpenAI-compatible) ---
    nvidia_api_key: SecretStr  # SecretStr hides the value if settings are printed/logged
    nvidia_base_url: str
    chat_model: str
    # Reasoning models (e.g. Nemotron) "think" before answering. Thinking makes them
    # slower and uses output tokens; off = direct answers. Agents can override per call.
    chat_enable_thinking: bool
    embedding_model: str
    llm_timeout_seconds: float
    llm_max_retries: int  # the openai SDK retries 429/5xx with backoff automatically

    # --- Seed data ---
    seed_data_dir: str


@lru_cache  # read .env once, then reuse the same object
def get_settings() -> Settings:
    return Settings()
