"""The command: what it prints and its exit code, and its speed on a full course."""

import json
import shutil
import time
from pathlib import Path

import pytest
from estnltk.vabamorf.morf import synthesize

from content_check.__main__ import main
from content_check.morph import Morph

from .conftest import FIXTURE

REPO = Path(__file__).resolve().parents[2]


def test_a_passing_check_says_so_and_exits_0(capsys: pytest.CaptureFixture[str]) -> None:
    assert main([str(FIXTURE)]) == 0
    assert "content check passed: 5 sentences in 1 ladders" in capsys.readouterr().out


def test_a_failing_check_lists_problems_and_exits_1(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = tmp_path / "content"
    shutil.copytree(FIXTURE, root)
    (root / "audio" / "u01-l01-s01.mp3").unlink()
    assert main([str(root)]) == 1
    out = capsys.readouterr().out
    assert "content/units/u01/u01-l01.json, sentence u01-l01-s01: has the audio file" in out
    assert "content check failed: 1 problems" in out


def test_vabamorf_reads_thousands_of_distinct_forms_in_seconds(morph: Morph) -> None:
    """Every anchor word in three case forms: uncached, as a full course's words would be."""
    anchors = {
        word
        for path in (REPO / "content" / "units").glob("*/unit.json")
        for field in json.loads(path.read_text(encoding="utf-8"))["anchors"]
        for word in field["words"]
    }
    forms = set(anchors)
    for anchor in anchors:
        for form in ("sg in", "pl p", "sg ad"):
            forms.update(synthesize(anchor, form))
    fresh = Morph()
    started = time.perf_counter()
    for form in forms:
        fresh.readings(form)
    took = time.perf_counter() - started
    assert len(forms) > 3000
    assert took < 10, f"{took:.1f} s for {len(forms)} forms"


def test_two_thousand_sentences_check_in_seconds(tmp_path: Path) -> None:
    """The rules over a course-sized load (80 ladders of 25). Its words repeat, so this times the
    rules; the test above times Vabamorf itself. 40 s is several times the normal time: a real
    slowdown fails it, a busy machine does not."""
    root = tmp_path / "content"
    shutil.copytree(FIXTURE, root)
    unit_path = root / "units" / "u01" / "unit.json"
    unit = json.loads(unit_path.read_text(encoding="utf-8"))
    ladder_text = (root / "units/u01/u01-l01.json").read_text(encoding="utf-8")
    sentences = json.loads(ladder_text)["sentences"]
    unit["ladders"] = []
    for li in range(1, 81):
        lid = f"u01-l{li:02d}"
        unit["ladders"].append({"id": lid, "title": "x", "kind": "step", "sentences": 25})
        ladder = []
        for si in range(1, 26):
            sentence = json.loads(json.dumps(sentences[si % 5]))
            sentence["id"] = f"{lid}-s{si:02d}"
            ladder.append(sentence)
        path = root / "units" / "u01" / f"{lid}.json"
        path.write_text(json.dumps({"id": lid, "sentences": ladder}), encoding="utf-8")
    unit["ladders"][-1]["kind"] = "story"
    unit_path.write_text(json.dumps(unit), encoding="utf-8")
    started = time.perf_counter()
    main([str(root)])
    took = time.perf_counter() - started
    assert took < 40, f"{took:.1f} s"
