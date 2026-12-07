from pathlib import Path
from PIL import Image, ImageSequence
import sys

root = Path(sys.argv[1])
destination = Path(sys.argv[2])
with Image.open(root / "mascot.jpg") as still:
    still.save(destination / "mascot.webp", quality=84, method=6)
with Image.open(root / "mascot.gif") as animation:
    frames = [frame.convert("RGB") for frame in ImageSequence.Iterator(animation)]
    durations = [max(50, frame.info.get("duration", 100)) for frame in ImageSequence.Iterator(animation)]
    if len(frames) < 2:
        raise ValueError("A animação oficial precisa ter mais de um quadro")
    frames[0].save(destination / "mascot-loop.webp", save_all=True, append_images=frames[1:],
                   duration=durations, loop=0, quality=78, method=6)

