"""The rules for a pattern's longer explanation: its tables' forms, its Estonian words in
backticks, its examples, all held to Vabamorf and to the pattern's place in the course."""

import re
from collections.abc import Iterator
from typing import Any

from .labels import describe, matches
from .load import Problem
from .morph import Morph, Reading
from .rules import Course, _cut_problem, _readings_text, _spelling_hint, _trim

BACKTICKS = re.compile(r"`([^`]*)`")


def estonian_words(text: str) -> Iterator[str]:
    """The words in a text's backticks that must be real forms: not endings (`-s`, `-si-`),
    numbers or ellipses; a hyphen inside a word (`linna-s`) only marks a cut."""
    for span in BACKTICKS.findall(text):
        for raw in re.split(r"[\s/]+", span):
            token = _trim(raw)
            if not token or raw.strip("…().,!?;:").startswith("-") or token.endswith("-"):
                continue
            if any(c.isdigit() for c in token):
                continue
            yield token.replace("-", "")


class _Pattern:
    """One pattern's details, with the problem shape they share."""

    def __init__(self, course: Course, pattern: dict[str, Any]) -> None:
        self.course = course
        self.pattern = pattern
        self.id = str(pattern["id"])
        self.file = course.content.name(course.content.patterns_path)
        # Its unit's place in the course (as anchor_units counts), or after every unit if unplanned.
        self.unit = course.ladder_unit.get(pattern["ladder"], len(course.content.units))

    def problem(self, message: str, rule: str, word: str = "") -> Problem:
        return Problem(self.file, "", word, f'pattern "{self.id}": {message}', rule)


def _texts(pattern: dict[str, Any]) -> Iterator[str]:
    """Every free text of a pattern: its explanation, paragraphs, captions and text cells."""
    yield pattern["explanation"]
    for block in pattern.get("details", []):
        if "text" in block:
            yield block["text"]
        elif "table" in block:
            table = block["table"]
            if "caption" in table:
                yield table["caption"]
            for cell in [*table["head"], *(c for row in table["rows"] for c in row)]:
                if isinstance(cell, str):
                    yield cell


def _forms(pattern: dict[str, Any]) -> Iterator[dict[str, Any]]:
    for block in pattern.get("details", []):
        if "table" in block:
            table = block["table"]
            for cell in [*table["head"], *(c for row in table["rows"] for c in row)]:
                if isinstance(cell, dict):
                    yield cell
                elif isinstance(cell, list):
                    yield from cell


def _form_readings(form: dict[str, Any], morph: Morph) -> list[Reading]:
    word = form["et"].replace("-", "")
    if form.get("name"):
        return [r for r in morph.name_readings(word) if r.is_name]
    return list(morph.readings(word))


def _form_problems(p: _Pattern, form: dict[str, Any], morph: Morph) -> Iterator[Problem]:
    shown, base = form["et"], form["base"]
    readings = _form_readings(form, morph)
    if not readings:
        word = shown.replace("-", "")
        yield p.problem(
            f"has the table form {shown}, which Vabamorf does not know{_spelling_hint(word, morph)}",
            "details-form",
            shown,
        )
        return
    candidates = [r for r in readings if r.lemma == base]
    if not candidates:
        lemmas = ", ".join(sorted({r.lemma for r in readings}))
        yield p.problem(
            f'has the table form {shown} with the base "{base}", but Vabamorf\'s lemmas for it are: '
            f"{lemmas}",
            "details-form",
            shown,
        )
        return
    claimed = frozenset(form.get("label", []))
    fitting = [r for r in candidates if any(matches(claimed, f) for f in r.features)]
    if not fitting:
        yield p.problem(
            f"has the table form {shown} labelled {describe(claimed)}, but Vabamorf reads it "
            f"(base {base}) only as: {_readings_text(candidates)}",
            "details-form",
            shown,
        )
        return
    pieces = shown.split("-")
    if len(pieces) == 1:
        return  # shown whole: it claims no cut
    ending = sorted(claimed - {"gi"})
    parts: list[dict[str, Any]] = [{"text": pieces[0]}]
    for i, piece in enumerate(pieces[1:]):
        part: dict[str, Any] = {"text": piece}
        if i == 0 and ending:
            part["label"] = ending
        parts.append(part)
    if "gi" in claimed:
        parts[-1] = {**parts[-1], "label": ["gi"]}
    cuts = [_cut_problem(parts, r) for r in fitting]
    if all(cuts):
        yield p.problem(
            f"has the table form {shown}, whose hyphens should mark Vabamorf's ending: {cuts[0]}",
            "details-form",
            shown,
        )


def pattern_details(course: Course, morph: Morph, anchors: dict[str, int]) -> Iterator[Problem]:
    sentences = {s.id: s for s in course.sentences}
    for pattern in course.content.patterns:
        p = _Pattern(course, pattern)
        for text in _texts(pattern):
            for token in estonian_words(text):
                known = morph.readings(token) or (
                    token[:1].isupper() and any(r.is_name for r in morph.name_readings(token))
                )
                if not known:
                    yield p.problem(
                        f"has `{token}` in its text, which Vabamorf does not know"
                        f"{_spelling_hint(token, morph)}",
                        "details-word",
                        token,
                    )
        for form in _forms(pattern):
            yield from _form_problems(p, form, morph)
            later = anchors.get(form["base"])
            if not form.get("name") and later is not None and later > p.unit:
                yield p.problem(
                    f'has the table form {form["et"]}, whose base "{form["base"]}" is an anchor '
                    f"word of unit {course.unit_name(later)}, after the pattern's unit",
                    "details-level",
                    form["et"],
                )
        for block in pattern.get("details", []):
            if "table" in block:
                width = len(block["table"]["head"])
                for number, row in enumerate(block["table"]["rows"], 1):
                    if len(row) != width:
                        yield p.problem(
                            f"has a table row {number} of {len(row)} cells under a head of {width}",
                            "details-table",
                        )
            for sid in block.get("examples", []):
                s = sentences.get(sid)
                if s is None:
                    yield p.problem(
                        f"gives the example {sid}, which is not a sentence", "details-example"
                    )
                elif p.id not in s.data["patterns"]:
                    yield p.problem(
                        f"gives the example {sid}, which is not tagged with it", "details-example"
                    )
                elif s.position[0] > p.unit:
                    yield p.problem(
                        f"gives the example {sid}, from a unit after the pattern's",
                        "details-level",
                    )
