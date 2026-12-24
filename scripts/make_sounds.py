"""Makes the app's three sounds. Run it again after changing them."""

import math
import struct
import wave
from pathlib import Path

RATE = 44100
OUT = Path(__file__).parent.parent / "modules/locked-phone/android/src/main/res/raw"


def note(frequency, start, seconds, softness=0.012, volume=0.5):
    """A rounded bell-like tone that fades out."""
    def sample(t):
        t -= start
        if not 0 <= t < seconds:
            return 0
        attack = min(1, t / softness)
        fade = (1 - t / seconds) ** 2
        tone = math.sin(2 * math.pi * frequency * t) + 0.25 * math.sin(4 * math.pi * frequency * t)
        return volume * attack * fade * tone
    return sample


def write(name, seconds, *notes):
    samples = (sum(n(i / RATE) for n in notes) for i in range(int(seconds * RATE)))
    data = b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32767)) for s in samples)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(data)


# One short, high blip
write("countdown", 0.18, note(1046.5, 0, 0.18, softness=0.004, volume=0.7))
# Two soft notes, rising
write("exercise_complete", 0.9, note(587.3, 0, 0.45), note(880, 0.2, 0.7))
# A longer four-note flourish
write(
    "workout_complete", 1.9,
    note(523.3, 0, 0.5), note(659.3, 0.18, 0.5), note(784, 0.36, 0.5),
    note(1046.5, 0.54, 1.3), note(784, 0.54, 1.3, volume=0.2),
)
