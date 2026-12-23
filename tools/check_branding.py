"""Pre-build validation of the checked-in PyChess launcher and web icons."""
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
ICONS = {
    "icon.png": 1024,
    "favicon.png": 64,
    "icons/icon-192.png": 192,
    "icons/icon-512.png": 512,
    "icons/icon-maskable-192.png": 192,
    "icons/icon-maskable-512.png": 512,
    "icons/apple-touch-icon-192.png": 192,
    "icons/loading-animation.png": 192,
}


def validate_branding():
    for relative, expected in ICONS.items():
        path = ASSETS / relative
        with path.open("rb") as stream:
            header = stream.read(29)
        if len(header) != 29 or header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
            raise ValueError(f"Invalid PNG: {path}")
        width, height, depth, color = struct.unpack(">IIBB", header[16:26])
        if (width, height, depth) != (expected, expected, 8):
            raise ValueError(f"{relative}: expected {expected}x{expected}, 8-bit PNG; got {width}x{height}, {depth}-bit")
        # Maskable icons must be opaque RGB; transparent corners may become black.
        if ("maskable" in relative or "apple-touch" in relative) and color != 2:
            raise ValueError(f"{relative}: expected opaque RGB")
    # The pinned Flet CLI falls back to assets/icon.png for Windows and Android.
    # An unreviewed platform-specific override could bring back an old icon.
    for prefix in ("icon_windows", "icon_android", "icon_web"):
        matches = list(ASSETS.glob(prefix + ".*"))
        if matches:
            raise ValueError(f"Unexpected platform icon override: {matches}")
    print("PyChess Studio branding: all 8 PNG files verified")


if __name__ == "__main__":
    validate_branding()
