import uuid
from typing import Protocol


class Orchestrator(Protocol):
    """Runs the multi-agent pipeline for an already-created (queued) PipelineRun.

    Implementations open their own DB session: they run in the background,
    after the HTTP request that created the run has finished.
    """

    async def run(self, run_id: uuid.UUID) -> None: ...
