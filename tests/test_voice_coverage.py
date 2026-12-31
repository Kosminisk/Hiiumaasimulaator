"""Audit shipped dialogue clips without recording or playing any audio.

Run python3 tests/test_voice_coverage.py for the audit, or pass --self-test
to exercise the lookup with a tiny synthetic clip dictionary.
"""
import json
import re
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools import make_voices

PREFIX = re.compile(r"^[^•]* • ")
KEY = re.compile(r'^  ("(?:[^"\\]|\\.)*"):\s*$')
# This is a real say() call, not just a label with a bullet. Keep the
# exception separate so the generator's missing cast entry stays visible.
ISLAND_SPEECH = re.compile(r'\bsay\(\s*("(?:Rattur|Karjane) • (?:[^"\\]|\\.)*")\s*\)')


def clip_keys(lines):
    return {json.loads(match[1]) for line in lines if (match := KEY.match(line))}


def missing_clips(lines, keys):
    return sorted(text for text in lines if text not in keys and PREFIX.sub("", text) not in keys)


def candidates():
    source = make_voices.read("island.js")
    island = {
        json.loads(match[1]): f"src/island.js:{source.count(chr(10), 0, match.start()) + 1}"
        for match in ISLAND_SPEECH.finditer(source)
    }
    # collect() would exit before the audit could check any lines. Permit only
    # the confirmed roadside speaker in this in-memory audit, never in the recorder.
    extra_cast = {} if "Rattur" in make_voices.cast else {"Rattur": None}
    with patch.dict(make_voices.cast, extra_cast):
        lines = {f"{speaker} • {body}": "tools/make_voices.py collect()"
                 for body, speaker in make_voices.collect().items()}
    lines.update(island)
    return lines


class LookupTests(unittest.TestCase):
    def test_exact_prefixed_and_plain_keys(self):
        keys = clip_keys(['  "Mari • Tere!":\n', '    "not-a-key",\n', '  "Head aega!":\n'])
        self.assertEqual(keys, {"Mari • Tere!", "Head aega!"})
        self.assertEqual(missing_clips(["Mari • Tere!", "Mari • Head aega!"], keys), [])

    def test_missing_clip_is_reported_with_its_speaker(self):
        self.assertEqual(missing_clips(["Rattur • Tere!"], {"Mari • Tere!"}), ["Rattur • Tere!"])


def main():
    lines = candidates()
    with (ROOT / "src" / "voices.js").open(encoding="utf-8") as clips:
        keys = clip_keys(clips)
    if not lines or not keys:
        raise SystemExit("Voice audit could not read dialogue or clip keys.")
    missing = missing_clips(lines, keys)
    unconfigured = sorted({text.split(" • ", 1)[0] for text in lines
                           if " • " in text and text.split(" • ", 1)[0] not in make_voices.cast})
    for speaker in unconfigured:
        print(f"tools/make_voices.py: no cast entry for {speaker}")
    for text in missing:
        print(f"{lines[text]}: {text}")
    print(f"{len(lines) - len(missing)}/{len(lines)} dialogue candidates have a key "
          f"({len(keys)} shipped keys). Dynamic speech outside the collector was not audited.")
    return int(bool(missing or unconfigured))


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        unittest.main(argv=[sys.argv[0]])
    else:
        sys.exit(main())
