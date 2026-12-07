"""generate: the missing audio files, then each sentence's `audio` field; prune: unused files."""

import json
import os
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from content_check.load import Content, load

from .clips import Clip, sentence_clip, sound_clips
from .encode import EncodeError, wav_to_mp3
from .tts import Client, SpeechError

WORKERS = 2  # requests at a time


class AudioError(Exception):
    pass


@dataclass
class Report:
    generated: list[str] = field(default_factory=list)
    kept: int = 0
    fields_written: int = 0
    failed: dict[str, str] = field(default_factory=dict)  # file name -> why


def _content(root: Path) -> Content:
    content = load(root)
    if content.problems:
        shown = "\n".join(str(p) for p in sorted(content.problems)[:10])
        raise AudioError(f"the content doesn't fit the format; fix it first:\n{shown}")
    return content


@dataclass
class Source:
    """A content file and what is spoken from it: each entry that takes an `audio` field."""

    path: Path
    data: dict[str, Any]
    spoken: list[tuple[dict[str, Any], Clip]]


def _sources(root: Path) -> list[Source]:
    content = _content(root)
    sources = [
        Source(lad.path, lad.data, [(s, sentence_clip(s)) for s in lad.data["sentences"]])
        for unit in content.units
        for lad in unit.ladders
    ]
    if content.sounds is not None:
        pairs = [p for group in content.sounds.data["groups"] for p in group["pairs"]]
        spoken = [entry for pair in pairs for entry in sound_clips(pair)]
        sources.append(Source(content.sounds.path, content.sounds.data, spoken))
    return sources


def _write_atomic(path: Path, data: bytes) -> None:
    """A file is whole or absent, so a stopped run resumes where it stopped."""
    temp = path.with_name(path.name + ".part")
    temp.write_bytes(data)
    os.replace(temp, path)


def _make(clip: Clip, client: Client, folder: Path) -> None:
    _write_atomic(folder / clip.name, wav_to_mp3(client.synthesize(clip)))


def generate(root: Path, client: Client, say: Callable[[str], None] = print) -> Report:
    sources = _sources(root)
    clips = [clip for source in sources for _, clip in source.spoken]
    voices = client.voices()
    unknown = sorted({c.voice for c in clips} - voices)
    if unknown:
        raise AudioError(f"the service has no voice {', '.join(unknown)}")

    folder = root / "audio"
    folder.mkdir(exist_ok=True)
    for stale in folder.glob("*.part"):
        stale.unlink()
    wanted = {c.name: c for c in clips}
    missing = [c for name, c in sorted(wanted.items()) if not (folder / name).is_file()]
    report = Report(kept=len(wanted) - len(missing))

    def work(clip: Clip) -> None:
        try:
            _make(clip, client, folder)
        except (SpeechError, EncodeError) as error:
            report.failed[clip.name] = f'"{clip.text}" ({clip.voice}): {error}'
            return
        report.generated.append(clip.name)
        say(f"{len(report.generated)}/{len(missing)} {clip.name}  {clip.voice}: {clip.text}")

    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        list(pool.map(work, missing))

    for source in sources:
        changed = False
        for entry, clip in source.spoken:
            if (folder / clip.name).is_file() and entry.get("audio") != clip.name:
                entry["audio"] = clip.name
                changed = True
                report.fields_written += 1
        if changed:
            text = json.dumps(source.data, ensure_ascii=False, indent=2) + "\n"
            source.path.write_text(text, encoding="utf-8")
    return report


def prune(root: Path) -> list[str]:
    """Removes the files in content/audio/ nothing uses; only when every entry is current."""
    spoken = [entry for source in _sources(root) for entry in source.spoken]
    stale = [e.get("id", c.text) for e, c in spoken if e.get("audio") != c.name]
    if stale:
        raise AudioError(
            f"run ./redel audio first: {len(stale)} sentences are not current, such as {stale[0]}"
        )
    used = {c.name for _, c in spoken}
    removed = sorted(p.name for p in (root / "audio").glob("*.mp3") if p.name not in used)
    for name in removed:
        (root / "audio" / name).unlink()
    return removed
