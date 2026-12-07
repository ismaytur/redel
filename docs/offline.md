# Install and offline

Redel installs to the home screen. One visit saves the whole course, so afterwards every sentence
reads and plays without a connection. The code: `app/src/pwa/` (the worker, the update and the
download), `app/plugins/` (the build's side).

## Installing

- **Android and desktop Chrome or Edge**: Today shows an Install button, which opens the browser's
  own prompt.
- **iPhone and iPad**: the browser cannot be asked to install, so Today says the steps: Share, then
  Add to Home Screen. The home-screen app may keep its own progress, apart from Safari's: install
  before starting.
- On iPhone and iPad the first-run intro also opens with "Add Redel to your Home Screen first"
  (`docs/help.md`), since the offer on Today sits below Start.
- Not now hides the offer for good (`redel.install-dismissed` in localStorage). It is never shown
  in the installed app or during a session.

The manifest (`app/public/manifest.webmanifest`) is linked with credentials, so a host login does
not block it. The icons are drawn from `app/plugins/icon.ts` by `./redel icons` and committed; a
test fails when they differ.

## Content a unit at a time

The build makes a small index (the sentences' order, the patterns, and the unit and ladder
titles) and one chunk per unit: its ladders and each sentence's new words, worked out once over
the whole course (`app/plugins/content.ts`). Today's screen, its story offer included, needs only
the index; Start loads the day's units; a story loads its unit; Patterns and Progress load all of
them.

## The files of a build

| In `app/dist/` | Name | Changes |
| --- | --- | --- |
| `index.html`, `manifest.webmanifest`, `icons/*` | fixed | in place |
| `sw.js` | fixed | in place, whenever anything in the build or the audio list does |
| `assets/*` (the app's code, CSS, one chunk per unit) | content hash in the name | never; new content is a new name |
| `audio/*.mp3` | hash of voice, speed and text | never; a new sound is a new name |

There is no separate version file: **the version is inside `sw.js`**, with the offline manifest
(the list of the build's files and of every sentence's and Sounds word's audio, made from the content at build time).
So `sw.js` must never be served from a cache, and `assets/*` and `audio/*` may be cached for good.

## The service worker

Hand-written (`app/src/pwa/worker.ts`), built into `sw.js` after the app. It exists only in a
build: `./redel dev` and the tests have none.

| Request | Answer |
| --- | --- |
| The page and the build's files (every unit, icons, manifest) | The copy stored at install |
| `audio/*.mp3` | The stored copy; one not downloaded yet is fetched and stored |
| Anything else | Not touched |

- Only a plain 200 that was not redirected is stored, and for audio only an audio type.
- Safari asks for media in byte ranges; the worker cuts the range from the stored file.

**Downloading the course.** The build's files, units included, are stored at install. The audio
(about 50 MB) follows in the background: the page asks on opening, on coming back to the screen and
when the connection returns, and the worker fetches what it lacks, four files at once, a hundred a
request, until none is left. What is stored is the record of how far it got, so closing the app or
losing the connection only pauses it. Today shows a quiet line with the count meanwhile ("paused"
when nothing arrived, "Not enough space" when the device cannot store more); once all is there it
says "The whole course is saved for offline use" one time (`redel.offline-saved`). The
download goes on during a session and on other screens. It never holds up study.

**Updates apply by themselves.** The app looks for a new build when it opens and each time it comes
back to the screen. A new one installs beside the running one (copying the unchanged `assets/*`
from the old cache), and the app switches to it and reloads as soon as no session, summary or
story page is on screen. While one is installing, Start says "Updating…", for at most 10 seconds
(`UPDATE_WAIT_MS`); a learner who starts after that studies on the old version, and the switch
waits for the session to end. On switching, the old version's files and the audio no sentence uses
are removed, and only the new audio downloads.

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

Open the address once and wait for the download line to go, stop the server, reload: the app
still works and every sentence plays. Build again with a change and reopen: the new version shows
without a tap.
