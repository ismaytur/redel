"""./redel content:check: python -m content_check <content folder> [--curriculum <doc>]."""

import argparse
import sys
import time
from pathlib import Path

from .curriculum import compare
from .load import load
from .morph import Morph
from .rules import check


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="content:check", description=__doc__)
    parser.add_argument("content", type=Path, help="the content folder")
    parser.add_argument("--curriculum", type=Path, help="docs/curriculum.md, to compare against")
    args = parser.parse_args(argv)

    started = time.perf_counter()
    content = load(args.content)
    problems = check(content, Morph())
    if args.curriculum:
        problems.extend(compare(content, args.curriculum))
    problems = sorted(set(problems))
    for problem in problems:
        print(problem)

    sentences = sum(len(lad.data["sentences"]) for u in content.units for lad in u.ladders)
    ladders = sum(len(u.ladders) for u in content.units)
    took = time.perf_counter() - started
    summary = (
        f"{sentences} sentences in {ladders} ladders, {len(content.units)} units, "
        f"{len(content.patterns)} patterns ({took:.1f} s)"
    )
    if problems:
        print(f"\ncontent check failed: {len(problems)} problems; {summary}")
        return 1
    print(f"content check passed: {summary}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
