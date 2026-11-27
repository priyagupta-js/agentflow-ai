"""Import all models so Base.metadata is complete (used by Alembic)."""

from app.models.agent_execution import AgentExecution
from app.models.ai_response import AIResponse
from app.models.kb_article import KBArticle
from app.models.pipeline_run import PipelineRun
from app.models.ticket import Ticket

__all__ = ["AIResponse", "AgentExecution", "KBArticle", "PipelineRun", "Ticket"]
