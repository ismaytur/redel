"""Each rule of the content check: the passing fixture, then one break per rule."""

import json
from collections.abc import Callable

import pytest

from content_check.load import Problem

from .conftest import Fixture, Json


def rules(problems: list[Problem]) -> set[str]:
    return {p.rule for p in problems}


def only(fixture: Fixture, rule: str) -> list[str]:
    """The problems' texts, after asserting every one is of this rule."""
    problems = fixture.problems()
    assert problems, f"expected a {rule} problem, found none"
    assert rules(problems) == {rule}, [str(p) for p in problems]
    return [str(p) for p in problems]


def word(sentence: Json, text: str) -> Json:
    return next(w for w in sentence["words"] if w["text"] == text)


def test_the_five_sentence_fixture_passes(fixture: Fixture) -> None:
    assert fixture.problems() == []


# The files


def test_a_file_that_is_not_json_is_refused(fixture: Fixture) -> None:
    (fixture.root / "units/u01/u01-l01.json").write_text("{", encoding="utf-8")
    [message] = only(fixture, "json")
    assert "u01-l01.json: is not valid JSON" in message


def test_a_sentence_without_english_is_refused_by_the_schema(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s.pop("en"))
    [message] = only(fixture, "schema")
    assert "sentence u01-l01-s02" in message and "'en' is a required property" in message


def test_a_label_outside_the_vocabulary_is_refused_by_the_schema(fixture: Fixture) -> None:
    fixture.sentence(3, lambda s: word(s, "elan")["parts"][1].update(label=["first-person"]))
    [message] = only(fixture, "schema")
    assert 'word "elan"' in message


def test_a_ladder_file_must_be_named_by_its_id(fixture: Fixture) -> None:
    (fixture.root / "units/u01/u01-l01.json").rename(fixture.root / "units/u01/other.json")
    [message] = only(fixture, "layout")
    assert 'is ladder "u01-l01" but is named other.json' in message


def test_a_ladder_its_unit_does_not_plan_is_refused(fixture: Fixture) -> None:
    source = fixture.root / "units/u01/u01-l01.json"
    (fixture.root / "units/u01/u01-l03.json").write_text(
        source.read_text(encoding="utf-8").replace("u01-l01", "u01-l03"), encoding="utf-8"
    )
    [message] = only(fixture, "layout")
    assert 'u01-l03.json: is ladder "u01-l03", which u01/unit.json does not plan' in message


def test_a_sentence_id_must_start_with_its_ladder_id(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s.update(id="u01-l02-s02"))
    [message] = only(fixture, "layout")
    assert 'start with its ladder\'s, "u01-l01-s"' in message


def test_sentence_ids_are_unique(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s.update(id="u01-l01-s01"))
    [message] = only(fixture, "unique")
    assert "sentence u01-l01-s01: has the same id" in message


def test_pattern_ids_are_unique(fixture: Fixture) -> None:
    fixture.edit("patterns.json", lambda d: d["patterns"].append(dict(d["patterns"][0])))
    [message] = only(fixture, "unique")
    assert 'pattern id "olema" 2 times' in message


# The curriculum's data


def test_a_unit_ends_with_its_one_story_ladder(fixture: Fixture) -> None:
    def swap(unit: Json) -> None:
        unit["ladders"][0]["kind"], unit["ladders"][1]["kind"] = "story", "step"

    fixture.edit("units/u01/unit.json", swap)
    [message] = only(fixture, "curriculum")
    assert "exactly one story ladder, the last one" in message


def test_a_pattern_is_introduced_in_a_planned_ladder(fixture: Fixture) -> None:
    fixture.edit("patterns.json", lambda d: d["patterns"][3].update(ladder="u01-l07"))
    [message] = only(fixture, "curriculum")
    assert '"imperative" is introduced in ladder "u01-l07", which no unit plans' in message


def test_an_anchor_word_vabamorf_does_not_know_is_refused(fixture: Fixture) -> None:
    fixture.edit("units/u02/unit.json", lambda u: u["anchors"][0]["words"].append("tubba"))
    [message] = only(fixture, "curriculum")
    assert 'word "tubba": is an anchor word (Home) that Vabamorf does not know' in message


def test_a_ladder_stays_within_two_sentences_of_its_target(fixture: Fixture) -> None:
    fixture.edit("units/u01/unit.json", lambda u: u["ladders"][0].update(sentences=8))
    [message] = only(fixture, "ladder-size")
    assert "has 5 sentences; its target is 8 (±2)" in message


# A sentence and its words


def test_parts_join_to_spell_the_word(fixture: Fixture) -> None:
    fixture.sentence(4, lambda s: word(s, "koolis")["parts"][0].update(text="kool"))
    [message] = only(fixture, "parts")
    assert 'word "koolis": its parts "kool" + "s" spell "kools", not "koolis"' in message


def test_the_words_cover_the_whole_sentence(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s.update(et="Kus sa elad täna?"))
    [message] = only(fixture, "cover")
    assert 'has text the words do not cover: "täna?"' in message


def test_the_words_come_in_the_sentence_order(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s.update(et="Kus elad sa?"))
    [message] = only(fixture, "cover")
    assert 'word "sa": is next in the words, but the sentence goes on with "elad' in message


def test_a_word_is_not_cut_from_a_longer_one(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s.update(et="Kus sa eladki?"))
    [message] = only(fixture, "cover")
    assert 'word "elad": is only the start of a longer word' in message


def test_a_pattern_tag_must_exist(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s["patterns"].append("subjunctive"))
    [message] = only(fixture, "pattern-ref")
    assert 'the pattern "subjunctive", which patterns.json does not have' in message


def test_a_pattern_note_needs_its_tag(fixture: Fixture) -> None:
    fixture.sentence(5, lambda s: s.update(notes=[{"pattern": "imp-present", "text": "x"}]))
    [message] = only(fixture, "pattern-ref")
    assert 'has a note for the pattern "imp-present" but is not tagged with it' in message


def test_every_sentence_has_its_audio_file(fixture: Fixture) -> None:
    (fixture.root / "audio/u01-l01-s03.mp3").unlink()
    fixture.sentence(2, lambda s: s.pop("audio"))
    messages = only(fixture, "audio")
    assert any("sentence u01-l01-s02: has no audio file" in m for m in messages)
    assert any('"u01-l01-s03.mp3", which is not in content/audio/' in m for m in messages)


def test_audio_cannot_point_outside_the_audio_folder(fixture: Fixture) -> None:
    fixture.sentence(2, lambda s: s.update(audio="../patterns.json"))
    only(fixture, "audio")


def test_a_sentence_stays_in_its_units_length_band(fixture: Fixture) -> None:
    fixture.edit("units/u01/unit.json", lambda u: u["length"].update(max=5))
    [message] = only(fixture, "length")
    assert "sentence u01-l01-s04: has 6 words; unit u01 sentences have 2-5" in message


# Vabamorf


def _misspell(sentence: Json) -> None:
    sentence["et"] = "Anna on kooolis, ma lähen koju."
    w = word(sentence, "koolis")
    w["text"] = "kooolis"
    w["parts"][0]["text"] = "koooli"


def test_a_form_vabamorf_does_not_know_is_refused_with_the_spellers_hint(
    fixture: Fixture,
) -> None:
    fixture.sentence(4, _misspell)
    [message] = only(fixture, "vabamorf-unknown")
    assert (
        'word "kooolis": is not a word form Vabamorf knows; the speller suggests koolis' in message
    )


def test_the_base_is_one_of_vabamorfs_lemmas(fixture: Fixture) -> None:
    fixture.sentence(4, lambda s: word(s, "koolis").update(base="koolis"))
    [message] = only(fixture, "vabamorf-base")
    assert "lemmas for it are: kool, koolma" in message


def test_a_label_vabamorf_does_not_read_is_refused(fixture: Fixture) -> None:
    fixture.sentence(
        4, lambda s: word(s, "koolis")["parts"][1].update(label=["el"], meaning="from (elative)")
    )
    [message] = only(fixture, "vabamorf-label")
    assert (
        "has parts labelled el, but Vabamorf reads it (base kool) only as: sg+in (sg in)" in message
    )


def test_an_ending_without_its_label_is_refused(fixture: Fixture) -> None:
    fixture.sentence(3, lambda s: word(s, "elan")["parts"][1].pop("label"))
    [message] = only(fixture, "vabamorf-label")
    assert "plain (no ending)" in message and "1sg+pres (n)" in message


def test_a_name_must_be_read_as_that_name(fixture: Fixture) -> None:
    fixture.sentence(3, lambda s: word(s, "Tallinnas").update(base="Tallinna"))
    [message] = only(fixture, "vabamorf-base")
    assert 'is marked as a name, but Vabamorf does not read it as the name "Tallinna"' in message


def test_a_names_labels_are_checked_too(fixture: Fixture) -> None:
    fixture.sentence(
        3, lambda s: word(s, "Tallinnas")["parts"][1].update(label=["ad"], meaning="at (adessive)")
    )
    only(fixture, "vabamorf-label")


def _koolis(*parts: Json) -> object:
    return lambda s: word(s, "koolis").update(parts=list(parts))


def test_a_label_on_the_stem_is_refused(fixture: Fixture) -> None:
    fixture.sentence(
        4,
        _koolis(
            {"text": "kooli", "meaning": "school (inessive)", "label": ["in"]},
            {"text": "s", "meaning": "in"},
        ),
    )
    [message] = only(fixture, "vabamorf-parts")
    assert (
        'word "koolis": the labelled parts spell "koolis", but Vabamorf\'s ending is "s"' in message
    )


def test_a_word_cut_away_from_its_ending_is_refused(fixture: Fixture) -> None:
    fixture.sentence(
        4,
        _koolis(
            {"text": "koo", "meaning": "school"},
            {"text": "lis", "meaning": "in (inessive)", "label": ["in"]},
        ),
    )
    [message] = only(fixture, "vabamorf-parts")
    assert 'the labelled parts spell "lis", but Vabamorf\'s ending is "s"' in message


def test_a_regular_form_left_whole_without_a_note_is_refused(fixture: Fixture) -> None:
    fixture.sentence(
        4, _koolis({"text": "koolis", "meaning": "in school (inessive)", "label": ["in"]})
    )
    [message] = only(fixture, "vabamorf-parts")
    assert 'is one part, but Vabamorf reads a stem and the ending "s"' in message


def test_an_irregular_form_is_one_part_with_a_note(fixture: Fixture) -> None:
    fixture.sentence(4, lambda s: word(s, "koju")["parts"][0].pop("note"))
    assert fixture.problems() == []  # no ending: one part carries the label
    fixture.sentence(
        4,
        lambda s: word(s, "koju").update(
            parts=[
                {"text": "ko", "meaning": "home"},
                {"text": "ju", "meaning": "to (illative)", "label": ["ill"]},
            ]
        ),
    )
    [message] = only(fixture, "vabamorf-parts")
    assert "has no ending in Vabamorf's reading (adt), so it is one part" in message


def test_the_clitic_is_its_own_last_part(fixture: Fixture) -> None:
    def ongi(sentence: Json) -> None:
        sentence["et"] = "Anna ongi koolis, ma lähen koju."
        word(sentence, "on").update(
            text="ongi",
            parts=[
                {"text": "on", "meaning": "is", "label": ["3sg"], "note": "irregular"},
                {"text": "gi", "meaning": "indeed", "label": ["gi"]},
            ],
        )

    fixture.sentence(4, ongi)
    assert fixture.problems() == []
    fixture.sentence(
        4,
        lambda s: word(s, "ongi").update(
            parts=[{"text": "ongi", "meaning": "is indeed", "label": ["3sg", "gi"]}]
        ),
    )
    [message] = only(fixture, "vabamorf-parts")
    assert 'word "ongi": its clitic "gi" belongs in a last part labelled gi' in message


# Fixed phrases and anchor words


def test_a_fixed_phrase_of_a_later_unit_is_refused(fixture: Fixture) -> None:
    def later(sentence: Json) -> None:
        sentence["et"] = "Tere tulemast!"
        sentence["words"] = [
            {
                "text": "Tere",
                "base": "tere",
                "phrase": "tere tulemast",
                "parts": [{"text": "Tere", "meaning": "hello"}],
            },
            {
                "text": "tulemast",
                "base": "tulema",
                "phrase": "tere tulemast",
                "parts": [
                    {"text": "tule", "meaning": "come"},
                    {"text": "mast", "meaning": "from doing", "label": ["mast"]},
                ],
            },
        ]

    fixture.sentence(5, later)
    fixture.write_forms()
    [message] = only(fixture, "phrase")
    assert 'uses the fixed phrase "tere tulemast" of unit u02; unit u01 comes before it' in message


def test_a_fixed_phrase_no_unit_lists_is_refused(fixture: Fixture) -> None:
    def unlisted(sentence: Json) -> None:
        for w in sentence["words"]:
            w["phrase"] = "palun korda"

    fixture.sentence(5, unlisted)
    messages = only(fixture, "phrase")
    assert any('"palun korda", which no unit lists' in m for m in messages)


def test_the_marked_words_spell_the_phrase(fixture: Fixture) -> None:
    fixture.sentence(1, lambda s: word(s, "hommikust").pop("phrase"))
    [message] = only(fixture, "phrase")
    assert 'the marked words spell "tere"' in message


def test_a_later_units_anchor_word_is_refused(fixture: Fixture) -> None:
    def house(sentence: Json) -> None:
        sentence["et"] = "Anna on majas, ma lähen koju."
        w = word(sentence, "koolis")
        w.update(text="majas", base="maja")
        w["parts"] = [
            {"text": "maja", "meaning": "house"},
            {"text": "s", "meaning": "in (inessive)", "label": ["in"]},
        ]

    fixture.sentence(4, house)
    fixture.edit("forms.json", lambda d: d["overrides"].pop("kool"))
    fixture.write_forms()
    [message] = only(fixture, "later-anchor")
    assert 'has the base "maja", an anchor word of unit u02; unit u01 comes before it' in message


# Patterns


def test_a_pattern_form_outside_a_phrase_needs_its_tag(fixture: Fixture) -> None:
    def no_phrase(sentence: Json) -> None:
        for w in sentence["words"]:
            w.pop("phrase")

    fixture.sentence(5, no_phrase)
    [message] = only(fixture, "pattern-untagged")
    assert (
        'word "korrake": is labelled imp, so the sentence needs the pattern "imperative"' in message
    )


def test_a_pattern_is_not_used_before_its_ladder(fixture: Fixture) -> None:
    fixture.sentence(5, lambda s: s["patterns"].append("imperative"))
    [message] = only(fixture, "pattern-early")
    assert 'the pattern "imperative", which ladder u01-l02 introduces' in message


def test_the_first_sentence_with_a_pattern_carries_its_note(fixture: Fixture) -> None:
    fixture.sentence(1, lambda s: s.pop("notes"))
    [message] = only(fixture, "pattern-note")
    assert 'sentence u01-l01-s01: is the first sentence with the pattern "olema"' in message


def test_a_pattern_note_sits_only_on_its_first_sentence(fixture: Fixture) -> None:
    fixture.sentence(4, lambda s: s.update(notes=[{"pattern": "olema", "text": "again"}]))
    [message] = only(fixture, "pattern-note")
    assert "its note belongs only on its first sentence, u01-l01-s01" in message


def test_a_written_ladder_uses_the_patterns_it_introduces(fixture: Fixture) -> None:
    def untag(sentence: Json) -> None:
        sentence["patterns"] = [p for p in sentence["patterns"] if p != "case-where"]
        sentence.pop("notes", None)

    fixture.sentence(3, untag)
    fixture.sentence(4, untag)
    [message] = only(fixture, "pattern-note")
    assert 'introduces the pattern "case-where", but none of its sentences is tagged' in message


def test_a_pattern_naming_an_unknown_diagram_is_refused(fixture: Fixture) -> None:
    fixture.edit("patterns.json", lambda d: d["patterns"][0].update(diagram="abacus"))
    assert any("abacus" in str(p) for p in fixture.problems())


# Alts


def test_an_alt_of_known_forms_passes(fixture: Fixture) -> None:
    fixture.sentence(3, lambda s: s.update(alt=["Mina elan Tallinnas!"]))
    assert fixture.problems() == []


def test_an_alt_may_use_a_name_of_its_sentence_that_vabamorf_lacks(fixture: Fixture) -> None:
    def add(sentence: Json) -> None:
        sentence["words"][0]["name"] = True
        sentence["words"][0]["text"] = "Novak"
        sentence["alt"] = ["Novak."]

    assert not fixture.morph.readings("Novak")
    fixture.sentence(3, add)
    assert not [p for p in fixture.problems() if "alt" in str(p)]


def test_an_alt_with_a_form_vabamorf_does_not_know_is_refused(fixture: Fixture) -> None:
    fixture.sentence(3, lambda s: s.update(alt=["Mina elan.", "Mina elanx."]))
    [message] = only(fixture, "vabamorf-unknown")
    assert 'word "elanx"' in message and 'in the alt "Mina elanx."' in message


def test_an_alt_without_words_is_refused(fixture: Fixture) -> None:
    fixture.sentence(3, lambda s: s.update(alt=["..."]))
    [message] = only(fixture, "vabamorf-unknown")
    assert "has no words" in message


def _sounds(fixture: Fixture, change: Callable[[Json], None] = lambda _: None) -> None:
    """A passing sounds file, then one thing changed in its pair."""
    (fixture.root / "audio" / "a.mp3").write_bytes(b"a")
    pair = {
        "id": "snd-01",
        "voice": "mari",
        "items": [
            {"et": "uks", "en": "door", "base": "uks", "audio": "a.mp3"},
            {"et": "üks", "en": "one", "base": "üks", "audio": "a.mp3"},
        ],
    }
    change(pair)
    data = {"groups": [{"id": "u", "title": "ü", "intro": "ü", "pairs": [pair]}]}
    (fixture.root / "sounds.json").write_text(json.dumps(data), encoding="utf-8")


def test_a_sounds_pair_of_real_words_with_audio_passes(fixture: Fixture) -> None:
    _sounds(fixture)
    assert fixture.problems() == []


@pytest.mark.parametrize(
    ("change", "says"),
    [
        ({"base": "kool"}, "Vabamorf"),
        ({"phrase": {"et": "see maja", "en": "x"}}, "not in its phrase"),
        ({"phrase": {"et": "uks xqzv", "en": "x"}}, "not a word"),
        ({"et": "üks", "base": "üks"}, "same text twice"),
        ({"audio": "gone.mp3"}, "not in content/audio/"),
        ({"audio": None}, "has no audio file"),
    ],
)
def test_a_broken_sounds_word_is_refused(
    fixture: Fixture, change: dict[str, str | None], says: str
) -> None:
    def apply(pair: Json) -> None:
        item = pair["items"][0]
        item.update(change)
        for key in [k for k, v in item.items() if v is None]:
            del item[key]

    _sounds(fixture, apply)
    assert any(says in message for message in only(fixture, "sounds"))


# How a part's meaning reads


def test_a_part_meaning_must_name_its_case_in_the_one_spelling(fixture: Fixture) -> None:
    fixture.sentence(4, lambda s: word(s, "koolis")["parts"][1].update(meaning="(in)"))
    [message] = only(fixture, "meaning")
    assert 'word "koolis": its part "s" means "(in)"; with its labels it reads' in message
    assert '"<English> (inessive)"' in message
