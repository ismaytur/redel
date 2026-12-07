"""The curriculum's data in content/ is what docs/curriculum.md says."""

import json
import shutil
from pathlib import Path

import pytest

from content_check.curriculum import compare, write
from content_check.curriculum_md import CurriculumError, parse
from content_check.load import load

REPO = Path(__file__).resolve().parents[2]
DOC = REPO / "docs" / "curriculum.md"
CONTENT = REPO / "content"


def test_the_document_gives_the_curriculums_totals() -> None:
    patterns, units = parse(DOC.read_text(encoding="utf-8"))
    kinds = [p["kind"] for p in patterns["patterns"]]
    ladders = [lad for unit in units.values() for lad in unit["ladders"]]
    assert (len(kinds), kinds.count("P"), kinds.count("R")) == (95, 83, 12)
    assert len(units) == 12
    assert len(ladders) == 160
    assert sum(lad["sentences"] for lad in ladders) == 3613
    assert [lad["kind"] for lad in ladders].count("story") == 12
    assert sum(len(f["words"]) for u in units.values() for f in u["anchors"]) == 1239
    assert units["u01"]["length"] == {"min": 2, "max": 7}
    assert units["u12"]["length"] == {"min": 6, "max": 16}
    assert units["u09"]["phrases"] == []
    assert "palun korrake" in units["u01"]["phrases"]


def test_a_document_without_the_pattern_table_is_refused() -> None:
    text = DOC.read_text(encoding="utf-8")
    without = "\n".join(line for line in text.splitlines() if not line.startswith("| 1"))
    with pytest.raises(CurriculumError):
        parse(without.replace("| `", "|"))


def test_content_matches_the_curriculum() -> None:
    assert compare(load(CONTENT), DOC) == []


def test_content_that_drifts_from_the_curriculum_is_refused(tmp_path: Path) -> None:
    root = tmp_path / "content"
    shutil.copytree(CONTENT, root, ignore=shutil.ignore_patterns("audio"))
    path = root / "patterns.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    data["patterns"][0]["kind"] = "R"
    path.write_text(json.dumps(data), encoding="utf-8")
    (root / "units" / "u12" / "unit.json").unlink()
    messages = [str(p) for p in compare(load(root), DOC)]
    assert messages == [
        'content/patterns.json: pattern "sounds": kind differs from docs/curriculum.md '
        "(run ./redel content:curriculum)",
        "content/units/u12/unit.json: is missing (run ./redel content:curriculum)",
    ]


def test_a_diagram_for_a_pattern_the_table_lacks_is_refused() -> None:
    text = DOC.read_text(encoding="utf-8")
    with pytest.raises(CurriculumError, match='no pattern "nope"'):
        parse(text.replace("- Diagram `clock`: `clock`.", "- Diagram `clock`: `nope`."))


def test_rewriting_from_the_curriculum_keeps_the_hand_written_details(tmp_path: Path) -> None:
    root = tmp_path / "content"
    shutil.copytree(CONTENT, root, ignore=shutil.ignore_patterns("audio", "u*-l*.json"))
    path = root / "patterns.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    details = [{"text": "More about `olema`."}]
    data["patterns"][2]["details"] = details
    path.write_text(json.dumps(data), encoding="utf-8")
    write(DOC, root)
    rewritten = json.loads(path.read_text(encoding="utf-8"))["patterns"]
    assert rewritten[2]["details"] == details
    assert compare(load(root), DOC) == []
