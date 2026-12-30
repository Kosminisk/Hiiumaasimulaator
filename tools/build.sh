#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 tools/pack.py
${ZIG:-zig} build-exe launcher.zig launcher.rc -target x86_64-windows -O ReleaseSmall --subsystem windows -lshell32 -luser32 -lgdi32 -lole32 -femit-bin=Hiiumaa.exe
