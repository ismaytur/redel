import json
import shutil
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from content_check.forms import write
from content_check.load import Problem, load
from content_check.morph import Morph
from content_check.rules import check

FIXTURE = Path(__file__).parent / "fixtures" / "content"

Json = dict[str, Any]


@pytest.fixture(scope="session")
def morph() -> Morph:
    return Morph()


class Fixture:
    """A copy of the passing fixture to break one rule in."""

    def __init__(self, root: Path, morph: Morph) -> None:
        self.root = root
        self.morph = morph

    def edit(self, relative: str, change: Callable[[Json], None]) -> None:
        path = self.root / relative
        data = json.loads(path.read_text(encoding="utf-8"))
        change(data)
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    def ladder(self, change: Callable[[Json], None]) -> None:
        self.edit("units/u01/u01-l01.json", change)

    def sentence(self, number: int, change: Callable[[Json], None]) -> None:
        self.ladder(lambda d: change(d["sentences"][number - 1]))

    def write_forms(self) -> None:
        """Brings forms.json up to date, as ./redel content:forms does after a base changes."""
        write(load(self.root), self.morph, self.root / "forms.json")

    def problems(self) -> list[Problem]:
        return check(load(self.root), self.morph)


@pytest.fixture
def fixture(tmp_path: Path, morph: Morph) -> Fixture:
    root = tmp_path / "content"
    shutil.copytree(FIXTURE, root)
    return Fixture(root, morph)
