"""The audio generator against a fake speech server: no real network."""

import json
import shutil
from collections.abc import Iterator
from pathlib import Path

import pytest

from audio.__main__ import main
from audio.clips import VOICES, Clip, voice_for
from audio.encode import EncodeError, wav_to_mp3
from audio.run import AudioError, generate, prune
from audio.tts import Client, SpeechError

from .fake_speech import FakeSpeech, wav

FIXTURE = Path(__file__).parent / "fixtures" / "content"
LADDER = "units/u01/u01-l01.json"


@pytest.fixture
def server() -> Iterator[FakeSpeech]:
    fake = FakeSpeech()
    yield fake
    fake.close()


@pytest.fixture
def root(tmp_path: Path) -> Path:
    content = tmp_path / "content"
    shutil.copytree(FIXTURE, content)
    shutil.rmtree(content / "audio")  # the fixture's own stub files
    return content


def client(server: FakeSpeech, sleeps: list[float] | None = None) -> Client:
    record = sleeps if sleeps is not None else []
    return Client(url=server.url, timeout=5, retries=3, backoff=0.01, sleep=record.append)


def sentences(root: Path) -> list[dict]:
    return json.loads((root / LADDER).read_text(encoding="utf-8"))["sentences"]


def edit_sentence(root: Path, number: int, text: str) -> None:
    path = root / LADDER
    data = json.loads(path.read_text(encoding="utf-8"))
    data["sentences"][number - 1]["et"] = text
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


# --- the clips


def test_a_changed_text_voice_or_speed_is_a_new_file_name() -> None:
    base = Clip("Ma elan Tallinnas.", "mari", 1.0)
    assert base.name == Clip("Ma elan Tallinnas.", "mari", 1.0).name
    assert base.name.endswith(".mp3")
    names = {base.name, Clip("Ma elan Tartus.", "mari", 1.0).name}
    names |= {Clip(base.text, "kalev", 1.0).name, Clip(base.text, "mari", 0.9).name}
    assert len(names) == 4


def test_a_sentences_voice_follows_its_number_so_inserting_one_changes_no_other() -> None:
    assert [voice_for(f"u01-l01-s{n:02d}") for n in range(1, 6)] == [
        VOICES[1],
        VOICES[2],
        VOICES[3],
        VOICES[0],
        VOICES[1],
    ]
    assert voice_for("u01-l01-s03") == voice_for("u07-l02-s03")


# --- the speech API client


def test_the_request_is_the_apis_json_with_text_speaker_and_speed(server: FakeSpeech) -> None:
    audio = client(server).synthesize(Clip("Tere!", "mari", 1.0))
    assert audio[:4] == b"RIFF"
    assert server.requests == [{"text": "Tere!", "speaker": "mari", "speed": 1.0}]


def test_only_estonian_voices_are_listed(server: FakeSpeech) -> None:
    assert client(server).voices() == {"mari", "kalev", "liivika", "indrek", "albert"}


def test_a_busy_service_is_retried_with_a_growing_wait(server: FakeSpeech) -> None:
    server.failures = [503, 429, 502]
    sleeps: list[float] = []
    assert client(server, sleeps).synthesize(Clip("Tere!", "mari"))[:4] == b"RIFF"
    assert len(server.requests) == 4
    assert sleeps == [0.01, 0.02, 0.04]


def test_a_retry_after_longer_than_a_minute_is_capped(server: FakeSpeech) -> None:
    server.retry_after = 86400
    server.failures = [429]
    sleeps: list[float] = []
    client(server, sleeps).synthesize(Clip("Tere!", "mari"))
    assert sleeps == [60.0]


def test_the_client_gives_up_after_its_retries(server: FakeSpeech) -> None:
    server.failures = [503] * 10
    with pytest.raises(SpeechError, match="after 4 tries"):
        client(server).synthesize(Clip("Tere!", "mari"))
    assert len(server.requests) == 4


def test_a_refused_request_is_not_retried(server: FakeSpeech) -> None:
    server.fail_texts = {"Tere!"}
    with pytest.raises(SpeechError, match="400"):
        client(server).synthesize(Clip("Tere!", "mari"))
    assert len(server.requests) == 1


def test_a_service_that_does_not_answer_in_time_is_retried_then_given_up() -> None:
    fake = FakeSpeech()
    fake.delay = 0.5
    slow = Client(url=fake.url, timeout=0.1, retries=1, backoff=0.01, sleep=lambda _: None)
    try:
        with pytest.raises(SpeechError, match="no answer"):
            slow.synthesize(Clip("Tere!", "mari"))
        assert len(fake.requests) == 2
    finally:
        fake.close()


# --- the encoder


def test_speech_is_encoded_as_a_small_mp3() -> None:
    mp3 = wav_to_mp3(wav(seconds=2))
    assert mp3[:3] == b"ID3" or (mp3[0] == 0xFF and mp3[1] & 0xE0 == 0xE0)
    assert 4_000 < len(mp3) < 20_000


def test_a_response_that_is_not_a_wav_is_refused() -> None:
    with pytest.raises(EncodeError, match="not a WAV"):
        wav_to_mp3(b'{"detail":"error"}')


# --- generating and pruning


def test_generate_writes_a_file_per_sentence_and_names_it_in_the_sentence(
    root: Path, server: FakeSpeech
) -> None:
    report = generate(root, client(server), say=lambda _: None)
    items = sentences(root)
    assert len(report.generated) == len(items) and not report.failed
    for sentence in items:
        assert (root / "audio" / sentence["audio"]).is_file()
        assert sentence["audio"] == Clip(sentence["et"], voice_for(sentence["id"])).name
    assert [r["speaker"] for r in server.requests].count("mari") >= 1


def test_a_second_run_asks_the_service_for_nothing(root: Path, server: FakeSpeech) -> None:
    generate(root, client(server), say=lambda _: None)
    asked = len(server.requests)
    again = generate(root, client(server), say=lambda _: None)
    assert len(server.requests) == asked and not again.generated and again.fields_written == 0


def test_only_the_changed_sentence_is_generated_again(root: Path, server: FakeSpeech) -> None:
    generate(root, client(server), say=lambda _: None)
    edit_sentence(root, 2, "Tere õhtust!")
    server.requests.clear()
    report = generate(root, client(server), say=lambda _: None)
    assert [r["text"] for r in server.requests] == ["Tere õhtust!"]
    assert report.fields_written == 1


def test_a_failed_clip_is_reported_and_the_rest_is_kept_for_the_next_run(
    root: Path, server: FakeSpeech
) -> None:
    server.fail_texts = {sentences(root)[2]["et"]}
    report = generate(root, client(server), say=lambda _: None)
    assert len(report.failed) == 1 and len(report.generated) == len(sentences(root)) - 1
    server.fail_texts = set()
    server.requests.clear()
    generate(root, client(server), say=lambda _: None)
    assert len(server.requests) == 1
    assert all("audio" in s for s in sentences(root))


def test_a_half_written_file_is_not_taken_for_audio(root: Path, server: FakeSpeech) -> None:
    (root / "audio").mkdir()
    (root / "audio" / "x.mp3.part").write_bytes(b"half")
    generate(root, client(server), say=lambda _: None)
    assert not list((root / "audio").glob("*.part"))


def test_the_service_never_gets_more_than_two_requests_at_a_time(
    root: Path, server: FakeSpeech
) -> None:
    server.delay = 0.1
    generate(root, client(server), say=lambda _: None)
    assert server.max_active == 2


def test_a_voice_the_service_lacks_stops_the_run_before_any_request(
    root: Path, server: FakeSpeech, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("audio.clips.VOICES", ("mari", "nobody"))
    with pytest.raises(AudioError, match="nobody"):
        generate(root, client(server), say=lambda _: None)
    assert server.requests == []


def test_content_that_fails_the_format_is_not_spoken(root: Path, server: FakeSpeech) -> None:
    (root / LADDER).write_text("{", encoding="utf-8")
    with pytest.raises(AudioError, match="fix it first"):
        generate(root, client(server), say=lambda _: None)


def test_prune_removes_only_files_no_sentence_uses(root: Path, server: FakeSpeech) -> None:
    generate(root, client(server), say=lambda _: None)
    old = sentences(root)[1]["audio"]
    edit_sentence(root, 2, "Tere õhtust!")
    generate(root, client(server), say=lambda _: None)
    (root / "audio" / "notes.txt").write_text("keep", encoding="utf-8")
    assert prune(root) == [old]
    assert not (root / "audio" / old).exists()
    assert (root / "audio" / "notes.txt").exists()
    assert all((root / "audio" / s["audio"]).is_file() for s in sentences(root))


def test_prune_refuses_while_a_sentence_has_no_current_audio(
    root: Path, server: FakeSpeech
) -> None:
    generate(root, client(server), say=lambda _: None)
    edit_sentence(root, 2, "Tere õhtust!")
    with pytest.raises(AudioError, match=r"run \./redel audio first"):
        prune(root)


def test_the_command_line_runs_generate_and_prune(
    root: Path, server: FakeSpeech, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["generate", str(root), "--url", server.url]) == 0
    assert "5 generated" in capsys.readouterr().out
    assert main(["prune", str(root)]) == 0
    assert "removed 0" in capsys.readouterr().out


def test_sounds_words_get_audio_in_their_pairs_voice_and_are_not_pruned(
    server: FakeSpeech, root: Path
) -> None:
    items = [
        {"et": "linna", "en": "town", "base": "linn", "phrase": {"et": "lähen linna", "en": "x"}},
        {"et": "uks", "en": "door", "base": "uks"},
    ]
    pair = {"id": "snd-01", "voice": "indrek", "items": items}
    data = {"groups": [{"id": "u", "title": "ü", "intro": "ü", "pairs": [pair]}]}
    (root / "sounds.json").write_text(json.dumps(data), encoding="utf-8")
    generate(root, client(server), say=lambda _: None)
    saved = json.loads((root / "sounds.json").read_text(encoding="utf-8"))
    names = [i["audio"] for i in saved["groups"][0]["pairs"][0]["items"]]
    assert names == [Clip("lähen linna", "indrek").name, Clip("uks", "indrek").name]
    assert prune(root) == []
    assert all((root / "audio" / name).is_file() for name in names)
