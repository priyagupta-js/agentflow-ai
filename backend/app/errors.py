"""Business errors raised by services, turned into HTTP responses in one place.

Services don't know about HTTP; they just raise NotFoundError / ConflictError.
main.py maps them to 404 / 409 with a consistent JSON body: {"detail": "..."}.
"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class NotFoundError(Exception):
    """The thing you asked for doesn't exist → 404."""


class ConflictError(Exception):
    """The request is valid but not allowed in the current state → 409.
    Example: sending a reply that was already sent."""


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(NotFoundError)
    async def _not_found(_: Request, exc: NotFoundError) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(ConflictError)
    async def _conflict(_: Request, exc: ConflictError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})
