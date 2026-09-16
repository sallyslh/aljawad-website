import logging
import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi import WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from logging_config import configure_logging

configure_logging()
logger = logging.getLogger("aljawad")

from auth import get_staff_from_token
from rate_limit import limiter
from websocket.manager import manager
from database import engine, get_db
from routes.auth import router as auth_router
from routes.orders import router as orders_router
from routes.requests import router as requests_router
from routes.bot import router as bot_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    await manager.start()
    yield
    await manager.stop()


app = FastAPI(title="Al Jawad Restaurant API", lifespan=lifespan)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.monotonic()
    response = await call_next(request)
    duration_ms = round((time.monotonic() - start) * 1000, 1)
    logger.info(
        "request",
        extra={
            "method": request.method,
            "path": request.url.path,
            "status_code": response.status_code,
            "duration_ms": duration_ms,
        },
    )
    return response


@app.exception_handler(Exception)
async def log_unhandled_exceptions(request: Request, exc: Exception):
    logger.error(
        "unhandled_exception",
        exc_info=exc,
        extra={"method": request.method, "path": request.url.path},
    )
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})

# Without this, the browser blocks every request from the frontend (a
# different port = a different "origin" as far as browsers are concerned).
# The regex covers any local-network address (192.168.x.x on Vite's usual
# ports) since that changes whenever this machine joins a different WiFi —
# it happened twice already during development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        # The deployed frontend (S3 static website hosting) — a different
        # origin from the backend's own EC2 address, so it needs to be
        # explicitly allowed the same way localhost is.
        "http://aljawad-restaurant-app.s3-website.eu-central-1.amazonaws.com",
    ],
    allow_origin_regex=r"http://192\.168\.\d{1,3}\.\d{1,3}:517[34]",
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(orders_router)
app.include_router(requests_router)
app.include_router(bot_router)


@app.get("/health")
async def health():
    """Checked by the load balancer to decide whether this instance should
    keep receiving traffic — a process that's alive but can't reach its
    database or Redis is not actually healthy."""
    problems = []

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        logger.error("health_check_db_failed", exc_info=True)
        problems.append("database")

    try:
        await manager.ping()
    except Exception:
        logger.error("health_check_redis_failed", exc_info=True)
        problems.append("redis")

    if problems:
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "failing": problems},
        )
    return {"status": "ok"}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = "", db: Session = Depends(get_db)):
    try:
        get_staff_from_token(token, db)
    except HTTPException:
        await websocket.close(code=4401)
        return
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()  # keeps the connection open; content is ignored
    except WebSocketDisconnect:
        manager.disconnect(websocket)
