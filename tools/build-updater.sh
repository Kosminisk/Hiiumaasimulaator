#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
${ZIG:-zig} cc -target x86_64-windows-gnu -Os -municode -Wl,--subsystem,windows -Wall -Wextra -Werror \
  updater/main.c updater/icon.rc -lversion -lwinhttp -lbcrypt -lgdi32 -lshell32 -lole32 -luser32 \
  -o dist/HiiumaaLauncher.exe
