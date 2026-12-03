"""
Reads the QR codes off the printed card PDFs and writes data/videos.csv.

The printed cards carry a QR that points straight at a YouTube video, so the
videos the team already chose live nowhere but on the paper. This script is the
only way back: it renders every page, decodes every QR, and pairs each one with
the word printed above it ("Letra: K", "Palabra: Cerdo", "Accion: Jugar").

    pip install pymupdf opencv-python-headless
    python scripts/extract-qr.py <n1.pdf> <n2.pdf> <n3.pdf> > data/videos.csv

A QR that will not decode, or one that decodes to something that is not a
YouTube link, is reported on stderr and written with an empty video id: those
cards need a new video and a reprint, and silence would hide them.
"""
import re
import sys

import cv2
import numpy as np
import pymupdf

DPI = 220
LABELS = {"Letra:": 1, "Palabra:": 2, "Acción:": 3, "Accion:": 3}
YOUTUBE = re.compile(r"(?:youtu\.be/|[?&]v=|/shorts/|/embed/)([A-Za-z0-9_-]{11})")


def card_word(page, cx, cy):
    """The word printed on the card whose QR sits at (cx, cy), in PDF points."""
    box = pymupdf.Rect(cx - 110, cy - 100, cx + 110, cy - 42)
    words = [w for w in page.get_text("words") if pymupdf.Rect(w[:4]).intersects(box)]
    words.sort(key=lambda w: (round(w[1] / 6), w[0]))
    tokens = [w[4] for w in words]
    for i, token in enumerate(tokens):
        if token in LABELS:
            rest = [t for t in tokens[i + 1:] if t not in LABELS]
            if rest:
                return LABELS[token], " ".join(rest)
            before = [t for t in tokens[:i] if t not in LABELS]
            if before:
                return LABELS[token], " ".join(before)
    return None, " ".join(tokens)


def main(paths):
    # Windows still defaults stdout to cp1252, which cannot write "Ñ" or "León".
    sys.stdout.reconfigure(encoding="utf-8", newline="")
    sys.stderr.reconfigure(encoding="utf-8")
    detector = cv2.QRCodeDetector()
    print("level,word,video_id,url")
    broken = 0

    for path in paths:
        doc = pymupdf.open(path)
        for page in doc:
            pixmap = page.get_pixmap(dpi=DPI, colorspace=pymupdf.csGRAY)
            image = np.frombuffer(pixmap.samples, np.uint8).reshape(pixmap.height, pixmap.width)
            found, texts, quads, _ = detector.detectAndDecodeMulti(image)
            if not found:
                continue

            rows = []
            for text, quad in zip(texts, quads):
                cx = float(np.mean(quad[:, 0])) * 72.0 / DPI
                cy = float(np.mean(quad[:, 1])) * 72.0 / DPI
                level, word = card_word(page, cx, cy)
                match = YOUTUBE.search(text or "")
                rows.append((cy, cx, level, word, match.group(1) if match else "", text or ""))

            rows.sort(key=lambda r: (r[0] // 50, r[1]))
            for _, _, level, word, video_id, text in rows:
                if not video_id:
                    broken += 1
                    print(
                        f"  sin video: nivel {level} · {word!r} · QR dice {text[:60]!r}",
                        file=sys.stderr,
                    )
                print(f'{level or ""},"{word}",{video_id},{text}')
        doc.close()

    if broken:
        print(f"\n{broken} carta(s) con el QR roto o sin enlace de YouTube.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__, file=sys.stderr)
        raise SystemExit(2)
    raise SystemExit(main(sys.argv[1:]))
