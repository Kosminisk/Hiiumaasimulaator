#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
# Write UTF-8 bytes directly, independent of the Windows console code page.
python - <<'PY'
import json
from pathlib import Path
text = Path("docs/Arenduslogi.txt").read_text(encoding="utf-8")
Path("dist/log.inc").write_bytes(json.dumps(text.replace("\n", "\r\n"), ensure_ascii=False).encode("utf-8"))
PY
${ZIG:-zig} cc -target x86_64-windows-gnu -Os -municode -Wl,--subsystem,windows -Wall -Wextra -Werror \
  updater/main.c updater/icon.rc -lcomctl32 -loleaut32 -luuid -lversion -lwinhttp -lbcrypt -lgdi32 -lshell32 -lole32 -luser32 \
  -o dist/HiiumaaLauncher.exe
