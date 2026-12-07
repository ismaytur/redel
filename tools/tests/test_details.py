"""A pattern's longer explanation: tables, words in backticks and examples, each held to its rule."""

import json
from typing import Any

from content_check.details import estonian_words

from .conftest import Fixture, Json
from .test_rules import only

TABLE: list[Json] = [
    {"text": "On the genitive stem: `kooli-s`, `kodu-s`."},
    {
        "table": {
            "caption": "Where?",
            "head": ["", "in"],
            "rows": [
                ["school", {"et": "kooli-s", "base": "kool", "label": ["in"]}],
                ["Tallinn", {"et": "Tallinna-s", "base": "Tallinn", "label": ["in"], "name": True}],
                [
                    "I live, I don't live",
                    {"et": "ela-n", "base": "elama", "label": ["1sg"]},
                ],
                [
                    "not",
                    [
                        {"et": "ei", "base": "ei", "label": ["neg"]},
                        {"et": "ela", "base": "elama", "label": ["neg"]},
                    ],
                ],
            ],
        }
    },
    {"examples": ["u01-l01-s03", "u01-l01-s04"]},
]


def with_details(fixture: Fixture, details: list[Json], pattern: str = "case-where") -> None:
    def change(data: Json) -> None:
        next(p for p in data["patterns"] if p["id"] == pattern)["details"] = details

    fixture.edit("patterns.json", change)


def table(*rows: list[Any]) -> list[Json]:
    return [{"table": {"head": ["", "in"], "rows": list(rows)}}]


def test_details_with_a_table_and_examples_pass(fixture: Fixture) -> None:
    with_details(fixture, TABLE)
    assert fixture.problems() == []


def test_a_list_of_one_form_is_refused_by_the_schema(fixture: Fixture) -> None:
    with_details(fixture, table(["live", [{"et": "ela-n", "base": "elama", "label": ["1sg"]}]]))
    assert "schema" in {p.rule for p in fixture.problems()}


def test_a_table_form_vabamorf_does_not_know_is_refused(fixture: Fixture) -> None:
    with_details(fixture, table(["school", {"et": "kooli-sz", "base": "kool", "label": ["in"]}]))
    [message] = only(fixture, "details-form")
    assert (
        'pattern "case-where": has the table form kooli-sz, which Vabamorf does not know' in message
    )


def test_a_table_form_with_another_base_is_refused(fixture: Fixture) -> None:
    with_details(fixture, table(["school", {"et": "kooli-s", "base": "koolis", "label": ["in"]}]))
    [message] = only(fixture, "details-form")
    assert 'with the base "koolis"' in message


def test_a_table_form_labelled_with_the_wrong_case_is_refused(fixture: Fixture) -> None:
    with_details(fixture, table(["school", {"et": "kooli-s", "base": "kool", "label": ["el"]}]))
    [message] = only(fixture, "details-form")
    assert "labelled el, but Vabamorf reads it (base kool) only as" in message


def test_a_table_form_missing_its_label_is_refused(fixture: Fixture) -> None:
    with_details(fixture, table(["school", {"et": "kooli-s", "base": "kool"}]))
    [message] = only(fixture, "details-form")
    assert "labelled plain (no ending)" in message


def test_a_table_forms_hyphen_must_sit_at_vabamorfs_ending(fixture: Fixture) -> None:
    with_details(fixture, table(["school", {"et": "koo-lis", "base": "kool", "label": ["in"]}]))
    [message] = only(fixture, "details-form")
    assert 'the labelled parts spell "lis", but Vabamorf\'s ending is "s"' in message


def test_a_table_form_shown_whole_claims_no_cut(fixture: Fixture) -> None:
    with_details(fixture, table(["school", {"et": "koolis", "base": "kool", "label": ["in"]}]))
    assert fixture.problems() == []


def test_a_table_form_from_a_later_units_anchors_is_refused(fixture: Fixture) -> None:
    with_details(fixture, table(["house", {"et": "maja-s", "base": "maja", "label": ["in"]}]))
    [message] = only(fixture, "details-level")
    assert 'base "maja" is an anchor word of unit u02' in message


def test_a_table_row_must_be_as_long_as_its_head(fixture: Fixture) -> None:
    with_details(fixture, table(["school", "in", "more"]))
    [message] = only(fixture, "details-table")
    assert "row 1 of 3 cells under a head of 2" in message


def test_an_estonian_word_in_backticks_must_be_a_real_form(fixture: Fixture) -> None:
    with_details(fixture, [{"text": "Say `koolisz`, not `-s` alone."}])
    [message] = only(fixture, "details-word")
    assert "has `koolisz` in its text, which Vabamorf does not know" in message


def test_the_short_explanation_is_held_to_the_same_rule(fixture: Fixture) -> None:
    def change(data: Json) -> None:
        data["patterns"][0]["explanation"] = "`olen, oleed`."

    fixture.edit("patterns.json", change)
    [message] = only(fixture, "details-word")
    assert 'pattern "olema": has `oleed`' in message


def test_an_example_must_be_a_sentence_tagged_with_the_pattern(fixture: Fixture) -> None:
    with_details(fixture, [{"examples": ["u01-l01-s02", "u01-l01-s09"]}])
    messages = only(fixture, "details-example")
    assert messages == [
        'content/patterns.json: pattern "case-where": gives the example u01-l01-s02, which is not '
        "tagged with it",
        'content/patterns.json: pattern "case-where": gives the example u01-l01-s09, which is not '
        "a sentence",
    ]


def test_an_example_from_a_later_unit_is_refused(fixture: Fixture) -> None:
    ladder = json.loads((fixture.root / "units/u01/u01-l01.json").read_text(encoding="utf-8"))
    later = {**ladder["sentences"][2], "id": "u02-l01-s01"}
    (fixture.root / "units/u02/u02-l01.json").write_text(
        json.dumps({"id": "u02-l01", "sentences": [later]}), encoding="utf-8"
    )
    with_details(fixture, [{"examples": ["u02-l01-s01"]}])
    messages = [str(p) for p in fixture.problems() if p.rule == "details-level"]
    assert messages == [
        'content/patterns.json: pattern "case-where": gives the example u02-l01-s01, from a unit '
        "after the pattern's"
    ]


def test_words_in_backticks_skip_endings_numbers_and_join_cut_words() -> None:
    text = "`-s` in: `linna-s`; `ma/mina`, `kell 14.30`, `-si-`, `(siis)` and `…`."
    assert list(estonian_words(text)) == ["linnas", "ma", "mina", "kell", "siis"]
