"""The label vocabulary: the same in the Zod format and the check; how labels meet readings."""

import json

from content_check.labels import (
    ORDER,
    PATTERN_SIGNS,
    VERB_FORMS,
    form_features,
    grammar_name,
    matches,
    meaning_problem,
)
from content_check.load import SCHEMA_FILE
from content_check.morph import Morph


def _schema_labels() -> list[str]:
    schema = json.loads(SCHEMA_FILE.read_text(encoding="utf-8"))
    part = schema["ladder"]["properties"]["sentences"]["items"]["properties"]["words"]["items"]
    return part["properties"]["parts"]["items"]["properties"]["label"]["items"]["enum"]


def test_the_check_knows_exactly_the_formats_labels() -> None:
    assert _schema_labels() == ORDER


def test_every_pattern_a_label_shows_is_in_patterns_json() -> None:
    path = SCHEMA_FILE.parents[2] / "content" / "patterns.json"
    ids = {p["id"] for p in json.loads(path.read_text(encoding="utf-8"))["patterns"]}
    for _, options in PATTERN_SIGNS:
        assert set(options) <= ids, set(options) - ids


def test_every_form_code_reads_in_the_vocabulary() -> None:
    for sets in VERB_FORMS.values():
        for features in sets:
            assert features <= set(ORDER)


def _ok(word: str, base: str, *labels: str, morph: Morph) -> bool:
    return any(
        matches(frozenset(labels), f)
        for r in morph.readings(word)
        if r.lemma == base
        for f in r.features
    )


def test_a_marked_ending_must_be_claimed(morph: Morph) -> None:
    assert _ok("koolis", "kool", "in", morph=morph)
    assert _ok("koolis", "kool", "sg", "in", morph=morph)
    assert not _ok("koolis", "kool", morph=morph)


def test_the_plain_singular_needs_no_label(morph: Morph) -> None:
    assert _ok("maja", "maja", morph=morph)


def test_vabamorf_reads_these_pronouns_as_plurals(morph: Morph) -> None:
    assert _ok("need", "see", "pl", morph=morph)
    assert not _ok("need", "see", morph=morph)
    assert _ok("nad", "tema", "pl", morph=morph)


def test_the_verb_after_ei_is_the_bare_stem(morph: Morph) -> None:
    assert _ok("ela", "elama", "neg", morph=morph)
    assert _ok("pole", "olema", "neg", morph=morph)


def test_sid_is_both_you_and_they_in_the_past(morph: Morph) -> None:
    assert _ok("elasid", "elama", "past", "2sg", morph=morph)
    assert _ok("elasid", "elama", "past", "3pl", morph=morph)
    assert not _ok("elasid", "elama", "past", "1sg", morph=morph)


def test_the_bare_conditional_serves_every_person(morph: Morph) -> None:
    assert _ok("oleks", "olema", "cond", morph=morph)
    assert _ok("oleks", "olema", "cond", "1sg", morph=morph)


def test_comparatives_superlatives_and_clitics_are_marked() -> None:
    assert form_features("sg n", "C", "") == [frozenset({"sg", "nom", "comp"})]
    assert form_features("sg n", "U", "") == [frozenset({"sg", "nom", "super"})]
    assert form_features("b", "V", "gi") == [frozenset({"pres", "3sg", "gi"})]


def test_an_unknown_form_code_reads_as_nothing() -> None:
    assert form_features("xyz", "S", "") == []


# How a part's meaning reads


def test_a_part_with_a_case_or_the_plural_is_named_by_it() -> None:
    assert grammar_name(["in"]) == "inessive"
    assert grammar_name(["pl", "part"]) == "partitive plural"
    assert grammar_name(["pl"]) == "plural"
    assert grammar_name(["1sg"]) is None


def test_a_meaning_in_the_one_style_passes() -> None:
    for meaning, labels in [
        ("in (inessive)", ["in"]),
        ("coffee (partitive)", ["part"]),
        ("jacket (genitive, whole object)", ["gen"]),
        ("partitive (object)", ["part"]),
        ("partitive plural (after palju)", ["pl", "part"]),
        ("plural", ["pl"]),
        ("you (plural, polite)", ["pl"]),
        ("I", ["1sg"]),
        ("he, she (past)", ["past", "3sg"]),
    ]:
        assert meaning_problem(meaning, labels) is None, meaning


def test_every_other_spelling_of_a_case_is_refused() -> None:
    for meaning, labels in [
        ("(object)", ["part"]),
        ("(object, plural)", ["pl", "part"]),
        ("(plural, object)", ["pl", "part"]),
        ("(object) (plural)", ["pl", "part"]),
        ("in", ["in"]),
        ("in (Inessive)", ["in"]),
        ("in (inessive) (plural)", ["in", "pl"]),
        ("in  (inessive)", ["in"]),
        ("in (inessive, )", ["in"]),
        ("partitive (partitive)", ["part"]),
        ("(plural)", ["pl"]),
    ]:
        assert meaning_problem(meaning, labels), meaning


def test_a_part_without_a_case_names_none() -> None:
    assert meaning_problem("I (inessive)", ["1sg"]) == (
        'names the case "inessive", but the part has no case label'
    )
