"""Typed application settings.

Sources (highest priority first):
1. Environment variables
2. `.env` file
3. YAML config files (paths given by AGENT_CONFIG_PATH / PRICING_CONFIG_PATH)

No other module should read os.environ or contain tunable literals.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import BaseModel, SecretStr
from pydantic_settings import (
    BaseSettings,
    PydanticBaseSettingsSource,
    SettingsConfigDict,
    YamlConfigSettingsSource,
)

ENV_FILE = ".env"


class AgentConfig(BaseModel):
    model: str
    max_tokens: int
    temperature: float
    prompt_version: str


class PipelineConfig(BaseModel):
    max_retrieval_tool_calls: int
    kb_search_top_k: int
    max_revisions: int
    min_confidence: float
    llm_max_retries: int
    llm_timeout_seconds: float


class ModelPricing(BaseModel):
    input_per_mtok: float
    output_per_mtok: float


class _ConfigPaths(BaseSettings):
    """Bootstrap: resolve YAML config locations from env/.env before loading Settings."""

    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")

    agent_config_path: Path
    pricing_config_path: Path


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_nested_delimiter="__",
        extra="ignore",
    )

    # App
    app_name: str
    app_version: str
    app_env: str
    log_level: str
    api_v1_prefix: str

    # Server
    backend_host: str
    backend_port: int

    # Infra
    database_url: str
    cors_origins: list[str]
    anthropic_api_key: SecretStr | None = None  # optional so tests run without a key

    # Config file locations
    agent_config_path: Path
    pricing_config_path: Path

    # Loaded from YAML
    agents: dict[str, AgentConfig]
    pipeline: PipelineConfig
    pricing: dict[str, ModelPricing]

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        paths = _ConfigPaths()  # type: ignore[call-arg]
        yaml_settings = YamlConfigSettingsSource(
            settings_cls,
            yaml_file=[paths.agent_config_path, paths.pricing_config_path],
        )
        return init_settings, env_settings, dotenv_settings, yaml_settings, file_secret_settings


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
