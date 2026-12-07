# Redel

A personal web app for learning Estonian from zero to the state B1 exam, through sentence ladders
with every word shown in its parts, spaced repetition and audio.

## Daily use

1. **Install once.** On the iPhone, open <https://redelapp.pages.dev> in Safari, tap Share, then
   **Add to Home Screen**, and use Redel from there. It downloads the whole course and works
   offline. At a desk, just open the address.
2. **Study each day.** Open **Learn** and press **Start**: reviews first, then the day's new
   sentences (10 to start). Grade each card honestly; **Undo** takes back a wrong tap. Left in the
   middle? **Continue** picks up where you were. When it says _Come back tomorrow_, you're done
   (**Learn 5 more** if you want).
3. **Back up every couple of weeks.** Settings → Backup → **Export** saves a file; keep it in
   iCloud Drive. Redel reminds you after 14 days. Progress lives only in the browser, so this file
   is the only copy.
4. **Moving between devices.** Export on one, **Import** on the other (it merges; nothing is lost).
   The Home Screen app and Safari keep separate progress, so do the same between them.
5. **Updates.** After a change: `./redel deploy`. The app picks it up the next time it is opened.

How learning works (ladders, parts, grades, how sentences come back) is in the app's **Help**.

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
