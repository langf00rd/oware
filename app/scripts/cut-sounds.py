"""Cuts the game's sound effects out of real mancala recordings.

Source: "Mancala sounds" by jaybatzner on Freesound (CC BY 4.0), glass pieces
dropped into a wooden board: https://freesound.org/people/jaybatzner/packs/3054/
The original previews live in assets/sounds/source/.

Run: python3 scripts/cut-sounds.py   (needs ffmpeg)
Writes assets/sounds/drop1..N.wav, pickup.wav and capture.wav.
"""

import array
import math
import subprocess
import wave
from pathlib import Path

RATE = 44100
SOUNDS = Path(__file__).resolve().parent.parent / "assets" / "sounds"
SOURCE = SOUNDS / "source"

# (file, start ms): each is one piece landing plus its little settle, found by onset detection.
DROPS = [
    ("drops1", 5), ("drops1", 690), ("drops1", 1270), ("drops1", 1930), ("drops1", 2560),
    ("drops1", 3535), ("drops2", 15), ("drops2", 1975),
]
DROP_MS = 320
PICKUP = ("droppickup1", 2280, 520)  # pieces being scooped back up
CAPTURE = ("clatter1", 4640, 920)  # a handful clattering in: used when a 4 is taken


def load(name):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(SOURCE / f"{name}.mp3"), "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    return samples


def cut(samples, start_ms, length_ms, fade_in_ms=4, fade_out_ms=70):
    start = max(0, int((start_ms - 8) * RATE / 1000))  # keep the very front of the attack
    clip = [float(x) for x in samples[start:start + int(length_ms * RATE / 1000)]]
    fi, fo = int(fade_in_ms * RATE / 1000), int(fade_out_ms * RATE / 1000)
    for i in range(min(fi, len(clip))):
        clip[i] *= i / fi
    for i in range(min(fo, len(clip))):
        clip[-1 - i] *= i / fo
    return clip


def level(clip, peak_db):
    """Scale so the loudest sample sits at `peak_db`, so every drop is about as loud as the next."""
    peak = max(1.0, max(abs(x) for x in clip))
    gain = (32767 * 10 ** (peak_db / 20)) / peak
    return [max(-32768, min(32767, round(x * gain))) for x in clip]


def write(name, clip):
    with wave.open(str(SOUNDS / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(array.array("h", clip).tobytes())
    print(f"wrote {name} ({len(clip) / RATE:.2f}s)")


if __name__ == "__main__":
    cache = {}
    get = lambda name: cache.setdefault(name, load(name))

    for old in SOUNDS.glob("drop*.wav"):
        old.unlink()
    for i, (name, ms) in enumerate(DROPS, 1):
        write(f"drop{i}.wav", level(cut(get(name), ms, DROP_MS), -4))

    name, ms, length = PICKUP
    write("pickup.wav", level(cut(get(name), ms, length, fade_in_ms=30, fade_out_ms=120), -9))

    name, ms, length = CAPTURE
    write("capture.wav", level(cut(get(name), ms, length, fade_out_ms=180), -3))
