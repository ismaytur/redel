# Hosting

Redel is a static site on Cloudflare Pages' free plan, at `https://<project>.pages.dev`. No
Functions, storage or Access. The repository is not connected to Cloudflare: `./redel deploy`
uploads the built folder (Direct Upload). A Direct Upload project cannot later be switched to Git
deploys; that would be a new project.

Cloudflare suggests Workers for new static sites. Redel uses Pages for the `pages.dev` address.

The live site is <https://redelapp.pages.dev> (Pages project `redelapp`).

## Setting it up again

Only for a new account or project.

1. Create a free account at <https://dash.cloudflare.com/sign-up> and verify the email. A new
   account may not be able to create a Pages project for its first 48 hours.
2. Log the tool in. A browser opens; approve it. The login is kept outside the repository.

   ```bash
   ./redel wrangler login
   ```

3. Choose the project name, which is the address (`redelapp` gives `redelapp.pages.dev`). Create it:

   ```bash
   ./redel wrangler pages project create redelapp --production-branch main --force
   ```

   `--force` (once, only here) keeps Wrangler from making a Workers project instead.

   The command prints the address; if the name is taken elsewhere, it has a suffix. For another
   name, change `PAGES_PROJECT` in `mise.toml` too.

## Publishing

```bash
./redel deploy
```

It needs the tool logged in (`./redel wrangler login`), or `CLOUDFLARE_API_TOKEN` (with Pages edit
rights) and `CLOUDFLARE_ACCOUNT_ID` set for that run. Neither is kept in the repository.

It installs, checks the content, builds, checks the build (`check:site`) and uploads `app/dist` as
the live site, from whatever is checked out. `--branch main` in the task means "production" to
Cloudflare, whatever the git branch is.

## What is published

Only `app/dist`. `check:site` (also part of `./redel check`) refuses a build that holds anything
from `docs/` or `exam-materials/`, by name or contents, lacks the headers, `robots.txt` or 404
page, or breaks the free plan's limits (20,000 files, 25 MiB each).

## Headers

`app/hosting/_headers`:

| Path | Header | Why |
| --- | --- | --- |
| everything | `X-Robots-Tag: noindex` | not listed by search engines (`robots.txt` also disallows all) |
| `/sw.js` (holds the version) | `Cache-Control: no-store` | a new version is seen at once |
| `/assets/*`, `/audio/*` | `max-age=31536000, immutable` | a changed file gets a new name (audio: from voice, speed and text) |

Everything else has Pages' default, checked with the server on each use. The 404 page makes a
missing file a 404 instead of the app's page.

Pages answers a byte-range request with the whole file (200). The service worker cuts ranges from
its stored copy.
