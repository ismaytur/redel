"""generate: the missing audio files, then each sentence's `audio` field; prune: unused files."""

import json
import os
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

from content_check.load import Ladder, load

from .clips import Clip, sentence_clip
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


def _ladders(root: Path) -> list[Ladder]:
    content = load(root)
    if content.problems:
        shown = "\n".join(str(p) for p in sorted(content.problems)[:10])
        raise AudioError(f"the content doesn't fit the format; fix it first:\n{shown}")
    return [ladder for unit in content.units for ladder in unit.ladders]


def _clips(ladders: list[Ladder]) -> list[tuple[Ladder, dict, Clip]]:
    return [(lad, s, sentence_clip(s)) for lad in ladders for s in lad.data["sentences"]]


def _write_atomic(path: Path, data: bytes) -> None:
    """A file is whole or absent, so a stopped run resumes where it stopped."""
    temp = path.with_name(path.name + ".part")
    temp.write_bytes(data)
    os.replace(temp, path)


def _make(clip: Clip, client: Client, folder: Path) -> None:
    _write_atomic(folder / clip.name, wav_to_mp3(client.synthesize(clip)))


def generate(root: Path, client: Client, say: Callable[[str], None] = print) -> Report:
    ladders = _ladders(root)
    clips = _clips(ladders)
    voices = client.voices()
    unknown = sorted({c.voice for _, _, c in clips} - voices)
    if unknown:
        raise AudioError(f"the service has no voice {', '.join(unknown)}")

    folder = root / "audio"
    folder.mkdir(exist_ok=True)
    for stale in folder.glob("*.part"):
        stale.unlink()
    wanted = {c.name: c for _, _, c in clips}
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

    for ladder in ladders:
        changed = False
        for sentence in ladder.data["sentences"]:
            name = sentence_clip(sentence).name
            if (folder / name).is_file() and sentence.get("audio") != name:
                sentence["audio"] = name
                changed = True
                report.fields_written += 1
        if changed:
            text = json.dumps(ladder.data, ensure_ascii=False, indent=2) + "\n"
            ladder.path.write_text(text, encoding="utf-8")
    return report


def prune(root: Path) -> list[str]:
    """Removes the files in content/audio/ no sentence uses; only when every sentence is current."""
    clips = _clips(_ladders(root))
    stale = [s["id"] for _, s, c in clips if s.get("audio") != c.name]
    if stale:
        raise AudioError(
            f"run ./redel audio first: {len(stale)} sentences are not current, such as {stale[0]}"
        )
    used = {c.name for _, _, c in clips}
    removed = sorted(p.name for p in (root / "audio").glob("*.mp3") if p.name not in used)
    for name in removed:
        (root / "audio" / name).unlink()
    return removed
