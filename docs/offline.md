# Install and offline

Redel installs to the home screen and works without a connection after one visit. The code:
`app/src/pwa/` (the worker and the two prompts), `app/plugins/` (the build's side).

## Installing

- **Android and desktop Chrome or Edge**: Today shows an Install button, which opens the browser's
  own prompt.
- **iPhone and iPad**: the browser cannot be asked to install, so Today says the steps: Share, then
  Add to Home Screen. The home-screen app may keep its own progress, apart from Safari's: install
  before starting, or move progress with Export and Import in Settings.
- Not now hides the offer for good (`redel.install-dismissed` in localStorage). It is never shown
  in the installed app or during a session.

The manifest (`app/public/manifest.webmanifest`) is linked with credentials, so a host login does
not block it. The icons are drawn from `app/plugins/icon.ts` by `./redel icons` and committed; a
test fails when they differ.

## Content a unit at a time

The build makes a small index (the sentences' order and the patterns) and one chunk per unit
(`app/plugins/content.ts`). Today's screen needs only the index; Start loads the day's units;
Patterns and Progress load all of them.

## The service worker

Hand-written (`app/src/pwa/worker.ts`), built into `sw.js` after the app with the list of the
build's files and a version made from their contents. It exists only in a build: `./redel dev` and
the tests have none.

| Request | Answer |
| --- | --- |
| The page and the build's files (every unit, icons, manifest) | The copy stored at install |
| `audio/*.mp3` | Stored the first time it is played, then the copy |
| Anything else, the sync endpoint included | Not touched |

- Only a plain 200 that was not redirected is stored, and for audio only an audio type, so a login
  page is never kept as a file.
- Safari asks for media in byte ranges; the worker cuts the range from the stored file.
- Audio is kept across versions (a file's name changes when its sound does).
- A sentence's audio plays offline only if it has been played once before.

**Updates.** A new build installs beside the running one and waits. The app shows "A new version
is ready" with an Update button, which switches and reloads. It looks for a new build at each
start and each time the app comes back to the screen.

**Behind a login.** The page itself comes from the stored copy, so an expired host login does not
show a login screen on opening; whatever talks to the server has to handle that itself.

## What iOS keeps

A home-screen app gets the same storage quota as Safari (up to 60% of the disk), and WebKit does
not expect Safari's seven-day removal of unused sites' data to reach it
([storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/),
[seven-day cap](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). Under
storage pressure a whole origin can still be evicted; the installed app asks for persistent storage.

## Checking it

```
./redel build
./redel preview
```

Open the address once, stop the server, reload: the app still works.
