# Redel

A personal web app for learning Estonian from zero to the state B1 exam, through sentence ladders
with every word shown in its parts, spaced repetition, audio, and an exam lab in the real B1
format.

- What it is and isn't: `docs/product.md`
- The exam: `docs/exam.md`
- How work is done: `CLAUDE.md`

## Setup

On a fresh Mac, with [Homebrew](https://brew.sh):

```sh
brew install mise
git clone git@github.com:ismaytur/redel.git && cd redel
./redel setup   # installs the pinned Node, pnpm, uv, gitleaks, then the packages
./redel dev     # the app at http://localhost:5173
```

Every command goes through `./redel <task>`; `./redel` alone lists them. The main ones:
`dev`, `build`, `preview`, `lint`, `types`, `test`, `check` (all checks, run before every push),
`exec <command>` (a one-off with the pinned tools on PATH).

Tools and caches live in the clone's git folder (`.git/redel/`), shared by its worktrees; deleting
it costs only a new download. Python 3.12 (`.python-version`, installed by uv) is for the content
check in `tools/`, which comes later.

CI (`.github/workflows/ci.yml`) runs on push to `main` and on demand from the Actions tab.
