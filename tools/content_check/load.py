"""Reads the content folder and validates each file against the generated JSON Schema."""

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator

SCHEMA_FILE = Path(__file__).with_name("content.schema.json")


@dataclass(frozen=True, order=True)
class Problem:
    """One thing wrong, said in plain words: the file, the sentence id and the word."""

    file: str
    sentence: str
    word: str
    message: str
    rule: str = field(compare=False)

    def __str__(self) -> str:
        where = [self.file]
        if self.sentence:
            where.append(f"sentence {self.sentence}")
        if self.word:
            where.append(f'word "{self.word}"')
        return f"{', '.join(where)}: {self.message}"


@dataclass
class Ladder:
    path: Path
    data: dict[str, Any]


@dataclass
class Unit:
    path: Path
    data: dict[str, Any]
    ladders: list[Ladder] = field(default_factory=list)


@dataclass
class SoundsData:
    path: Path
    data: dict[str, Any]


@dataclass
class FormsData:
    path: Path
    data: dict[str, Any]


@dataclass
class Content:
    root: Path
    patterns_path: Path
    patterns: list[dict[str, Any]]
    units: list[Unit]
    problems: list[Problem]
    sounds: SoundsData | None = None
    forms: FormsData | None = None

    def name(self, path: Path) -> str:
        """A path as errors show it: relative to the folder above the content folder."""
        try:
            return path.relative_to(self.root.parent).as_posix()
        except ValueError:
            return path.as_posix()


def _validators() -> dict[str, Draft202012Validator]:
    schemas = json.loads(SCHEMA_FILE.read_text(encoding="utf-8"))
    return {kind: Draft202012Validator(schema) for kind, schema in schemas.items()}


def _where(data: Any, path: list[str | int]) -> tuple[str, str]:
    """The sentence id and the word an error path points into, where it points into one."""
    sentence = word = ""
    if len(path) >= 2 and path[0] == "sentences" and isinstance(path[1], int):
        try:
            item = data["sentences"][path[1]]
            sentence = str(item.get("id", f"number {path[1] + 1}"))
            if len(path) >= 4 and path[2] == "words" and isinstance(path[3], int):
                word = str(item["words"][path[3]].get("text", ""))
        except (KeyError, IndexError, TypeError, AttributeError):
            pass
    return sentence, word


def _read(
    path: Path, kind: str, validators: dict[str, Draft202012Validator], content: Content
) -> dict[str, Any] | None:
    name = content.name(path)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        content.problems.append(
            Problem(name, "", "", f"is not valid JSON (line {e.lineno}: {e.msg})", "json")
        )
        return None
    errors = sorted(validators[kind].iter_errors(data), key=lambda e: list(map(str, e.path)))
    for error in errors:
        path_list = list(error.absolute_path)
        sentence, word = _where(data, path_list)
        at = ".".join(str(p) for p in path_list) or "the file"
        content.problems.append(Problem(name, sentence, word, f"{at}: {error.message}", "schema"))
    return None if errors else data


def load(root: Path) -> Content:
    validators = _validators()
    patterns_path = root / "patterns.json"
    content = Content(root, patterns_path, [], [], [])

    if patterns_path.exists():
        data = _read(patterns_path, "patterns", validators, content)
        content.patterns = data["patterns"] if data else []
    else:
        content.problems.append(
            Problem(content.name(patterns_path), "", "", "is missing", "layout")
        )

    sounds_path = root / "sounds.json"
    if sounds_path.exists():
        data = _read(sounds_path, "sounds", validators, content)
        content.sounds = SoundsData(sounds_path, data) if data else None

    forms_path = root / "forms.json"
    if forms_path.exists():
        data = _read(forms_path, "forms", validators, content)
        content.forms = FormsData(forms_path, data) if data else None
    else:
        content.problems.append(
            Problem(
                content.name(forms_path), "", "", "is missing: run ./redel content:forms", "forms"
            )
        )

    for unit_dir in sorted(p for p in (root / "units").glob("*") if p.is_dir()):
        unit_path = unit_dir / "unit.json"
        if not unit_path.exists():
            content.problems.append(
                Problem(content.name(unit_path), "", "", "is missing", "layout")
            )
            continue
        unit_data = _read(unit_path, "unit", validators, content)
        if unit_data is None:
            continue
        unit = Unit(unit_path, unit_data)
        content.units.append(unit)
        for ladder_path in sorted(unit_dir.glob("*.json")):
            if ladder_path.name == "unit.json":
                continue
            ladder_data = _read(ladder_path, "ladder", validators, content)
            if ladder_data is not None:
                unit.ladders.append(Ladder(ladder_path, ladder_data))
    content.units.sort(key=lambda u: u.data["id"])
    return content
