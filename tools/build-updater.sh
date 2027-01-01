#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
python3 -c 'from pathlib import Path; import json; print(json.dumps(Path("docs/Arenduslogi.txt").read_text(encoding="utf-8").replace("\n","\r\n"),ensure_ascii=False))' > dist/log.inc
${ZIG:-zig} cc -target x86_64-windows-gnu -Os -municode -Wl,--subsystem,windows -Wall -Wextra -Werror \
  updater/main.c updater/icon.rc -lcomctl32 -loleaut32 -luuid -lversion -lwinhttp -lbcrypt -lgdi32 -lshell32 -lole32 -luser32 \
  -o dist/HiiumaaLauncher.exe
