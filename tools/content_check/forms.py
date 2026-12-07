"""Key forms: a noun's or adjective's nominative, genitive and partitive, a verb's ma- and
da-infinitive and I-form. `./redel content:forms` writes them to content/forms.json with
Vabamorf's synthesiser; the check holds that file to the synthesiser and to the overrides."""

import argparse
import json
import sys
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .load import Content, Problem, load
from .morph import Morph

# Vabamorf's form codes for the three key forms, and what they are called in a problem.
SLOTS = {
    "nominal": (("sg n", "sg g", "sg p"), ("nominative", "genitive", "partitive")),
    "verb": (("ma", "da", "n"), ("ma-infinitive", "da-infinitive", "I-form")),
}
# A plural-only noun (`jõulud`) may be overridden with its plural forms.
PLURAL = ("pl n", "pl g", "pl p")
# Parts of speech with key forms, in the order one is chosen to synthesise with: numerals,
# nouns, adjectives, comparatives, superlatives (`viis` is five before it is a way).
NOMINAL = "NOSACU"
# A numeral may also read as a pronoun (`üks`, `teine`).
NUMERAL = frozenset("NO")

KeyForms = tuple[str, str, str]


@dataclass(frozen=True)
class Base:
    """A base the course uses that has key forms, and how Vabamorf reads it."""

    lemma: str
    kind: str  # "nominal" or "verb"
    partofspeech: str


def _kind(pos: set[str]) -> str | None:
    """How a word with these readings (of its base) counts: as a verb, as a noun-like word, or
    not at all (an adverb, a pronoun, a word that is also one of those: `siin`, `kõik`)."""
    if pos == {"V"}:
        return "verb"
    if pos and (pos <= set(NOMINAL) or (pos <= NUMERAL | {"P"} and pos & NUMERAL)):
        return "nominal"
    return None


def bases(content: Content, morph: Morph) -> dict[str, Base]:
    """Every base with key forms: a word of the course has it (names left out), and Vabamorf
    reads that word, with that base, only as a verb or only as a noun, adjective or numeral."""
    found: dict[str, set[str]] = {}
    for unit in content.units:
        for ladder in unit.ladders:
            for sentence in ladder.data["sentences"]:
                for word in sentence["words"]:
                    base = word["base"]
                    if word.get("name") or any(c.isdigit() for c in base):
                        continue  # names and numbers in digits (1990, 9-17) have none
                    pos = {r.partofspeech for r in morph.readings(word["text"]) if r.lemma == base}
                    if _kind(pos):
                        found.setdefault(base, set()).update(pos)
    result = {}
    for lemma, pos in sorted(found.items()):
        if pos == {"V"}:
            result[lemma] = Base(lemma, "verb", "V")
        elif _kind(pos) == "nominal":
            result[lemma] = Base(lemma, "nominal", next(p for p in NOMINAL if p in pos))
    return result


def synthesised(base: Base, morph: Morph) -> list[tuple[str, ...]]:
    """What the synthesiser makes for each of the three forms: one form, several, or none."""
    codes, _ = SLOTS[base.kind]
    return [morph.synthesise(base.lemma, code, base.partofspeech) for code in codes]


def generated(base: Base, morph: Morph) -> KeyForms | None:
    """The key forms, or None where the synthesiser gives none or more than one for a form."""
    slots = synthesised(base, morph)
    if all(len(s) == 1 for s in slots):
        return (slots[0][0], slots[1][0], slots[2][0])
    return None


def _undecided(base: Base, morph: Morph) -> str:
    _, names = SLOTS[base.kind]
    said = [
        f"{name} {' or '.join(forms) if forms else 'none'}"
        for name, forms in zip(names, synthesised(base, morph), strict=True)
        if len(forms) != 1
    ]
    return "; ".join(said)


def _overrides(content: Content) -> dict[str, dict[str, Any]]:
    return content.forms.data["overrides"] if content.forms else {}


def word_key(lemma: str, text: str) -> str:
    """Where a word's own key forms sit in `forms`: `koor koorega`, for a base with two senses."""
    return f"{lemma} {text.lower()}"


def _word_texts(content: Content) -> dict[str, set[str]]:
    """Each base's words, as written (lowercased)."""
    texts: dict[str, set[str]] = {}
    for unit in content.units:
        for ladder in unit.ladders:
            for sentence in ladder.data["sentences"]:
                for word in sentence["words"]:
                    texts.setdefault(word["base"], set()).add(word["text"].lower())
    return texts


def expected(content: Content, morph: Morph) -> tuple[dict[str, KeyForms], list[str]]:
    """What forms.json's `forms` should hold, and the bases it can't fill (no override, and the
    synthesiser undecided), each with what the synthesiser said."""
    overrides = _overrides(content)
    forms: dict[str, KeyForms] = {}
    undecided = []
    for lemma, base in bases(content, morph).items():
        override = overrides.get(lemma)
        if override is not None:
            if "forms" in override:
                forms[lemma] = tuple(override["forms"])  # type: ignore[assignment]
            for text, word_forms in override.get("words", {}).items():
                forms[word_key(lemma, text)] = tuple(word_forms)  # type: ignore[assignment]
            continue
        made = generated(base, morph)
        if made is None:
            undecided.append(f"{lemma}: {_undecided(base, morph)}")
        else:
            forms[lemma] = made
    return forms, undecided


def _override_problem(lemma: str, forms: list[str], base: Base, morph: Morph) -> str | None:
    """Why an override's forms are not the base's key forms, or None. Each must be that form of
    the base to Vabamorf: read so, or made so by the synthesiser (`kepikõnni` reads only as a
    verb). A noun's may be its plural forms instead (`jõulud, jõulude, jõule`)."""
    codes, names = SLOTS[base.kind]

    def known(form: str, code: str) -> bool:
        return form in morph.synthesise(lemma, code, base.partofspeech) or any(
            r.lemma == lemma and r.form == code for r in morph.readings(form)
        )

    def wrong(slot_codes: tuple[str, ...]) -> list[tuple[str, str]]:
        return [
            (form, name)
            for form, code, name in zip(forms, slot_codes, names, strict=True)
            if not known(form, code)
        ]

    first = wrong(codes)
    if not first or (base.kind == "nominal" and not wrong(PLURAL)):
        return None
    form, name = first[0]
    return f'is overridden with "{form}", which is not the {name} of {lemma} to Vabamorf'


def check_forms(content: Content, morph: Morph) -> Iterator[Problem]:
    # Until every file loads and every word reads with its base, the bases aren't known; the
    # other rules say what to fix first.
    if content.forms is None or any(p.rule != "forms" for p in content.problems):
        return
    if _unread(content, morph):
        return
    file = content.name(content.forms.path)

    def problem(lemma: str, message: str, rule: str) -> Problem:
        return Problem(file, "", lemma, message, rule)

    used = bases(content, morph)
    texts = _word_texts(content)
    for lemma, override in _overrides(content).items():
        base = used.get(lemma)
        if base is None:
            yield problem(
                lemma,
                "is overridden, but no word of the course has it as its base",
                "forms-override",
            )
            continue
        for text, word_forms in override.get("words", {}).items():
            if text != text.lower() or text not in texts.get(lemma, set()):
                yield problem(
                    lemma,
                    f'gives forms for the word "{text}", but no word of the course with this '
                    "base is written so (lowercase)",
                    "forms-override",
                )
            elif wrong := _override_problem(lemma, word_forms, base, morph):
                yield problem(lemma, f'for "{text}" {wrong}', "forms-override")
        if "forms" not in override:
            if "note" not in override:
                yield problem(
                    lemma,
                    "is overridden with no forms and needs a note saying why",
                    "forms-override",
                )
            continue
        made = generated(base, morph)
        wrong = _override_problem(lemma, override["forms"], base, morph)
        if wrong:
            yield problem(lemma, wrong, "forms-override")
        elif made is not None and list(made) == override["forms"]:
            yield problem(
                lemma,
                "is overridden with what Vabamorf gives anyway: remove the override",
                "forms-override",
            )

    want, undecided = expected(content, morph)
    for line in undecided:
        lemma, _, said = line.partition(": ")
        yield problem(
            lemma,
            f"has no key forms: Vabamorf's synthesiser gives {said}; add an override",
            "forms-unknown",
        )
    unknown = {line.partition(": ")[0] for line in undecided}
    have = {k: tuple(v) for k, v in content.forms.data["forms"].items()}
    for lemma in sorted(want.keys() | have.keys()):
        if lemma in unknown:
            continue
        if lemma not in want:
            yield problem(
                lemma,
                "has key forms, but no word of the course needs them: run ./redel content:forms",
                "forms-stale",
            )
        elif have.get(lemma) != want[lemma]:
            now = ", ".join(have[lemma]) if lemma in have else "none"
            yield problem(
                lemma,
                f"has the key forms {now}, not {', '.join(want[lemma])}: run ./redel content:forms",
                "forms-stale",
            )


def _unread(content: Content, morph: Morph) -> set[str]:
    """Bases of words Vabamorf doesn't read with that base."""
    return {
        word["base"]
        for unit in content.units
        for ladder in unit.ladders
        for sentence in ladder.data["sentences"]
        for word in sentence["words"]
        if not word.get("name")
        and not any(r.lemma == word["base"] for r in morph.readings(word["text"]))
    }


def write(content: Content, morph: Morph, path: Path) -> list[str]:
    """Writes forms.json: the overrides as they are, the forms worked out again. Returns the
    bases it could not fill."""
    want, undecided = expected(content, morph)
    overrides = _overrides(content)
    lines = ["{", '  "overrides": {']
    lines += [
        f"    {_json(lemma)}: {_json(override)}," for lemma, override in sorted(overrides.items())
    ]
    lines[-1] = lines[-1].rstrip(",") if overrides else lines[-1]
    lines += ["  },", '  "forms": {']
    lines += [f"    {_json(lemma)}: {_json(list(forms))}," for lemma, forms in sorted(want.items())]
    lines[-1] = lines[-1].rstrip(",") if want else lines[-1]
    lines += ["  }", "}", ""]
    path.write_text("\n".join(lines), encoding="utf-8")
    return undecided


def _json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(", ", ": "))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="content:forms", description=__doc__)
    parser.add_argument("content", type=Path, help="the content folder")
    args = parser.parse_args(argv)
    content = load(args.content)
    refused = [p for p in content.problems if p.rule != "forms"]
    if refused:
        for p in refused:
            print(p)
        print("\nforms not written: the content doesn't load")
        return 1
    path = args.content / "forms.json"
    undecided = write(content, Morph(), path)
    count = len(json.loads(path.read_text(encoding="utf-8"))["forms"])
    for line in undecided:
        print(f"no key forms for {line}; add an override")
    print(f"wrote {content.name(path)}: {count} bases, {len(undecided)} undecided")
    return 0


if __name__ == "__main__":
    sys.exit(main())
