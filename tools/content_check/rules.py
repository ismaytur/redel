"""The content rules. Each returns the problems it finds, in plain words."""

import unicodedata
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any

from .forms import check_forms
from .labels import PATTERN_SIGNS, Features, describe, matches, meaning_problem
from .load import Content, Ladder, Problem, Unit
from .morph import Morph, Reading

LADDER_SLACK = 2  # a ladder may be this many sentences off its target


@dataclass
class Placed:
    """A sentence with where it stands in the course."""

    file: str
    unit: Unit
    ladder: Ladder
    position: tuple[int, int, int]  # unit, ladder within unit, sentence within ladder
    data: dict[str, Any]

    @property
    def id(self) -> str:
        return str(self.data["id"])

    def problem(self, message: str, rule: str, word: str = "") -> Problem:
        return Problem(self.file, self.id, word, message, rule)


class Course:
    """The content in course order, with the lookups the rules share."""

    def __init__(self, content: Content) -> None:
        self.content = content
        self.patterns = {p["id"]: p for p in content.patterns}
        self.ladder_position: dict[str, tuple[int, int]] = {}
        self.ladder_unit: dict[str, int] = {}
        for ui, unit in enumerate(content.units):
            for li, plan in enumerate(unit.data["ladders"]):
                self.ladder_position.setdefault(plan["id"], (ui, li))
                self.ladder_unit.setdefault(plan["id"], ui)
        self.written = {ladder.data["id"] for unit in content.units for ladder in unit.ladders}
        self.sentences = list(self._placed())

    def _placed(self) -> Iterator[Placed]:
        for ui, unit in enumerate(self.content.units):
            order = [plan["id"] for plan in unit.data["ladders"]]
            ladders = sorted(
                (lad for lad in unit.ladders if lad.data["id"] in order),
                key=lambda lad: order.index(lad.data["id"]),
            )
            for ladder in ladders:
                li = order.index(ladder.data["id"])
                for si, sentence in enumerate(ladder.data["sentences"]):
                    yield Placed(
                        self.content.name(ladder.path), unit, ladder, (ui, li, si), sentence
                    )

    def unit_name(self, index: int) -> str:
        return str(self.content.units[index].data["id"])


def _trim(token: str) -> str:
    """The token without the punctuation around it."""
    while token and _is_separator(token[0]):
        token = token[1:]
    while token and _is_separator(token[-1]):
        token = token[:-1]
    return token


def _spelling_hint(word: str, morph: Morph) -> str:
    hints = morph.suggestions(word)
    return f"; the speller suggests {', '.join(hints)}" if hints else ""


def _claimed(word: dict[str, Any]) -> Features:
    return frozenset(label for part in word["parts"] for label in part.get("label", []))


def _is_separator(char: str) -> bool:
    return not unicodedata.category(char).startswith(("L", "N", "M"))


# Structure: names, places and ids


def layout(course: Course) -> Iterator[Problem]:
    content = course.content
    for unit in content.units:
        uid = unit.data["id"]
        name = content.name(unit.path)
        if unit.path.parent.name != uid:
            yield Problem(
                name,
                "",
                "",
                f'is unit "{uid}" but sits in folder "{unit.path.parent.name}"',
                "layout",
            )
        planned = {plan["id"] for plan in unit.data["ladders"]}
        for plan in unit.data["ladders"]:
            if not plan["id"].startswith(uid + "-"):
                yield Problem(
                    name,
                    "",
                    "",
                    f'plans ladder "{plan["id"]}", which belongs to another unit',
                    "layout",
                )
        for ladder in unit.ladders:
            lid = ladder.data["id"]
            lname = content.name(ladder.path)
            if ladder.path.stem != lid:
                yield Problem(
                    lname, "", "", f'is ladder "{lid}" but is named {ladder.path.name}', "layout"
                )
            if lid not in planned:
                yield Problem(
                    lname,
                    "",
                    "",
                    f'is ladder "{lid}", which {uid}/unit.json does not plan',
                    "layout",
                )
            for sentence in ladder.data["sentences"]:
                if not sentence["id"].startswith(lid + "-s"):
                    yield Problem(
                        lname,
                        sentence["id"],
                        "",
                        f'has an id that does not start with its ladder\'s, "{lid}-s"',
                        "layout",
                    )


def unique_ids(course: Course) -> Iterator[Problem]:
    content = course.content
    for pid, count in Counter(p["id"] for p in content.patterns).items():
        if count > 1:
            yield Problem(
                content.name(content.patterns_path),
                "",
                "",
                f'has the pattern id "{pid}" {count} times',
                "unique",
            )
    planned = Counter(plan["id"] for unit in content.units for plan in unit.data["ladders"])
    for lid, count in planned.items():
        if count > 1:
            yield Problem(
                content.name(content.root / "units"),
                "",
                "",
                f'the ladder id "{lid}" is planned {count} times',
                "unique",
            )
    seen: dict[str, str] = {}
    for unit in content.units:
        for ladder in unit.ladders:
            for sentence in ladder.data["sentences"]:
                sid, name = sentence["id"], content.name(ladder.path)
                if sid in seen:
                    yield Problem(
                        name, sid, "", f"has the same id as a sentence in {seen[sid]}", "unique"
                    )
                else:
                    seen[sid] = name


def curriculum_shape(course: Course) -> Iterator[Problem]:
    """Each unit ends with its one story ladder; bands make sense; patterns name planned ladders."""
    content = course.content
    for unit in content.units:
        name = content.name(unit.path)
        kinds = [plan["kind"] for plan in unit.data["ladders"]]
        if kinds[-1] != "story" or kinds.count("story") != 1:
            yield Problem(
                name, "", "", "must have exactly one story ladder, the last one", "curriculum"
            )
        band = unit.data["length"]
        if band["min"] > band["max"]:
            yield Problem(
                name,
                "",
                "",
                f"has a length band of {band['min']}-{band['max']} words",
                "curriculum",
            )
    for pattern in content.patterns:
        if pattern["ladder"] not in course.ladder_position:
            yield Problem(
                content.name(content.patterns_path),
                "",
                "",
                f'pattern "{pattern["id"]}" is introduced in ladder "{pattern["ladder"]}", which no unit plans',
                "curriculum",
            )


def ladder_size(course: Course) -> Iterator[Problem]:
    content = course.content
    for unit in content.units:
        targets = {plan["id"]: plan["sentences"] for plan in unit.data["ladders"]}
        for ladder in unit.ladders:
            target = targets.get(ladder.data["id"])
            count = len(ladder.data["sentences"])
            if target is not None and abs(count - target) > LADDER_SLACK:
                yield Problem(
                    content.name(ladder.path),
                    "",
                    "",
                    f"has {count} sentences; its target is {target} (±{LADDER_SLACK})",
                    "ladder-size",
                )


# One sentence at a time


def parts_spell(s: Placed) -> Iterator[Problem]:
    for word in s.data["words"]:
        joined = "".join(part["text"] for part in word["parts"])
        if joined != word["text"]:
            shown = " + ".join(f'"{p["text"]}"' for p in word["parts"])
            yield s.problem(
                f'its parts {shown} spell "{joined}", not "{word["text"]}"', "parts", word["text"]
            )


def meanings(s: Placed) -> Iterator[Problem]:
    """Each part's meaning is in the one style: a part with a case or the plural names it."""
    for word in s.data["words"]:
        for part in word["parts"]:
            problem = meaning_problem(part["meaning"], part.get("label", []))
            if problem:
                yield s.problem(f'its part "{part["text"]}" {problem}', "meaning", word["text"])


def words_cover(s: Placed) -> Iterator[Problem]:
    text: str = s.data["et"]
    pos = 0
    for word in s.data["words"]:
        while pos < len(text) and _is_separator(text[pos]):
            pos += 1
        wtext = word["text"]
        if not text.startswith(wtext, pos):
            rest = text[pos : pos + len(wtext) + 8] or "nothing"
            yield s.problem(
                f'is next in the words, but the sentence goes on with "{rest}"', "cover", wtext
            )
            return
        end = pos + len(wtext)
        if end < len(text) and not _is_separator(text[end]):
            yield s.problem("is only the start of a longer word in the sentence", "cover", wtext)
            return
        pos = end
    rest = text[pos:]
    if any(not _is_separator(c) for c in rest):
        yield s.problem(f'has text the words do not cover: "{rest.strip()}"', "cover")


def pattern_refs(s: Placed, course: Course) -> Iterator[Problem]:
    tags = s.data["patterns"]
    for pid, count in Counter(tags).items():
        if pid not in course.patterns:
            yield s.problem(
                f'is tagged with the pattern "{pid}", which patterns.json does not have',
                "pattern-ref",
            )
        if count > 1:
            yield s.problem(f'is tagged with the pattern "{pid}" {count} times', "pattern-ref")
    for note in s.data.get("notes", []):
        pid = note.get("pattern")
        if pid is not None and pid not in tags:
            yield s.problem(
                f'has a note for the pattern "{pid}" but is not tagged with it', "pattern-ref"
            )


def audio(s: Placed, course: Course) -> Iterator[Problem]:
    name = s.data.get("audio")
    if name is None:
        yield s.problem("has no audio file", "audio")
        return
    audio_dir = (course.content.root / "audio").resolve()
    path = (audio_dir / name).resolve()
    if not path.is_relative_to(audio_dir) or not path.is_file():
        yield s.problem(f'has the audio file "{name}", which is not in content/audio/', "audio")


def sounds(content: Content, morph: Morph) -> Iterator[Problem]:
    """The Sounds page: real words, spoken in different ways within a pair, with their audio."""
    if content.sounds is None:
        return
    file = content.name(content.sounds.path)
    audio_dir = (content.root / "audio").resolve()
    seen: set[str] = set()
    for pair in (p for group in content.sounds.data["groups"] for p in group["pairs"]):

        def problem(message: str, word: str = "", pair_id: str = pair["id"]) -> Problem:
            return Problem(file, pair_id, word, message, "sounds")

        if pair["id"] in seen:
            yield problem("repeats the id")
        seen.add(pair["id"])
        spoken = [item.get("phrase", item)["et"] for item in pair["items"]]
        if len(set(spoken)) != len(spoken):
            yield problem("says the same text twice, so there is no contrast to hear")
        for item in pair["items"]:
            word = item["et"]
            if item["base"] not in {r.lemma for r in morph.readings(word)}:
                yield problem(f'is not a form of "{item["base"]}" that Vabamorf knows', word)
            if "phrase" in item:
                tokens = [_trim(t) for t in item["phrase"]["et"].split()]
                if word not in tokens:
                    yield problem("is not in its phrase", word)
                for token in tokens:
                    if not morph.readings(token):
                        yield problem(
                            f"is not a word Vabamorf knows{_spelling_hint(token, morph)}", token
                        )
            name = item.get("audio")
            if name is None:
                yield problem("has no audio file", word)
            elif not (audio_dir / name).is_file():
                yield problem(f'has the audio file "{name}", which is not in content/audio/', word)


def length(s: Placed) -> Iterator[Problem]:
    band = s.unit.data["length"]
    count = len(s.data["words"])
    if not band["min"] <= count <= band["max"]:
        yield s.problem(
            f"has {count} words; unit {s.unit.data['id']} sentences have {band['min']}-{band['max']}",
            "length",
        )


def alternatives(s: Placed, morph: Morph) -> Iterator[Problem]:
    """Every form of an alt is one Vabamorf knows, or a name the sentence itself has."""
    names = {w["text"] for w in s.data["words"] if w.get("name")}
    for alt in s.data.get("alt", []):
        tokens = [t for t in (_trim(raw) for raw in alt.split()) if t]
        if not tokens:
            yield s.problem(f'has the alt "{alt}", which has no words', "vabamorf-unknown")
        for token in tokens:
            if token not in names and not morph.readings(token):
                yield s.problem(
                    f'is in the alt "{alt}" and is not a word form Vabamorf knows'
                    f"{_spelling_hint(token, morph)}",
                    "vabamorf-unknown",
                    token,
                )


def _readings_text(readings: list[Reading]) -> str:
    shown = dict.fromkeys(
        f"{describe(f)} ({r.form or 'no form'})" for r in readings for f in r.features
    )
    return "; ".join(shown) or "no reading"


def vabamorf(s: Placed, morph: Morph) -> Iterator[Problem]:
    for word in s.data["words"]:
        wtext, base = word["text"], word["base"]
        if word.get("name"):
            readings = list(morph.name_readings(wtext))
            named = [r for r in readings if r.is_name and r.lemma == base]
            if not named:
                lemmas = ", ".join(sorted({r.lemma for r in readings if r.is_name})) or "none"
                yield s.problem(
                    f'is marked as a name, but Vabamorf does not read it as the name "{base}" '
                    f"(the names it reads: {lemmas})",
                    "vabamorf-base",
                    wtext,
                )
                continue
            candidates = named
        else:
            readings = list(morph.readings(wtext))
            if not readings:
                hint = _spelling_hint(wtext, morph)
                name_hint = (
                    ' (if it is a name, mark it "name": true)' if wtext[:1].isupper() else ""
                )
                yield s.problem(
                    f"is not a word form Vabamorf knows{hint}{name_hint}", "vabamorf-unknown", wtext
                )
                continue
            candidates = [r for r in readings if r.lemma == base]
            if not candidates:
                lemmas = ", ".join(sorted({r.lemma for r in readings}))
                yield s.problem(
                    f'has the base "{base}", but Vabamorf\'s lemmas for it are: {lemmas}',
                    "vabamorf-base",
                    wtext,
                )
                continue
        claimed = _claimed(word)
        fitting = [r for r in candidates if any(matches(claimed, f) for f in r.features)]
        if not fitting:
            yield s.problem(
                f"has parts labelled {describe(claimed)}, but Vabamorf reads it (base {base}) only as: "
                f"{_readings_text(candidates)}",
                "vabamorf-label",
                wtext,
            )
            continue
        cuts = [_cut_problem(word["parts"], r) for r in fitting]
        if all(cuts):
            yield s.problem(str(cuts[0]), "vabamorf-parts", wtext)


# Labels that don't sit on the ending: comparison is derivation (Vabamorf's ending for `suurem`
# is 0), and the -gi/-ki clitic follows the ending.
NOT_ENDING = frozenset({"comp", "super", "gi"})


def _cut_problem(parts: list[dict[str, Any]], reading: Reading) -> str | None:
    """Why the parts don't cut the word where Vabamorf's ending is, or None if they do. A word
    that is one part with a note (an irregular form) may carry any label."""
    if len(parts) == 1 and "note" in parts[0]:
        return None
    if reading.clitic:
        last = parts[-1]
        if last.get("label") != ["gi"] or last["text"].lower() != reading.clitic:
            return f'its clitic "{reading.clitic}" belongs in a last part labelled gi'
        parts = parts[:-1]
        if len(parts) == 1 and "note" in parts[0]:
            return None
    first = next((i for i, p in enumerate(parts) if set(p.get("label", [])) - NOT_ENDING), None)
    ending = "" if reading.ending == "0" else reading.ending
    if not ending:
        if first is None or len(parts) == 1:
            return None
        return (
            f"has no ending in Vabamorf's reading ({reading.form}), so it is one part carrying "
            "its label (with a note if it is irregular)"
        )
    if first is None:
        return None
    tail = "".join(p["text"] for p in parts[first:])
    if tail.lower() == ending.lower():
        return None
    if len(parts) == 1:
        return (
            f'is one part, but Vabamorf reads a stem and the ending "{ending}": split it there, '
            "or, if it is irregular, keep it whole with a note"
        )
    return f'the labelled parts spell "{tail}", but Vabamorf\'s ending is "{ending}"'


def phrases(s: Placed, course: Course) -> Iterator[Problem]:
    ui = s.position[0]
    allowed = {p for unit in course.content.units[: ui + 1] for p in unit.data["phrases"]}
    later = {
        p: unit.data["id"]
        for unit in reversed(course.content.units[ui + 1 :])
        for p in unit.data["phrases"]
    }
    groups: list[tuple[str, list[str]]] = []
    previous = None
    for word in s.data["words"]:
        phrase = word.get("phrase")
        if phrase is not None and phrase == previous:
            groups[-1][1].append(word["text"])
        elif phrase is not None:
            groups.append((phrase, [word["text"]]))
        previous = phrase
    for phrase, words in groups:
        if phrase in later and phrase not in allowed:
            yield s.problem(
                f'uses the fixed phrase "{phrase}" of unit {later[phrase]}; unit {s.unit.data["id"]} comes before it',
                "phrase",
                words[0],
            )
        elif phrase not in allowed:
            yield s.problem(
                f'is marked as the fixed phrase "{phrase}", which no unit lists', "phrase", words[0]
            )
        spelled = " ".join(words).lower()
        if spelled != phrase.lower():
            yield s.problem(
                f'is marked as the fixed phrase "{phrase}", but the marked words spell "{spelled}"',
                "phrase",
                words[0],
            )


def anchor_units(course: Course, morph: Morph) -> dict[str, int]:
    """Lemma -> the first unit whose anchor list has it. An anchor that is not its own lemma
    (`palun` is a form of `paluma`) stands for the lemmas Vabamorf gives it."""
    first: dict[str, int] = {}
    for ui, unit in enumerate(course.content.units):
        for field in unit.data["anchors"]:
            for anchor in field["words"]:
                lemmas = {r.lemma for r in morph.readings(anchor)}
                for lemma in {anchor} if anchor in lemmas or not lemmas else lemmas:
                    first.setdefault(lemma, ui)
    return first


def anchors_known(course: Course, morph: Morph) -> Iterator[Problem]:
    for unit in course.content.units:
        for field in unit.data["anchors"]:
            for anchor in field["words"]:
                if not morph.readings(anchor):
                    yield Problem(
                        course.content.name(unit.path),
                        "",
                        anchor,
                        f"is an anchor word ({field['field']}) that Vabamorf does not know",
                        "curriculum",
                    )


def later_anchors(s: Placed, course: Course, anchors: dict[str, int]) -> Iterator[Problem]:
    ui = s.position[0]
    for word in s.data["words"]:
        if word.get("name") or word.get("phrase"):
            continue
        unit = anchors.get(word["base"])
        if unit is not None and unit > ui:
            yield s.problem(
                f'has the base "{word["base"]}", an anchor word of unit {course.unit_name(unit)}; '
                f"unit {s.unit.data['id']} comes before it",
                "later-anchor",
                word["text"],
            )


def untagged_patterns(s: Placed, course: Course) -> Iterator[Problem]:
    tags = set(s.data["patterns"])
    for word in s.data["words"]:
        if word.get("phrase"):
            continue
        claimed = _claimed(word)
        for sign, options in PATTERN_SIGNS:
            if sign <= claimed and not tags.intersection(options):
                known = [o for o in options if o in course.patterns] or list(options)
                need = (
                    f'the pattern "{known[0]}"'
                    if len(known) == 1
                    else "one of the patterns " + ", ".join(f'"{o}"' for o in known)
                )
                yield s.problem(
                    f"is labelled {describe(sign)}, so the sentence needs {need} in its tags",
                    "pattern-untagged",
                    word["text"],
                )


# Across sentences: where each pattern comes in


def pattern_order(course: Course) -> Iterator[Problem]:
    first_use: dict[str, Placed] = {}
    for s in course.sentences:
        for pid in s.data["patterns"]:
            pattern = course.patterns.get(pid)
            if pattern is None or pattern["ladder"] not in course.ladder_position:
                continue
            if s.position[:2] < course.ladder_position[pattern["ladder"]]:
                yield s.problem(
                    f'is tagged with the pattern "{pid}", which ladder {pattern["ladder"]} introduces; '
                    "this sentence comes before that ladder",
                    "pattern-early",
                )
            else:
                first_use.setdefault(pid, s)

    for pid, pattern in course.patterns.items():
        if pattern["ladder"] not in course.written:
            continue  # its ladder isn't written yet: nothing to hold it to
        first = first_use.get(pid)
        if first is None or first.ladder.data["id"] != pattern["ladder"]:
            ladder = next(
                lad
                for unit in course.content.units
                for lad in unit.ladders
                if lad.data["id"] == pattern["ladder"]
            )
            yield Problem(
                course.content.name(ladder.path),
                "",
                "",
                f'introduces the pattern "{pid}", but none of its sentences is tagged with it',
                "pattern-note",
            )
            continue
        if not any(n.get("pattern") == pid for n in first.data.get("notes", [])):
            yield first.problem(
                f'is the first sentence with the pattern "{pid}" and needs a note for it',
                "pattern-note",
            )
        for s in course.sentences:
            if s is not first and any(n.get("pattern") == pid for n in s.data.get("notes", [])):
                yield s.problem(
                    f'has a note for the pattern "{pid}"; its note belongs only on its first sentence, {first.id}',
                    "pattern-note",
                )


def check(content: Content, morph: Morph) -> list[Problem]:
    course = Course(content)
    problems = list(content.problems)
    for rule in (layout, unique_ids, curriculum_shape, ladder_size, pattern_order):
        problems.extend(rule(course))
    problems.extend(anchors_known(course, morph))
    anchors = anchor_units(course, morph)
    from .details import pattern_details

    problems.extend(pattern_details(course, morph, anchors))
    for s in course.sentences:
        problems.extend(parts_spell(s))
        problems.extend(meanings(s))
        problems.extend(words_cover(s))
        problems.extend(pattern_refs(s, course))
        problems.extend(audio(s, course))
        problems.extend(length(s))
        problems.extend(vabamorf(s, morph))
        problems.extend(alternatives(s, morph))
        problems.extend(phrases(s, course))
        problems.extend(later_anchors(s, course, anchors))
        problems.extend(untagged_patterns(s, course))
    problems.extend(sounds(content, morph))
    problems.extend(check_forms(content, morph))
    return problems
