"""WAV (what the speech API returns) to mono MP3 with LAME."""

import array
import struct
import sys

import lameenc

BIT_RATE = 40  # kbps: about 5 KB per second of speech
PCM, FLOAT = 1, 3


class EncodeError(Exception):
    pass


def _chunks(wav: bytes):
    if wav[:4] != b"RIFF" or wav[8:12] != b"WAVE":
        raise EncodeError("the response is not a WAV file")
    pos = 12
    while pos + 8 <= len(wav):
        tag, size = struct.unpack("<4sI", wav[pos : pos + 8])
        yield tag, wav[pos + 8 : pos + 8 + size]
        pos += 8 + size + (size & 1)


def read_wav(wav: bytes) -> tuple[int, array.array]:
    """The sample rate and the samples as 16-bit integers; mono, 16-bit or 32-bit float."""
    fmt: tuple[int, int, int, int] | None = None
    data: bytes | None = None
    for tag, body in _chunks(wav):
        if tag == b"fmt ":
            kind, channels, rate, _, _, bits = struct.unpack("<HHIIHH", body[:16])
            fmt = (kind, channels, rate, bits)
        elif tag == b"data":
            data = body
    if fmt is None or data is None:
        raise EncodeError("the WAV file has no format or no data")
    kind, channels, rate, bits = fmt
    if channels != 1:
        raise EncodeError(f"expected mono audio, got {channels} channels")
    if kind == FLOAT and bits == 32:
        floats = array.array("f")
        floats.frombytes(data[: len(data) // 4 * 4])
        if sys.byteorder == "big":
            floats.byteswap()
        samples = array.array("h", (max(-32768, min(32767, round(x * 32767))) for x in floats))
    elif kind == PCM and bits == 16:
        samples = array.array("h")
        samples.frombytes(data[: len(data) // 2 * 2])
        if sys.byteorder == "big":
            samples.byteswap()
    else:
        raise EncodeError(f"unsupported WAV format {kind} with {bits} bits")
    if not samples:
        raise EncodeError("the WAV file holds no audio")
    return rate, samples


def wav_to_mp3(wav: bytes) -> bytes:
    rate, samples = read_wav(wav)
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(BIT_RATE)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    if sys.byteorder == "big":
        samples.byteswap()  # LAME reads little-endian
    return bytes(encoder.encode(samples.tobytes()) + encoder.flush())
