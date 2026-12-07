"""Key forms: content/forms.json against Vabamorf's synthesiser and the overrides, and the
command that writes it."""

import json
import shutil
from pathlib import Path

import pytest

from content_check.forms import bases, main
from content_check.load import load

from .conftest import FIXTURE, Fixture, Json
from .test_rules import only


def test_the_fixtures_forms_pass_and_a_noun_and_a_verb_have_theirs(fixture: Fixture) -> None:
    assert fixture.problems() == []
    forms = json.loads((FIXTURE / "forms.json").read_text(encoding="utf-8"))["forms"]
    assert forms["hommik"] == ["hommik", "hommiku", "hommikut"]
    assert forms["minema"] == ["minema", "minna", "lähen"]


def test_a_base_without_its_forms_is_refused(fixture: Fixture) -> None:
    fixture.edit("forms.json", lambda d: d["forms"].pop("elama"))
    [message] = only(fixture, "forms-stale")
    assert 'word "elama": has the key forms none, not elama, elada, elan' in message
    assert "run ./redel content:forms" in message


def test_forms_edited_by_hand_are_refused(fixture: Fixture) -> None:
    fixture.edit("forms.json", lambda d: d["forms"].update(elama=["elama", "elada", "elab"]))
    [message] = only(fixture, "forms-stale")
    assert "has the key forms elama, elada, elab, not elama, elada, elan" in message


def test_forms_no_word_needs_are_refused(fixture: Fixture) -> None:
    fixture.edit("forms.json", lambda d: d["forms"].update(maja=["maja", "maja", "maja"]))
    [message] = only(fixture, "forms-stale")
    assert 'word "maja": has key forms, but no word of the course needs them' in message


def test_a_base_the_synthesiser_cant_decide_needs_an_override(fixture: Fixture) -> None:
    fixture.edit("forms.json", lambda d: d["overrides"].pop("kool"))
    [message] = only(fixture, "forms-unknown")
    assert (
        'word "kool": has no key forms: Vabamorf\'s synthesiser gives genitive koola or kooli; '
        "partitive koola or kooli; add an override"
    ) in message


def _override(fixture: Fixture, base: str, override: Json) -> None:
    def change(data: Json) -> None:
        data["overrides"][base] = override
        if "forms" in override:
            data["forms"][base] = override["forms"]
        else:
            data["forms"].pop(base, None)

    fixture.edit("forms.json", change)


def test_a_wrong_override_is_refused(fixture: Fixture) -> None:
    _override(fixture, "kool", {"forms": ["kool", "koolis", "kooli"]})
    [message] = only(fixture, "forms-override")
    assert 'word "kool": is overridden with "koolis", which is not the genitive of kool' in message


def test_an_override_may_give_a_nouns_plural_forms(fixture: Fixture) -> None:
    _override(fixture, "kool", {"forms": ["koolid", "koolide", "koole"]})
    assert fixture.problems() == []


def test_an_override_with_what_vabamorf_gives_anyway_is_refused(fixture: Fixture) -> None:
    _override(fixture, "elama", {"forms": ["elama", "elada", "elan"]})
    [message] = only(fixture, "forms-override")
    assert "is overridden with what Vabamorf gives anyway: remove the override" in message


def test_an_override_with_no_forms_says_why(fixture: Fixture) -> None:
    _override(fixture, "kool", {})
    [message] = only(fixture, "forms-override")
    assert "is overridden with no forms and needs a note saying why" in message
    _override(fixture, "kool", {"note": "a test"})
    assert fixture.problems() == []


def test_an_override_for_a_base_no_word_has_is_refused(fixture: Fixture) -> None:
    fixture.edit("forms.json", lambda d: d["overrides"].update(maja={"note": "a test"}))
    [message] = only(fixture, "forms-override")
    assert 'word "maja": is overridden, but no word of the course has it as its base' in message


def test_the_command_writes_the_forms_and_keeps_the_overrides(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = tmp_path / "content"
    shutil.copytree(FIXTURE, root)
    path = root / "forms.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    data["forms"] = {"maja": ["maja", "maja", "maja"]}
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    assert main([str(root)]) == 0
    assert json.loads(path.read_text(encoding="utf-8")) == json.loads(
        (FIXTURE / "forms.json").read_text(encoding="utf-8")
    )
    assert "wrote content/forms.json: 8 bases, 0 undecided" in capsys.readouterr().out


def test_the_command_names_the_bases_it_cant_decide(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = tmp_path / "content"
    shutil.copytree(FIXTURE, root)
    (root / "forms.json").unlink()
    assert main([str(root)]) == 0
    out = capsys.readouterr().out
    assert "no key forms for kool: genitive koola or kooli; partitive koola or kooli" in out
    assert "7 bases, 1 undecided" in out


def test_a_number_in_digits_has_no_key_forms(fixture: Fixture) -> None:
    def digits(sentence: Json) -> None:
        sentence["et"] = "Ma elan 1990."
        sentence["words"][2] = {
            "text": "1990",
            "base": "1990",
            "parts": [{"text": "1990", "meaning": "1990"}],
        }

    fixture.sentence(3, digits)
    found = bases(load(fixture.root), fixture.morph)
    assert "1990" not in found
    assert "elama" in found


def _koolis_words(fixture: Fixture, words: Json) -> None:
    fixture.edit("forms.json", lambda d: d["overrides"]["kool"].update(words=words))
    fixture.write_forms()


def test_a_word_may_have_forms_of_its_own_for_a_base_with_two_senses(fixture: Fixture) -> None:
    _koolis_words(fixture, {"koolis": ["kool", "koola", "koola"]})
    assert fixture.problems() == []
    forms = json.loads((fixture.root / "forms.json").read_text(encoding="utf-8"))["forms"]
    assert forms["kool koolis"] == ["kool", "koola", "koola"]
    assert forms["kool"] == ["kool", "kooli", "kooli"]


def test_a_words_own_forms_are_checked_like_an_override(fixture: Fixture) -> None:
    _koolis_words(fixture, {"koolis": ["kool", "koolis", "kooli"]})
    [message] = only(fixture, "forms-override")
    assert 'for "koolis" is overridden with "koolis", which is not the genitive of kool' in message


def test_a_words_own_forms_must_name_a_word_of_the_course(fixture: Fixture) -> None:
    _koolis_words(fixture, {"koolil": ["kool", "kooli", "kooli"]})
    [message] = only(fixture, "forms-override")
    assert 'gives forms for the word "koolil", but no word of the course' in message
