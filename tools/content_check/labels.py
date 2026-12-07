"""The label vocabulary and how each Vabamorf form code reads in it."""

import re
from collections.abc import Iterable

Features = frozenset[str]

CASES = {
    "n": "nom",
    "g": "gen",
    "p": "part",
    "ill": "ill",
    "in": "in",
    "el": "el",
    "all": "all",
    "ad": "ad",
    "abl": "abl",
    "tr": "tr",
    "ter": "ter",
    "es": "es",
    "ab": "ab",
    "kom": "kom",
}
PERSONS = ("1sg", "2sg", "3sg", "1pl", "2pl", "3pl")

# A label a part may leave out: the plain singular, nominative and present need no ending.
UNMARKED = frozenset({"sg", "nom", "pres"})


def _f(*names: str) -> Features:
    return frozenset(names)


def _any_person(*names: str) -> list[Features]:
    """A form that serves every person (`oleks`): with no person, or with any one."""
    return [_f(*names)] + [_f(*names, p) for p in PERSONS]


# Vabamorf verb form code -> the label sets it can stand for.
VERB_FORMS: dict[str, list[Features]] = {
    "n": [_f("pres", "1sg")],
    "d": [_f("pres", "2sg")],
    "b": [_f("pres", "3sg")],
    "me": [_f("pres", "1pl")],
    "te": [_f("pres", "2pl")],
    "vad": [_f("pres", "3pl")],
    "s": [_f("past", "3sg")],
    "sin": [_f("past", "1sg")],
    "sid": [_f("past", "2sg"), _f("past", "3pl")],
    "sime": [_f("past", "1pl")],
    "site": [_f("past", "2pl")],
    # The bare stem: `tule!`, and also the verb after `ei` (`ei tule`), which Vabamorf reads as `o`.
    "o": [_f("imp", "2sg"), _f("neg")],
    "neg o": [_f("neg"), _f("neg", "imp", "2sg")],
    "neg": [_f("neg")],
    "ge": [_f("imp", "2pl")],
    "gem": [_f("imp", "1pl")],
    "gu": [_f("imp", "3sg"), _f("imp", "3pl")],
    "neg ge": [_f("neg", "imp", "2pl")],
    "neg gem": [_f("neg", "imp", "1pl")],
    "neg gu": [_f("neg", "imp", "3sg"), _f("neg", "imp", "3pl")],
    "neg me": [_f("neg", "imp", "1pl")],
    "ks": _any_person("cond"),
    "ksin": [_f("cond", "1sg")],
    "ksid": [_f("cond", "2sg"), _f("cond", "3pl")],
    "ksime": [_f("cond", "1pl")],
    "ksite": [_f("cond", "2pl")],
    "neg ks": [_f("neg", "cond")],
    "nuks": _any_person("cond", "past"),
    "nuksin": [_f("cond", "past", "1sg")],
    "nuksid": [_f("cond", "past", "2sg"), _f("cond", "past", "3pl")],
    "nuksime": [_f("cond", "past", "1pl")],
    "nuksite": [_f("cond", "past", "2pl")],
    "neg nuks": [_f("neg", "cond", "past")],
    "nud": [_f("nud")],
    "neg nud": [_f("neg", "nud")],
    "tud": [_f("tud")],
    "neg tud": [_f("neg", "tud")],
    "takse": [_f("imps", "pres")],
    "ta": [_f("imps", "neg")],
    "ti": [_f("imps", "past")],
    "tagu": [_f("imps", "imp")],
    "taks": [_f("imps", "cond")],
    "tuks": [_f("imps", "cond", "past")],
    "tav": [_f("tav")],
    "tama": [_f("tama")],
    "vat": [_f("quot")],
    "neg vat": [_f("neg", "quot")],
    "nuvat": [_f("quot", "past")],
    "tavat": [_f("quot", "imps")],
    "tuvat": [_f("quot", "imps", "past")],
    "da": [_f("da")],
    "des": [_f("des")],
    "ma": [_f("ma")],
    "mas": [_f("mas")],
    "mast": [_f("mast")],
    "maks": [_f("maks")],
    "mata": [_f("mata")],
    "v": [_f("v")],
}


def form_features(form: str, partofspeech: str, clitic: str) -> list[Features]:
    """The label sets one Vabamorf reading stands for; empty if the code is unknown here."""
    if form in ("", "?"):
        sets = [_f()]
    elif form == "adt":
        sets = [_f("sg", "ill")]
    elif form in VERB_FORMS:
        sets = VERB_FORMS[form]
    else:
        number, _, case = form.partition(" ")
        if number not in ("sg", "pl") or case not in CASES:
            return []
        sets = [_f(number, CASES[case])]
    extra = set()
    if partofspeech == "C":
        extra.add("comp")
    elif partofspeech == "U":
        extra.add("super")
    if clitic:
        extra.add("gi")
    return [s | extra for s in sets]


def matches(claimed: Features, reading: Features) -> bool:
    """The parts claim nothing the reading lacks, and every marked label the reading has."""
    return claimed <= reading and (reading - UNMARKED) <= claimed


def describe(features: Iterable[str]) -> str:
    names = sorted(features, key=ORDER.index)
    return "+".join(names) if names else "plain (no ending)"


# The label order docs/content.md lists, also used to print labels in a fixed order.
ORDER = [
    "sg",
    "pl",
    *CASES.values(),
    *PERSONS,
    "pres",
    "past",
    "cond",
    "imp",
    "quot",
    "imps",
    "neg",
    "da",
    "ma",
    "mas",
    "mast",
    "maks",
    "mata",
    "tama",
    "des",
    "nud",
    "tud",
    "v",
    "tav",
    "comp",
    "super",
    "gi",
]

# Labels that show a pattern is used: a word outside a fixed phrase with these labels needs one
# of the patterns tagged on its sentence. Constructions (the perfect, `ei` + -nud) aren't seen here.
PATTERN_SIGNS: list[tuple[Features, tuple[str, ...]]] = [
    (_f("imp"), ("imperative",)),
    (_f("cond"), ("cond-polite", "cond-if", "cond-past")),
    (_f("past"), ("past", "imp-past", "pluperfect", "cond-past")),
    (_f("imps"), ("imp-present", "imp-past")),
    (_f("tud"), ("tud-passive",)),
    (_f("quot"), ("kaudne",)),
    (_f("des"), ("des",)),
    (_f("mata"), ("mata",)),
    (_f("mas"), ("mas",)),
    (_f("mast"), ("mas",)),
    (_f("super"), ("superlative-im",)),
    (_f("comp"), ("comparison",)),
    (_f("ma"), ("ma-inf", "modals", "future")),
    (
        _f("da"),
        ("da-inf", "meeldib-da", "conj-et", "vaja", "modals", "tuleb", "saab-da", "da-subject"),
    ),
    (_f("tr"), ("ks-for", "ks-become")),
    (_f("es"), ("na",)),
    (_f("ab"), ("ta",)),
    (_f("ter"), ("ni",)),
    (_f("kom"), ("ga",)),
]

# The names a part's meaning gives its case and number (docs/content.md, "How a meaning reads").
CASE_NAMES = {
    "nom": "nominative",
    "gen": "genitive",
    "part": "partitive",
    "ill": "illative",
    "in": "inessive",
    "el": "elative",
    "all": "allative",
    "ad": "adessive",
    "abl": "ablative",
    "tr": "translative",
    "ter": "terminative",
    "es": "essive",
    "ab": "abessive",
    "kom": "comitative",
}


def grammar_name(labels: Iterable[str]) -> str | None:
    """What a part's meaning must call it: `partitive`, `plural`, `partitive plural`; None for a
    part with no case and no plural."""
    names = [CASE_NAMES[label] for label in ORDER if label in CASE_NAMES and label in labels]
    if "pl" in labels:
        names.append("plural")
    return " ".join(names) or None


def meaning_problem(meaning: str, labels: Iterable[str]) -> str | None:
    """Why a part's meaning is not in the one style, or None if it is. With a case or the plural
    it reads `in (inessive)`, `jacket (genitive, whole object)`, `partitive (object)` or `plural`;
    without, it names no case."""
    name = grammar_name(set(labels))
    if name is None:
        named = _CASE_WORD.search(meaning)
        if named:
            return f'names the case "{named[0]}", but the part has no case label'
        return None
    if meaning == name:
        return None  # plural
    shape = _SHAPE.fullmatch(meaning)
    if shape:
        head, inside = shape["head"], shape["inside"]
        if head == name and not inside.startswith(name):
            return None  # partitive (object)
        use = inside.removeprefix(name)
        if head != name and (use == "" or _USE.fullmatch(use)):
            return None  # in (inessive), jacket (genitive, whole object)
    return (
        f'means "{meaning}"; with its labels it reads "<English> ({name})", '
        f'"<English> ({name}, <use>)", "{name} (<use>)" or "{name}"'
    )


_PLAIN = r"[^\s()](?:[^()]*[^\s()])?"  # text with no parentheses and no space at either end
_SHAPE = re.compile(rf"(?P<head>{_PLAIN}) \((?P<inside>{_PLAIN})\)")
_USE = re.compile(rf", {_PLAIN}")
_CASE_WORD = re.compile(r"\b(?:" + "|".join(CASE_NAMES.values()) + r")\b")
