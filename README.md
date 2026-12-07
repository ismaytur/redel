# Redel

A personal web app for learning Estonian from zero to the state B1 exam, through sentence ladders
with every word shown in its parts, spaced repetition and audio.

- What it is and isn't: `docs/product.md`
- The exam: `docs/exam.md`
- The content format and its check: `docs/content.md`
- Scheduling and stored progress: `docs/progress.md`
- The sentence card (Read, Listen, Recall): `docs/card.md`
- Today, sessions and Settings: `docs/today.md`
- The first-run intro, Help and the grade line: `docs/help.md`
- Audio generation and pruning: `docs/audio.md`
- Install and offline use: `docs/offline.md`
- Hosting and deploying: `docs/hosting.md`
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
`dev`, `build`, `preview`, `deploy`, `lint`, `types`, `test`, `content:check`, `content:forms`, `audio`, `audio:prune`, `check` (all checks, run
before every push), `exec <command>` (a one-off with the pinned tools on PATH).

Tools and caches live in the clone's git folder (`.git/redel/`), shared by its worktrees; deleting
it costs only a new download. Python 3.12 (`.python-version`, installed by uv) runs the content
check in `tools/` (EstNLTK, locked in `tools/uv.lock`, installed into `tools/.venv/`).

### If setup fails on pnpm or uv (attestation)

mise checks the GitHub attestation of each download. On one Mac (mise 2026.11.15) the check for
pnpm and uv failed with `TUF repository load failed ... bad protocol version` while fetching
`tuf-repo-cdn.sigstore.dev`, though `curl` to the same host and the downloads themselves worked:
the fault was mise's own TLS handshake there, not this repository. Try `brew upgrade mise`, then
another network (a VPN or proxy that rewrites TLS is the usual cause), then `./redel setup` again.
Do not turn the verification off.

CI (`.github/workflows/ci.yml`) runs on push to `main` and on demand from the Actions tab.
