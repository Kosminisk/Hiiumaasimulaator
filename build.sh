#!/bin/sh
set -eu
python3 pack.py
${ZIG:-zig} build-exe launcher.zig -target x86_64-windows -O ReleaseSmall --subsystem windows -lshell32 -luser32 -femit-bin=Hiiumaa.exe
