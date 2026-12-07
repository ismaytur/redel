# Audio: how it is generated and pruned

Every Estonian sentence, and every word on the Sounds page, has an audio file in `content/audio/`, generated once from TartuNLP's
speech service and kept in the repository. The app only plays files; nothing is synthesised at
run time.

## Commands

```
./redel audio         # generate what is missing, then write each sentence's `audio` field
./redel audio:prune   # remove the files no sentence uses
```

Run `audio` after writing or changing sentences, then `./redel content:check` (it refuses a
sentence with no file). Run `audio:prune` afterwards, only when you want the old files gone: it
refuses while any sentence's audio is not current, so run `audio` first. Both read the content
through the same loader as the check and refuse content that doesn't fit the format.

## How it works

- **Service**: `POST https://api.tartunlp.ai/text-to-speech/v2` with `{"text", "speaker",
  "speed"}`; it answers a WAV (mono, 22,050 Hz, 32-bit float). `speed` is 0.5 to 2, we use 1.
  `GET` on the same URL lists the speakers; the run stops before any request if a voice we use
  isn't there. Code: `tools/audio/tts.py`.
- **Voices**: a sentence's voice is `mari, kalev, liivika, indrek` rotated by the number in its
  id (`u01-l01-s03` is the third), so adding a sentence never changes another's voice. Change
  the voices or the speed in `tools/audio/clips.py` (every file is then new). A dialogue line
  (exam tasks) is a `Clip(text, voice)` with the voice its speaker is given; it needs only a
  collector that yields clips, as `sentence_clip` does for sentences.
- **The Sounds page** (`content/sounds.json`, `docs/help.md`): a pair's words share the voice the
  pair names, so only the sound differs; where an entry has a `phrase`, the phrase is what is
  spoken. The generator writes each entry's `audio` field and `audio:prune` keeps the files. The
  speech service does not make every length contrast equally clear in every voice (and isolated
  words give it no context), so a pair's voice is chosen by comparing the clips' lengths and
  closures; after changing a word or voice, listen to the pair.
- **File name**: the first 16 hex characters of a SHA-256 over voice, speed and text, plus
  `.mp3`. Changed text, voice or speed is a new name, so a new file; the sentence's `audio` field
  is rewritten to it. Two sentences with the same text and voice share a file. The encoder's
  settings are not in the name: to re-encode everything, delete `content/audio/` and run `audio`.
- **Format**: MP3, mono, 22.05 kHz, 40 kbps (about 5 KB per second of speech; a real sentence is
  9 to 18 KB). Plays in iOS Safari, Safari and Chrome (caniuse); Opus is only partial in
  Safari. The encoder is LAME through the `lameenc` wheel, pinned in `tools/pyproject.toml` and
  hash-locked by `tools/uv.lock`; the uv that mise pins installs it. Code: `tools/audio/encode.py`.
- **Polite to the service**: 2 requests at a time, a 60 s timeout, up to 4 retries with doubling
  waits (2, 4, 8, 16 s; a `Retry-After` is honoured) on timeouts, connection errors and 408, 425,
  429, 5xx. Any other refusal (a 400) is not retried.
- **Resumable**: a file is written whole (temp file, then rename), and only missing files are
  requested, so a stopped or partly failed run is finished by running `audio` again. A clip that
  fails is reported and the rest carry on; the exit code is then 1.

## Tests

`tools/tests/test_audio.py` runs everything against a fake speech server on localhost
(`tools/tests/fake_speech.py`): the request shape, retries and giving up, the 2-at-a-time limit,
resuming, regeneration of a changed sentence, pruning, and the encoder. No test reaches the real
service.
