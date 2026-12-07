"""The curriculum's checkable parts as content data: written from docs/curriculum.md, and
checked against it."""

import json
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from .curriculum_md import parse
from .load import Content, Problem

REDO = "run ./redel content:curriculum"

# Pattern fields written by hand in content/patterns.json, not from the curriculum: kept on rewrite.
BY_HAND = ("details",)


def write(doc: Path, root: Path) -> list[Path]:
    """Writes content/patterns.json and each units/<unit>/unit.json from the curriculum."""
    patterns, units = parse(doc.read_text(encoding="utf-8"))
    written = [root / "patterns.json"]
    if written[0].exists():
        kept = {p["id"]: p for p in json.loads(written[0].read_text("utf-8"))["patterns"]}
        for pattern in patterns["patterns"]:
            for key in BY_HAND:
                if key in kept.get(pattern["id"], {}):
                    pattern[key] = kept[pattern["id"]][key]
    written[0].write_text(json.dumps(patterns, ensure_ascii=False, indent=2) + "\n", "utf-8")
    for uid, unit in units.items():
        path = root / "units" / uid / "unit.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(unit, ensure_ascii=False, indent=2) + "\n", "utf-8")
        written.append(path)
    return written


def _diff(
    name: str, what: str, actual: dict[str, Any], expected: dict[str, Any]
) -> Iterator[Problem]:
    for key in (expected.keys() | actual.keys()) - set(BY_HAND):
        if actual.get(key) != expected.get(key):
            yield Problem(
                name,
                "",
                "",
                f"{what}: {key} differs from docs/curriculum.md ({REDO})",
                "curriculum-doc",
            )


def compare(content: Content, doc: Path) -> list[Problem]:
    """Where content/patterns.json and the unit files differ from the curriculum document."""
    patterns, units = parse(doc.read_text(encoding="utf-8"))
    problems: list[Problem] = []
    pname = content.name(content.patterns_path)
    actual = {p["id"]: p for p in content.patterns}
    expected = {p["id"]: p for p in patterns["patterns"]}
    if content.patterns and [p["id"] for p in content.patterns] != list(expected):
        problems.append(
            Problem(
                pname,
                "",
                "",
                f"lists other patterns, or in another order, than docs/curriculum.md ({REDO})",
                "curriculum-doc",
            )
        )
    for pid in expected.keys() & actual.keys():
        problems.extend(_diff(pname, f'pattern "{pid}"', actual[pid], expected[pid]))
    have = {u.data["id"]: u for u in content.units}
    for uid in sorted(units.keys() - have.keys()):
        problems.append(
            Problem(
                content.name(content.root / "units" / uid / "unit.json"),
                "",
                "",
                f"is missing ({REDO})",
                "curriculum-doc",
            )
        )
    for uid in sorted(have.keys() - units.keys()):
        problems.append(
            Problem(
                content.name(have[uid].path),
                "",
                "",
                "is a unit docs/curriculum.md does not have",
                "curriculum-doc",
            )
        )
    for uid in sorted(units.keys() & have.keys()):
        problems.extend(
            _diff(content.name(have[uid].path), f"unit {uid}", have[uid].data, units[uid])
        )
    return sorted(problems)


if __name__ == "__main__":
    for path in write(Path(sys.argv[1]), Path(sys.argv[2])):
        print(f"wrote {path}")
