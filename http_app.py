"""Common FastAPI set-up for both backends: CORS, consistent error shape, request ids, size limits and a simple
per-client rate limit. Each phase calls create_app() with its own title and limits; nothing here imports a phase."""
from __future__ import annotations

import logging
import time
import uuid
from collections import defaultdict, deque
from typing import Callable, Iterable

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from bhasha_shared.errors import AppError
from bhasha_shared.settings import get_settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

MAX_JSON_BODY_BYTES = 2 * 1024 * 1024


def error_response(code: str, message: str, status: int, details=None, request_id: str | None = None) -> JSONResponse:
    body = {"error": {"code": code, "message": message, "details": details}}
    if request_id:
        body["error"]["request_id"] = request_id
    return JSONResponse(body, status_code=status)


def create_app(*, title: str, description: str, version: str, logger: str,
               limited_prefixes: Iterable[str] = (), upload_paths: Iterable[str] = (),
               upload_cap_bytes: Callable[[], int] | None = None) -> FastAPI:
    log = logging.getLogger(logger)
    app = FastAPI(title=title, description=description, version=version)
    settings = get_settings()
    # allow_credentials lets the Education service's login cookie travel with requests from the frontend's origin.
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_credentials=True,
                       allow_methods=["*"], allow_headers=["*"], expose_headers=["X-Request-ID"])
    limited = tuple(limited_prefixes)
    uploads = tuple(upload_paths)
    hits: dict[str, deque] = defaultdict(deque)
    last_sweep = [0.0]
    app.state.rate_hits, app.state.rate_last_sweep = hits, last_sweep  # exposed for tests

    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError):
        return error_response(exc.code, exc.message, exc.status_code, exc.details, getattr(request.state, "rid", None))

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError):
        problems = []
        for e in exc.errors():
            loc = ".".join(str(p) for p in e.get("loc", []) if p not in ("body", "query"))
            problems.append(f"{loc}: {e.get('msg')}" if loc else e.get("msg"))
        return error_response("invalid_input", "Some inputs are missing or invalid. " + "; ".join(problems[:5]), 422,
                              problems, getattr(request.state, "rid", None))

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        log.exception("Unhandled error: %s", type(exc).__name__)
        return error_response("server_error", "Something went wrong on the server. Please try again.", 500, None,
                              getattr(request.state, "rid", None))

    def _sweep(now: float) -> None:
        if now - last_sweep[0] < 60:
            return
        last_sweep[0] = now
        for key in [k for k, q in hits.items() if not q or now - q[-1] > 60]:
            del hits[key]

    @app.middleware("http")
    async def _limits(request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        request.state.rid = rid
        if request.method == "POST":
            length = request.headers.get("content-length")
            if length and length.isdigit():
                cap = upload_cap_bytes() if (upload_cap_bytes and request.url.path in uploads) else MAX_JSON_BODY_BYTES
                if int(length) > cap:
                    return error_response("request_too_large", "The request is too large.", 413, None, rid)
            if limited and request.url.path.startswith(limited):
                # In-memory, per-process limit: fine for one server process (see docs/SECURITY_AUDIT_REPORT.md).
                limit = get_settings().rate_limit_per_minute
                key = request.client.host if request.client else "unknown"
                now = time.monotonic()
                _sweep(now)
                q = hits[key]
                while q and now - q[0] > 60:
                    q.popleft()
                if len(q) >= limit:
                    return error_response("rate_limited", "Too many requests. Please wait a minute and try again.",
                                          429, None, rid)
                q.append(now)
        started = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = rid
        # Log method, path, status and time only: never request bodies, which may contain student content.
        if request.url.path not in ("/health",):
            log.info("%s %s %s %.0fms", request.method, request.url.path, response.status_code,
                     (time.perf_counter() - started) * 1000)
        return response

    return app
