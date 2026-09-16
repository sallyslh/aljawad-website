import asyncio
import json
import os

import redis.asyncio as redis
from fastapi import WebSocket

CHANNEL = "aljawad:events"


class ConnectionManager:
    """active_connections holds this process's own open socket handles.

    With REDIS_URL set: broadcast() publishes to Redis instead of pushing to
    those sockets directly, and every instance's _listen() loop (including
    the publisher's own) forwards each message to its local connections —
    that's what makes an order placed against one instance show up live on a
    staff device attached to another. Needed once more than one backend
    process is running.

    Without REDIS_URL (the common case for a single-instance-per-branch
    deployment — see the branch-architecture discussion): there's only ever
    one process, so broadcast() just pushes to active_connections directly,
    same as before Redis was introduced. No coordination layer needed when
    there's nothing else to coordinate with."""

    def __init__(self):
        self.active_connections: list[WebSocket] = []
        self._redis: redis.Redis | None = None
        self._listener_task: asyncio.Task | None = None

    async def start(self):
        redis_url = os.getenv("REDIS_URL")
        if not redis_url:
            return
        self._redis = redis.from_url(redis_url)
        await self._redis.ping()
        self._listener_task = asyncio.create_task(self._listen())

    async def stop(self):
        if self._listener_task:
            self._listener_task.cancel()
        if self._redis:
            await self._redis.aclose()

    async def _listen(self):
        pubsub = self._redis.pubsub()
        await pubsub.subscribe(CHANNEL)
        async for message in pubsub.listen():
            if message["type"] != "message":
                continue
            await self._send_local(json.loads(message["data"]))

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        if self._redis is None:
            await self._send_local(message)
        else:
            await self._redis.publish(CHANNEL, json.dumps(message))

    async def ping(self):
        """Used by /health — lets the load balancer detect a broken Redis
        connection instead of just an alive-but-useless process. A no-op
        when Redis isn't in use at all."""
        if self._redis is not None:
            await self._redis.ping()

    async def _send_local(self, message: dict):
        dead = []
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                dead.append(connection)
        for connection in dead:
            self.disconnect(connection)


manager = ConnectionManager()
