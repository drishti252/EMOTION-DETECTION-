"""Request-body size limits that keep uploads in memory (spec section 5.4: never written to disk).

Starlette's multipart parser spools file parts larger than 1 MB to a temporary file on disk.
The spool threshold is raised above the largest allowed body, and bodies above the per-route
limit are rejected with 413 before they are parsed, so an upload can never reach the disk.
"""

from __future__ import annotations

import json

from starlette.exceptions import HTTPException
from starlette.formparsers import MultiPartParser
from starlette.types import ASGIApp, Message, Receive, Scope, Send

MULTIPART_OVERHEAD = 64 * 1024  # boundaries, headers and small form fields


def keep_uploads_in_memory(max_body_bytes: int) -> None:
    MultiPartParser.spool_max_size = max(MultiPartParser.spool_max_size, max_body_bytes + 1024 * 1024)


class BodySizeLimitMiddleware:
    """Rejects POST bodies above a per-path limit with the standard error shape (413 FILE_TOO_LARGE)."""

    def __init__(self, app: ASGIApp, limits: dict[str, int], message: str) -> None:
        self.app = app
        self.limits = limits
        self.message = message

    async def _reject(self, send: Send) -> None:
        body = json.dumps({"error": {"code": "FILE_TOO_LARGE", "message": self.message}}).encode()
        await send({"type": "http.response.start", "status": 413,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode()),
                                (b"connection", b"close")]})
        await send({"type": "http.response.body", "body": body})

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        limit = self.limits.get(scope.get("path", "")) if scope["type"] == "http" and scope["method"] == "POST" else None
        if limit is None:
            await self.app(scope, receive, send)
            return

        headers = dict(scope.get("headers") or [])
        declared = headers.get(b"content-length")
        if declared is not None and declared.isdigit() and int(declared) > limit:
            await self._reject(send)
            return

        received = 0

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    # An HTTPException passes through FastAPI's body parsing unchanged and is rendered
                    # by the app's handler as {"error": {"code": "FILE_TOO_LARGE", ...}}.
                    raise HTTPException(status_code=413, detail=self.message)
            return message

        await self.app(scope, limited_receive, send)
