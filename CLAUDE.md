# Redel: how to work here

Redel is a personal web app that takes one learner from zero Estonian to the state B1 exam,
through sentence ladders with every word shown in its parts. What is in and out:
`docs/product.md`. The exam: `docs/exam.md`. It is built once and then used without changes, so
everything ships finished: content, tests, docs.

## Where things are
- `app/`: the web app (Vite, Preact, TypeScript strict).
- `content/`: the curriculum, units, ladders and patterns, as data. `content/audio/`:
  the generated audio.
- `tools/`: the content check (Python, EstNLTK) and the audio generator.
- `exam-materials/harno/`: the official sample tasks and recordings. Local only, never
  committed (gitignored).
- `docs/`: how things are now. `docs/reference/`: the learner's early lessons and study plan, read
  only. Local only, never committed (gitignored).
- `mise.toml` and `./redel`: every command.

## Hard rules
- Every command runs through mise: `./redel <task>`, or `./redel exec <command>` for a one-off.
  Never call `node`, `pnpm`, `python`, `uv` or `vitest` directly. Plain reads (`git`, `gh`,
  reading files) stay outside. A script worth running twice becomes a task.
- No personal data in the repository or in logs: no learner progress, no recordings of the
  learner, no `.env`. Progress lives in the learner's browser only.
- The repository is public. The Harno materials and `docs/reference/` stay on the organiser's
  machine only: never committed, never deployed. The app is a public static site with nothing
  personal in it.
- Content is data validated by `./redel content:check`. Nothing ships that fails it.

## Content rules
- Every Estonian sentence comes with its English, its parts for every word, and its audio.
- Parts are honest: joined, they spell the word exactly; each has a plain-English meaning
  (`-s` = in, `-n` = I); irregular forms are one part with a note (`koju` = to home, irregular).
- A pattern is explained once, in its pattern entry, and noted on the first sentence that uses it.
- Sentences are natural Estonian a native speaker would say, at the level of their unit. When in
  doubt, simpler.
- Every word form must be recognised by Vabamorf with the label its parts claim.

## Issues and the board
- The work is GitHub issues on the project board (`gh project item-list 4 --owner
  ismaytur`). Epics are issues with sub-issues.
- Each issue's body starts with **Current state**: what is done, what is next, open questions. At
  the end of every step, rewrite it and add a comment saying what was done and why. A new session
  reads the body; the comments only when it needs history.
- Board status: Backlog (not agreed), Ready (agreed, buildable), In progress (builder started), In
  review (builder handed to its reviewer), Done (joined). The builder moves its issue:
  `gh project item-edit 4 --owner ismaytur --url <issue URL> --field Status --value
  "In progress"`.
- An agreement made in a conversation goes onto its issue before it is built.
- Docs say how things are now; a change updates the docs it touches in the same branch.

## Sessions
- **Coordinator**: starts one builder per issue and one reviewer per builder, with the model and
  effort the issue names; checks reports against the branch and the board.
- **Builder**: builds its issue on its own branch (`issue-<n>-<slug>`, cut from `dev`) in its own
  worktree, with tests and docs; keeps Current state; asks its reviewer when the issue's
  agreements are checked one by one and `./redel check` passes.
- **Reviewer**: gets the issue and the diff, not the history. At most two rounds; anything still
  disputed goes to the organiser.
- **Joining**: after the reviewer agrees, the builder merges `dev` into its branch, runs `./redel
  check`, pushes onto `dev` (`git push origin HEAD:dev`; a rejected push means merge again; never
  force), comments, closes the issue and moves it to Done. `main` moves only by fast-forward to
  `dev` on the organiser's word.
- Commits: small, Conventional Commits (`feat:`, `fix:`, `content:`, `docs:`) with the issue
  number.
- A session writes only in its own worktree and stops only processes it started.

## Code
- TypeScript strict, no `any`; Zod at every boundary (content files, stored progress, imported
  files). Small pure functions; side effects at the edges.
- Few dependencies, each well maintained and doing real work. No UI framework beyond Preact; plain
  CSS with design tokens.
- Every rule is held by a test that fails without it, its name saying the rule.
- Code comments say what and, where not obvious, why, in one line. No issue numbers or doc links
  in code.
- Mobile first: touch targets 44px, readable at 360px wide, keyboard shortcuts on desktop.

## Working with the organiser
- Explanations are short and plain, gist first.
- A question ("can we…? what do you think?") is not a go: answer, propose, wait for a plain yes.
- Say what's right in an idea before disagreeing with it. Check a claim about a library or service
  on its own page before offering it.

## Done
Typed; lint, types and tests pass (`./redel check`); new logic tested; content passes
`./redel content:check`; the docs it touches updated; the issue's agreements checked one by one.
