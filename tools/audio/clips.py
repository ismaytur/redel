"""What gets spoken: a clip is a text, a voice and a speed; its file name is a hash of the three."""

import hashlib
from dataclasses import dataclass
from typing import Any

# Rotation for sentences, by the sentence's number: inserting a sentence changes no other's voice.
VOICES = ("mari", "kalev", "liivika", "indrek")
SPEED = 1.0


@dataclass(frozen=True)
class Clip:
    text: str
    voice: str
    speed: float = SPEED

    @property
    def name(self) -> str:
        """Changed text, voice or speed is a new name, so a new file."""
        key = "\n".join([self.voice, f"{self.speed:g}", self.text])
        return hashlib.sha256(key.encode("utf-8")).hexdigest()[:16] + ".mp3"


def voice_for(sentence_id: str) -> str:
    """The voice of `u01-l01-s03`: the rotation's third."""
    number = int(sentence_id.rsplit("-s", 1)[1])
    return VOICES[number % len(VOICES)]


def sentence_clip(sentence: dict[str, Any]) -> Clip:
    return Clip(text=sentence["et"], voice=voice_for(sentence["id"]))


def sound_clips(pair: dict[str, Any]) -> list[tuple[dict[str, Any], Clip]]:
    """A pair's words in its one voice, so only the sound differs; a phrase is spoken whole."""
    return [
        (item, Clip(text=item.get("phrase", item)["et"], voice=pair["voice"]))
        for item in pair["items"]
    ]
