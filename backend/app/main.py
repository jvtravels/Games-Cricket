import logging
import threading
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import Engine, text
from sqlalchemy.exc import SQLAlchemyError

from app.api.careers import router as careers
from app.api.market import router as market
from app.api.squad import router as squad
from app.api.staff import router as staff
from app.api.support import router as support
from app.api.v1 import router as v1
from app.config import settings
from app.core.errors import ApiError, Reason
from app.db import make_engine
from app.security import JwksResolver, Verifier


def create_app(engine: Engine | None = None, verifier: Verifier | None = None) -> FastAPI:
    if verifier is None and settings.environment not in ("local", "test") and not (
        settings.jwks_url and settings.jwt_issuer
    ):
        raise RuntimeError("JWKS_URL and JWT_ISSUER are required outside local/test")
    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        stop = threading.Event()
        threads: list[threading.Thread] = []
        if settings.embedded_worker:  # free hosting only; see Settings.embedded_worker
            from app.workers.runner import start_embedded
            threads = start_embedded(stop)
        yield
        stop.set()
        for t in threads:
            t.join(timeout=20)

    # The interactive API docs list every route; show them only where no real players are (fail closed).
    docs = settings.environment in ("local", "test", "staging")
    app = FastAPI(title="Boundary API", version="0.1.0", lifespan=lifespan,
                  docs_url="/docs" if docs else None, redoc_url="/redoc" if docs else None,
                  openapi_url="/openapi.json" if docs else None)
    app.state.engine = engine or make_engine(settings.database_url)
    app.state.verifier = verifier or Verifier(JwksResolver(settings.jwks_url), settings.jwt_issuer,
                                              settings.jwt_audience)

    origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
    if origins:
        app.add_middleware(
            CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
            allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Correlation-Id"],
            expose_headers=["X-Correlation-Id", "Idempotent-Replayed"], max_age=600)

    @app.middleware("http")
    async def correlation(request: Request, call_next):  # type: ignore[no-untyped-def]
        request.state.cid = request.headers.get("x-correlation-id") or uuid.uuid4().hex
        resp = await call_next(request)
        resp.headers["x-correlation-id"] = request.state.cid
        return resp

    @app.exception_handler(ApiError)
    async def api_error(request: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(exc.body(request.state.cid), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def invalid(request: Request, exc: RequestValidationError) -> JSONResponse:
        err = ApiError(422, Reason.INVALID, "Request is invalid.",
                       details={"fields": [".".join(map(str, e["loc"][1:])) for e in exc.errors()]})
        return JSONResponse(err.body(request.state.cid), status_code=422)

    @app.get("/health")
    @app.get("/health/live")
    def live() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/health/ready")
    def ready(request: Request) -> JSONResponse:
        try:
            with request.app.state.engine.connect() as c:
                c.execute(text("select 1"))
            return JSONResponse({"status": "ok"})
        except SQLAlchemyError as e:
            # class names only: the message can contain connection details
            orig = getattr(e, "orig", None)
            kind = type(orig).__name__ if orig is not None else type(e).__name__
            logging.getLogger("boundary.health").error("db check failed: %s / %s", type(e).__name__, kind)
            return JSONResponse({"status": "unavailable", "error": kind}, status_code=503)

    @app.get("/health/worker")
    def worker(request: Request) -> JSONResponse:
        """503 when no worker has beaten within 120 s (jobs would silently stop settling)."""
        try:
            with request.app.state.engine.connect() as c:
                age = c.execute(text("select extract(epoch from (now() - max(beat_at))) "
                                     "from worker_heartbeats")).scalar_one()
        except SQLAlchemyError:
            return JSONResponse({"status": "unavailable"}, status_code=503)
        if age is None or float(age) > 120:
            return JSONResponse({"status": "stale"}, status_code=503)
        return JSONResponse({"status": "ok", "age_seconds": int(age)})

    app.include_router(v1)
    app.include_router(market)
    app.include_router(squad)
    app.include_router(staff)
    app.include_router(careers)
    app.include_router(support)
    return app


app = create_app()
