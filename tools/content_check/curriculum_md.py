"""Reads the machine-checkable parts of docs/curriculum.md: patterns, units, ladders, phrases,
anchor words and length bands, in the shapes of content/patterns.json and unit.json."""

import re
from typing import Any

UNIT_HEADING = re.compile(r"^### Unit (\d+)\. (.+?): (.+)$")
GLANCE_ROW = re.compile(r"^\| (\d+) \| .+? \| .+? \| .+? \| \d+ \| [\d,]+ \| ([\d,]+) \|$")
PATTERN_ROW = re.compile(
    r"^\| (\d+) \| `([a-z0-9-]+)` \| (.+?) \| (.+) \| (u\d{2}-l\d{2}) \| ([PR]) \|$"
)
DIAGRAM_LINE = re.compile(r"^- Diagram `([a-z0-9-]+)`: (.+)\.$")
LADDER_ROW = re.compile(r"^\| (u\d{2}-l\d{2}) \| (.+?) \| .* \| (\d+) \|$")
ANCHOR_LINE = re.compile(r"^- ([^:]+): (.+)$")
BAND = re.compile(r"(\d+)-(\d+): (\d+)-(\d+)")


class CurriculumError(ValueError):
    """The curriculum document lacks a part the content data is read from."""


def _unit_id(number: int) -> str:
    return f"u{number:02d}"


def _length_bands(text: str) -> dict[int, dict[str, int]]:
    """Unit number -> words-per-sentence band, from 'units 1-3: 2-7 words; 4-6: 4-10; ...'."""
    match = re.search(r"Sentence length grows:(.+?)with at most", text, re.S)
    if not match:
        raise CurriculumError(
            "the sentence-length bands ('Sentence length grows: ...') are missing"
        )
    bands: dict[int, dict[str, int]] = {}
    for first, last, lo, hi in BAND.findall(" ".join(match.group(1).split())):
        for number in range(int(first), int(last) + 1):
            bands[number] = {"min": int(lo), "max": int(hi)}
    return bands


def _split_list(text: str) -> list[str]:
    return [item.strip() for item in text.strip().rstrip(".").split(",") if item.strip()]


def parse(text: str) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    """The patterns file and the unit files (by unit id) that docs/curriculum.md describes."""
    lines = text.splitlines()
    bands = _length_bands(text)
    targets: dict[int, int] = {}
    patterns: list[dict[str, str]] = []
    units: dict[str, dict[str, Any]] = {}
    unit: dict[str, Any] | None = None
    in_anchors = False
    diagrams: dict[str, str] = {}

    i = 0
    while i < len(lines):
        line = lines[i]
        if m := GLANCE_ROW.match(line):
            targets[int(m.group(1))] = int(m.group(2).replace(",", ""))
        elif m := PATTERN_ROW.match(line):
            patterns.append(
                {
                    "id": m.group(2),
                    "title": m.group(3),
                    "explanation": m.group(4),
                    "kind": m.group(6),
                    "ladder": m.group(5),
                }
            )
        elif m := DIAGRAM_LINE.match(line):
            for pattern_id in _split_list(m.group(2)):
                diagrams[pattern_id.strip("`")] = m.group(1)
        elif m := UNIT_HEADING.match(line):
            number = int(m.group(1))
            if number not in targets or number not in bands:
                raise CurriculumError(f"unit {number} has no word target or length band")
            unit = {
                "id": _unit_id(number),
                "title": m.group(2),
                "english": m.group(3),
                "wordTarget": targets[number],
                "length": bands[number],
                "phrases": [],
                "anchors": [],
                "ladders": [],
            }
            units[unit["id"]] = unit
            in_anchors = False
        elif line.startswith("## ") and unit is not None:
            unit = None
        elif unit is not None:
            if line.startswith("- **Phrases:**"):
                phrase_text = line.removeprefix("- **Phrases:**")
                while i + 1 < len(lines) and lines[i + 1].startswith("  "):
                    i += 1
                    phrase_text += " " + lines[i].strip()
                if phrase_text.strip().rstrip(".") != "none":
                    unit["phrases"] = _split_list(phrase_text)
            elif line == "**Anchor words**":
                in_anchors = True
            elif in_anchors and (m := ANCHOR_LINE.match(line)):
                unit["anchors"].append({"field": m.group(1), "words": _split_list(m.group(2))})
            elif m := LADDER_ROW.match(line):
                in_anchors = False
                title = m.group(2)
                story = title.endswith(" (story)")
                unit["ladders"].append(
                    {
                        "id": m.group(1),
                        "title": title.removesuffix(" (story)"),
                        "kind": "story" if story else "step",
                        "sentences": int(m.group(3)),
                    }
                )
            elif line and not line.startswith("- "):
                in_anchors = False
        i += 1

    if not patterns:
        raise CurriculumError("the pattern table (section 4) is missing")
    by_id = {p["id"]: p for p in patterns}
    for pattern_id, name in diagrams.items():
        if pattern_id not in by_id:
            raise CurriculumError(f'the diagram "{name}" names no pattern "{pattern_id}"')
        by_id[pattern_id]["diagram"] = name
    if not units:
        raise CurriculumError("no '### Unit N. Title: English' sections were found")
    return {"patterns": patterns}, units
