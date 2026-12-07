"""Vabamorf through EstNLTK: every reading of a word form, cached by form."""

from dataclasses import dataclass
from functools import cache

from estnltk.taggers import VabamorfAnalyzer
from estnltk.vabamorf.morf import spellcheck, synthesize

from .labels import Features, form_features


@dataclass(frozen=True)
class Reading:
    lemma: str
    partofspeech: str
    form: str
    clitic: str
    ending: str  # Vabamorf's ending: "s" for koolis, "0" for none (koju, on)

    @property
    def features(self) -> list[Features]:
        return form_features(self.form, self.partofspeech, self.clitic)

    @property
    def is_name(self) -> bool:
        return self.partofspeech == "H"


class Morph:
    """All readings of a word with no context (no disambiguation). Plain words are analysed
    without guessing, so a form Vabamorf's lexicon lacks has no readings; names may be guessed."""

    def __init__(self) -> None:
        self._strict = VabamorfAnalyzer(guess=False, propername=False)
        self._names = VabamorfAnalyzer(guess=True, propername=True)

    @cache  # noqa: B019 - one Morph per run; the cache is the point
    def readings(self, word: str) -> tuple[Reading, ...]:
        return self._read(self._strict, word)

    @cache  # noqa: B019
    def name_readings(self, word: str) -> tuple[Reading, ...]:
        known = self.readings(word)
        if any(r.is_name for r in known):
            return known
        return self._read(self._names, word)

    @cache  # noqa: B019
    def suggestions(self, word: str) -> tuple[str, ...]:
        result = spellcheck([word], suggestions=True)
        return tuple(result[0]["suggestions"]) if result else ()

    @cache  # noqa: B019
    def synthesise(self, lemma: str, form: str, partofspeech: str) -> tuple[str, ...]:
        """Every form Vabamorf's synthesiser makes of a lemma, with no guessing."""
        found = synthesize(lemma, form, partofspeech=partofspeech, guess=False)
        return tuple(dict.fromkeys(found))

    @staticmethod
    def _read(analyzer: VabamorfAnalyzer, word: str) -> tuple[Reading, ...]:
        return tuple(
            dict.fromkeys(
                Reading(a["lemma"], a["partofspeech"], a["form"], a["clitic"], a["ending"])
                for a in analyzer.analyze_token(word)
            )
        )
