"""TartuNLP's speech API: polite (a timeout, retries with backoff), standard library only."""

import json
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass, field

from .clips import Clip

API_URL = "https://api.tartunlp.ai/text-to-speech/v2"
TIMEOUT = 60  # seconds, per request
RETRIES = 4  # after the first try
BACKOFF = 2.0  # seconds, doubled each retry
MAX_WAIT = 60.0  # seconds: the longest a Retry-After can make a run wait
RETRY_STATUS = {408, 425, 429, 500, 502, 503, 504}


class SpeechError(Exception):
    pass


@dataclass
class Client:
    url: str = API_URL
    timeout: float = TIMEOUT
    retries: int = RETRIES
    backoff: float = BACKOFF
    sleep: Callable[[float], None] = field(default=time.sleep, repr=False)

    def voices(self) -> set[str]:
        """The Estonian speakers the service has."""
        body = json.loads(self._request(urllib.request.Request(self.url)))
        return {s["name"] for s in body["speakers"] if "est" in s["languages"]}

    def synthesize(self, clip: Clip) -> bytes:
        """The clip as WAV bytes."""
        payload = json.dumps({"text": clip.text, "speaker": clip.voice, "speed": clip.speed})
        request = urllib.request.Request(
            self.url,
            data=payload.encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        return self._request(request)

    def _request(self, request: urllib.request.Request) -> bytes:
        delay = self.backoff
        for attempt in range(self.retries + 1):
            wait = delay
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    return response.read()
            except urllib.error.HTTPError as error:
                if error.code not in RETRY_STATUS:
                    raise SpeechError(f"the service answered {error.code}") from error
                retry_after = error.headers.get("Retry-After", "")
                if retry_after.isdigit():
                    wait = min(max(wait, float(retry_after)), MAX_WAIT)
                failure = f"the service answered {error.code}"
            except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
                failure = f"no answer from the service ({error})"
            if attempt == self.retries:
                raise SpeechError(f"{failure}, after {attempt + 1} tries")
            self.sleep(wait)
            delay *= 2
        raise AssertionError("unreachable")
