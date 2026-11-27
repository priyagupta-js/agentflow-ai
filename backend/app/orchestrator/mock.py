"""Deterministic pipeline that mimics the four agents without calling Claude.

Lets the frontend (Phase 4) be built against realistic runs, executions and drafts.
All heuristics come from config/mock_pipeline.yaml. Replaced by the live
orchestrator in Phase 5 via `pipeline.mode`.
"""

import asyncio
import json
import logging
import uuid
from collections.abc import Sequence
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import KeywordRule, MockPipelineConfig, Settings
from app.db.base import utcnow
from app.models import AIResponse, PipelineRun, Ticket
from app.models.enums import (
    AgentName,
    Priority,
    QAVerdict,
    RunStatus,
    Sentiment,
    TicketCategory,
    TicketStatus,
    Urgency,
)
from app.orchestrator.recorder import StepRecorder, StepResult
from app.repositories import ResponseRepository
from app.services.kb import KBService

logger = logging.getLogger(__name__)


def _first_match[R: KeywordRule](text: str, rules: Sequence[R]) -> tuple[R | None, list[str]]:
    for rule in rules:
        hits = [kw for kw in rule.keywords if kw.lower() in text]
        if hits:
            return rule, hits
    return None, []


class MockOrchestrator:
    def __init__(self, sessionmaker: async_sessionmaker[AsyncSession], settings: Settings) -> None:
        self.sessionmaker = sessionmaker
        self.settings = settings
        self.cfg: MockPipelineConfig = settings.mock_pipeline

    # --- helpers -------------------------------------------------------------------------

    def _tokens(self, payload: Any) -> int:
        return max(1, len(json.dumps(payload, default=str)) // self.cfg.chars_per_token)

    async def _simulate_latency(self) -> None:
        if self.cfg.step_delay_seconds > 0:
            await asyncio.sleep(self.cfg.step_delay_seconds)

    def _result(self, step_input: dict[str, Any], output: dict[str, Any]) -> StepResult:
        return StepResult(output, self._tokens(step_input), self._tokens(output))

    # --- agents --------------------------------------------------------------------------

    async def _classify(self, step_input: dict[str, Any]) -> StepResult:
        await self._simulate_latency()
        text = f"{step_input['subject']} {step_input['body']}".lower()

        cat_rule, cat_hits = _first_match(text, self.cfg.category_rules)
        pri_rule, pri_hits = _first_match(text, self.cfg.priority_rules)
        sent_rule, sent_hits = _first_match(text, self.cfg.sentiment_rules)

        priority = Priority(pri_rule.priority if pri_rule else self.cfg.default_priority)
        if priority in (Priority.CRITICAL, Priority.HIGH):
            urgency = Urgency.HIGH
        elif priority == Priority.LOW:
            urgency = Urgency.LOW
        else:
            urgency = Urgency(self.cfg.default_urgency)

        output = {
            "category": TicketCategory(
                cat_rule.category if cat_rule else self.cfg.default_category
            ).value,
            "priority": priority.value,
            "urgency": urgency.value,
            "sentiment": Sentiment(
                sent_rule.sentiment if sent_rule else self.cfg.default_sentiment
            ).value,
            "confidence": self.cfg.max_confidence if cat_rule else self.cfg.base_confidence,
            "reasoning": "Keyword match: " + (", ".join(cat_hits + pri_hits + sent_hits) or "none"),
            "matched_keywords": cat_hits,
        }
        return self._result(step_input, output)

    async def _retrieve(self, session: AsyncSession, step_input: dict[str, Any]) -> StepResult:
        await self._simulate_latency()
        # Classifier keywords are the most discriminative terms; fall back to the subject.
        query = " ".join(step_input["keywords"]) or step_input["subject"]
        hits = await KBService(session, self.settings).search(query)
        output = {
            "queries_used": [query],
            "articles": [
                {
                    "id": h.article.id,
                    "title": h.article.title,
                    "snippet": h.snippet,
                    "relevance": round(h.score, 4),
                }
                for h in hits
            ],
        }
        return self._result(step_input, output)

    async def _resolve(self, step_input: dict[str, Any]) -> StepResult:
        await self._simulate_latency()
        articles = step_input["articles"]
        hl = (self.settings.kb_snippet_highlight_start, self.settings.kb_snippet_highlight_end)

        def plain(snippet: str) -> str:
            return snippet.replace(hl[0], "").replace(hl[1], "")

        steps = [
            self.cfg.step_template.format(index=i, title=a["title"], snippet=plain(a["snippet"]))
            for i, a in enumerate(articles, start=1)
        ] or [self.cfg.no_articles_step]

        draft = self.cfg.response_template.format(
            customer_name=step_input["customer_name"],
            subject=step_input["subject"],
            steps="\n".join(steps),
        ).strip()
        confidence = min(
            self.cfg.max_confidence,
            self.cfg.base_confidence + self.cfg.confidence_per_article * len(articles),
        )
        output = {
            "draft_response": draft,
            "resolution_steps": steps,
            "cited_article_ids": [a["id"] for a in articles],
            "confidence": round(confidence, 2),
        }
        return self._result(step_input, output)

    async def _review(self, step_input: dict[str, Any]) -> StepResult:
        await self._simulate_latency()
        rule = self.cfg.escalate_on
        has_sources = bool(step_input["cited_article_ids"])
        issues: list[str] = []

        if step_input["priority"] == rule.priority and step_input["sentiment"] == rule.sentiment:
            issues.append(f"{rule.priority} priority with {rule.sentiment} sentiment")
        if step_input["confidence"] < self.settings.pipeline.min_confidence:
            issues.append("confidence below threshold")
        if not has_sources:
            issues.append("no supporting knowledge-base articles")

        verdict = QAVerdict.ESCALATE if issues else QAVerdict.PASS
        output = {
            "verdict": verdict.value,
            "scores": {"grounding": 5 if has_sources else 2, "completeness": 4, "tone": 5},
            "issues": issues,
        }
        return self._result(step_input, output)

    # --- pipeline ------------------------------------------------------------------------

    async def run(self, run_id: uuid.UUID) -> None:
        async with self.sessionmaker() as session:
            run = await session.get(PipelineRun, run_id)
            if run is None:
                logger.warning("Run not found; skipping", extra={"run_id": str(run_id)})
                return
            ticket = await session.get(Ticket, run.ticket_id)
            if ticket is None:
                return

            run.status = RunStatus.RUNNING
            run.started_at = utcnow()
            await session.commit()
            logger.info("Pipeline started", extra={"run_id": str(run_id), "mode": "mock"})

            try:
                await self._execute(session, run, ticket)
            except Exception as exc:
                logger.exception("Pipeline failed", extra={"run_id": str(run_id)})
                await session.rollback()
                await session.refresh(run)
                await session.refresh(ticket)
                run.status = RunStatus.FAILED
                run.error = f"{type(exc).__name__}: {exc}"
                ticket.status = TicketStatus.FAILED
            finally:
                run.finished_at = utcnow()
                if run.started_at is not None:
                    run.duration_ms = int((run.finished_at - run.started_at).total_seconds() * 1000)
                await session.commit()
                logger.info(
                    "Pipeline finished",
                    extra={"run_id": str(run_id), "status": run.status.value},
                )

    async def _execute(self, session: AsyncSession, run: PipelineRun, ticket: Ticket) -> None:
        recorder = StepRecorder(session, self.settings, run)

        # 1. Classification
        cls_in = {"subject": ticket.subject, "body": ticket.body}
        classification = await recorder.record(
            AgentName.CLASSIFIER, cls_in, lambda: self._classify(cls_in)
        )
        ticket.category = TicketCategory(classification["category"])
        ticket.priority = Priority(classification["priority"])
        ticket.urgency = Urgency(classification["urgency"])
        ticket.sentiment = Sentiment(classification["sentiment"])
        await session.commit()

        # 2. Knowledge retrieval
        ret_in = {"subject": ticket.subject, "keywords": classification["matched_keywords"]}
        retrieval = await recorder.record(
            AgentName.RETRIEVER, ret_in, lambda: self._retrieve(session, ret_in)
        )

        # 3. Resolution
        res_in = {
            "subject": ticket.subject,
            "customer_name": ticket.customer_name,
            "articles": retrieval["articles"],
        }
        resolution = await recorder.record(
            AgentName.RESOLVER, res_in, lambda: self._resolve(res_in)
        )

        # 4. Quality review
        rev_in = {
            "priority": classification["priority"],
            "sentiment": classification["sentiment"],
            "confidence": resolution["confidence"],
            "cited_article_ids": resolution["cited_article_ids"],
        }
        review = await recorder.record(AgentName.REVIEWER, rev_in, lambda: self._review(rev_in))

        # Persist the draft for human review (never auto-sent).
        responses = ResponseRepository(session)
        verdict = QAVerdict(review["verdict"])
        await responses.add(
            AIResponse(
                ticket_id=ticket.id,
                run_id=run.id,
                version=await responses.next_version(ticket.id),
                draft_body=resolution["draft_response"],
                confidence=resolution["confidence"],
                qa_verdict=verdict,
                qa_scores_json={**review["scores"], "issues": review["issues"]},
                cited_article_ids=resolution["cited_article_ids"],
            )
        )
        ticket.status = (
            TicketStatus.ESCALATED
            if verdict == QAVerdict.ESCALATE
            else TicketStatus.PENDING_APPROVAL
        )
        run.status = RunStatus.SUCCEEDED
