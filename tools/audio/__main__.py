"""./redel audio, ./redel audio:prune: python -m audio generate|prune <content folder>."""

import argparse
import sys
from pathlib import Path

from .run import AudioError, generate, prune
from .tts import API_URL, Client


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="audio", description=__doc__)
    parser.add_argument("action", choices=["generate", "prune"])
    parser.add_argument("content", type=Path, help="the content folder")
    parser.add_argument("--url", default=API_URL, help="the speech API (tests use a fake)")
    args = parser.parse_args(argv)

    try:
        if args.action == "prune":
            removed = prune(args.content)
            print(f"removed {len(removed)} unused audio files")
            return 0
        report = generate(args.content, Client(url=args.url))
    except AudioError as error:
        print(f"audio: {error}", file=sys.stderr)
        return 1
    print(
        f"audio: {len(report.generated)} generated, {report.kept} already there, "
        f"{report.fields_written} sentence fields written, {len(report.failed)} failed"
    )
    for why in report.failed.values():
        print(f"  failed: {why}", file=sys.stderr)
    return 1 if report.failed else 0


if __name__ == "__main__":
    sys.exit(main())
