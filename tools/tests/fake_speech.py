"""A fake TartuNLP speech server on localhost: tests never reach the real one."""

import json
import math
import struct
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

SPEAKERS = [
    {"name": n, "languages": ["est"]} for n in ("mari", "kalev", "liivika", "indrek", "albert")
] + [{"name": "sulev", "languages": ["vro"]}]


def wav(seconds: float = 0.5, rate: int = 22050) -> bytes:
    """A mono 32-bit float WAV of a tone, in the shape the real API answers."""
    n = int(seconds * rate)
    data = b"".join(struct.pack("<f", 0.3 * math.sin(i / 20)) for i in range(n))
    fmt = struct.pack("<HHIIHH", 3, 1, rate, rate * 4, 4, 32)
    body = b"WAVE" + b"fmt " + struct.pack("<I", 16) + fmt + b"data" + struct.pack("<I", len(data))
    return b"RIFF" + struct.pack("<I", len(body) + len(data)) + body + data


class FakeSpeech:
    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []
        self.failures: list[int] = []  # statuses to answer with before succeeding, in order
        self.fail_texts: set[str] = set()  # texts that always answer 400
        self.delay = 0.0
        self.retry_after: int | None = None
        self.active = 0
        self.max_active = 0
        self._lock = threading.Lock()
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args: object) -> None:
                pass

            def _send(self, status: int, body: bytes, kind: str = "application/json") -> None:
                self.send_response(status)
                self.send_header("Content-Type", kind)
                self.send_header("Content-Length", str(len(body)))
                if status == 429 and outer.retry_after is not None:
                    self.send_header("Retry-After", str(outer.retry_after))
                self.end_headers()
                self.wfile.write(body)

            def do_GET(self) -> None:
                self._send(200, json.dumps({"speakers": SPEAKERS}).encode())

            def do_POST(self) -> None:
                request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                with outer._lock:
                    outer.requests.append(request)
                    outer.active += 1
                    outer.max_active = max(outer.max_active, outer.active)
                    failure = outer.failures.pop(0) if outer.failures else None
                try:
                    time.sleep(outer.delay)
                    if request["text"] in outer.fail_texts:
                        self._send(400, b'{"detail":"no"}')
                    elif failure:
                        self._send(failure, b'{"detail":"busy"}')
                    else:
                        self._send(200, wav(), "audio/wav")
                finally:
                    with outer._lock:
                        outer.active -= 1

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}/v2"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def close(self) -> None:
        self.server.shutdown()
        self.server.server_close()
