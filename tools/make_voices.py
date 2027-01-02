"""Record the characters' lines into voices.js.

    python3 tools/make_voices.py                  record only new lines (the `eleven` engine below)
    python3 tools/make_voices.py --all            record every line again, for example after changing `cast`
    python3 tools/make_voices.py --engine tartu   TartuNLP neural voices alone, free
    python3 tools/make_voices.py --engine espeak  espeak-ng: offline, robotic
    python3 tools/make_voices.py --all --engine eleven
        TartuNLP gives the Estonian pronunciation, ElevenLabs speech-to-speech the voice (`eleven`).
        Costs credits. The key comes from ELEVENLABS_API_KEY or from a proxy that adds it.
    python3 tools/make_voices.py --list           only print the lines

Needs ffmpeg, and internet access or espeak-ng. Run it after changing what
a character says, then run pack.py. Lines are found in the sources by their
"Name • text" form. A new speaker needs a row in `cast`.
"""
import argparse
import base64
import hashlib
import os
import tempfile
import time
import urllib.error
import json
import re
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

here = Path(__file__).resolve().parents[1] / "src"
# speaker: (espeak variant, pitch 0-99, words per minute, TartuNLP speaker, TartuNLP speed)
cast = {
    "Joonas": ("m3", 58, 165, "tambet", 1.0),
    "Sina": ("m3", 50, 160, "meelis", 1.0),
    "Raivo": ("m2", 44, 150, "luukas", 1.0),
    "Valvur": ("m7", 22, 140, "kalev", 0.95),
    "Mari": ("f2", 62, 150, "mari", 1.0),
    "Sass": ("m7", 38, 160, "kalev", 1.0),
    "Volli": ("m1", 28, 140, "albert", 0.95),
    "Aadu": ("m6", 24, 130, "peeter", 0.9),
    "Majakavaht": ("m4", 20, 128, "indrek", 0.9),
    "Tahkuna": ("m4", 34, 140, "indrek", 1.0),
    "Leida": ("f4", 38, 150, "kylli", 1.0),
    "Rein": ("m2", 36, 150, "kalev", 0.95),
    "Liis": ("f3", 72, 172, "liivika", 1.05),
    "Metsaülem": ("m5", 30, 135, "peeter", 0.95),
    "Vello": ("m4", 14, 112, "albert", 0.8),
    "Kalju": ("m7", 26, 118, "indrek", 0.8),
    "Uudo": ("m6", 40, 116, "peeter", 0.8),
    "Klient": ("f1", 50, 165, "meelis", 1.05),
    "Liida": ("f5", 40, 145, "vesta", 0.95),
    "Taavi": ("m3", 50, 160, "tambet", 1.0),
    "Kärt": ("f3", 66, 165, "liivika", 1.0),
    "Villu": ("m6", 30, 140, "albert", 1.0),
    "Marko": ("m3", 60, 170, "meelis", 1.05),
    "Piret": ("f4", 48, 155, "kylli", 1.05),
    "Karjane": ("f2", 40, 145, "kylli", 0.95),
    "Juht": ("m3", 66, 185, "tambet", 1.1),
    "Rattur": ("m2", 55, 165, "meelis", 1.0),
}
# speaker: ElevenLabs premade voice that reads the TartuNLP recording again.
_F = {"Sarah": "EXAVITQu4vr4xnSDxMaL", "Laura": "FGY2WhTYpPnrIDTdsKH5", "Alice": "Xb7hH8MSUJpSbSDYk0k2",
      "Matilda": "XrExE9yKIg1WjnnlVkGX", "Jessica": "cgSgspJ2msm6clMCkdW9", "Lily": "pFZP5JQG7iQjIQuC4Bku"}
_M = {"George": "JBFqnCBsd6RMkjVDRZzb", "Charlie": "IKne3meq5aSn9XLyUdCD", "Callum": "N2lVS1w4EtoT3dr4eOWO",
      "Liam": "TX3LPaxmHKxFdv7VOQHJ", "Will": "bIHbv24MWmeRgasZH58o", "Eric": "cjVigY5qzO86Huf0OWal",
      "Chris": "iP95p4xoKVk53GoZ742B", "Brian": "nPczCjzI2devNBz1zQrb", "Daniel": "onwK4e9ZLuTAKqWW03F9",
      "Bill": "pqHfZKP75CvOlQylNhV4", "Roger": "CwhRBWXzGAHq8TQ4Fs17"}
eleven = {
    "Joonas": _M["Will"], "Sina": _M["Liam"], "Raivo": _M["Roger"], "Valvur": _M["Brian"], "Mari": _F["Sarah"],
    "Sass": _M["Callum"], "Volli": _M["George"], "Aadu": _M["Bill"], "Majakavaht": _M["Daniel"],
    "Tahkuna": _M["Eric"], "Leida": _F["Matilda"], "Rein": _M["Chris"], "Liis": _F["Jessica"],
    "Metsaülem": _M["George"], "Vello": _M["Bill"], "Kalju": _M["Brian"], "Uudo": _M["Daniel"],
    "Klient": _F["Alice"], "Liida": _F["Lily"], "Taavi": _M["Charlie"], "Kärt": _F["Laura"], "Villu": _M["Roger"],
    "Marko": _M["Eric"], "Rattur": _M["Liam"], "Piret": _F["Alice"], "Karjane": _F["Matilda"], "Juht": _M["Charlie"],
}
# Lines whose speaker is not written in the text.
unnamed = {
    "Kõpu tuli põleb aastast 1531.": "Majakavaht",
    "Siin kasvab kukeseeni.": "Metsaülem",
    "Hei! Vaata, kuhu sõidad!": "Juht",
}


def read(name):
    return (here / name).read_text(encoding="utf-8")


def collect():
    lines = {}
    game, town = read("game.html"), read("town.js")
    places = re.findall(r'(?:\[|townPoint\()\d+, \d+, "([^"]+)", "[^"]+", "[^"]+"[\])]', game)
    sources = "\n".join([game, town, read("missions.js"), read("vehicle.js"), read("saarelood.js"), read("saaremalu.js"), read("saga.js"), read("jobs.js"), read("island.js"), read("liida.js"), read("play.js"), read("action.js"), read("prison.js"), read("traffic.js")])
    for text, speaker in unnamed.items():
        if text in sources:
            lines[text] = speaker
    # Beggars: what they ask in the bubble, their thanks and the reply without money.
    start = town.index("const beggars = [")
    for block in re.split(r"(?=name: \")", town[start : town.index("\n];", start)])[1:]:
        name = re.match(r'name: "([^"]+)"', block)[1]
        for text in re.findall(r'"([^"]+)"', re.search(r"ask: \[(.*?)\]", block, re.S)[1]):
            lines[text] = name
    for text in re.findall(r'"([^"]+)"', re.search(r"const thanks = \[(.*?)\]", town, re.S)[1]):
        lines[text] = "Vello"
    for text in re.findall(r'b\.name \+ " • ([^"]+)"', town):
        lines[text] = "Vello"
    # Later stories: `add` lets whoever made the offer speak the ending too.
    for speaker, ending in re.findall(r'^  add\("[^"]*".*?"(\w+) • .*?^    \], "([^"]+)"\);', read("saarelood.js"), re.M | re.S):
        lines[ending] = speaker
    # "Name • text", also when the text contains the name of a place.
    for speaker, text, rest in re.findall(r'"(\w+) • ([^"]*)"(?: \+ pick\.name \+ "([^"]*)")?', sources):
        if speaker in ("Album", "Takso", "Kuller", "Teeabi"):
            continue  # a menu label, not a person
        if speaker not in cast:
            sys.exit(f"{speaker} has no voice yet. Add a row to `cast`.")
        for full in [text + place + rest for place in places] if rest else [text]:
            if full:
                lines[full] = speaker
    return lines


def espeak(text, speaker):
    variant, pitch, speed = cast[speaker][:3]
    return subprocess.run(
        ["espeak-ng", "-v", "et+" + variant, "-p", str(pitch), "-s", str(speed), "--stdout"],
        input=text.encode(), check=True, capture_output=True,
    ).stdout


def tartu(text, speaker):
    # Public speech service of the University of Tartu. Keep the number of parallel requests low.
    voice, speed = cast[speaker][3:]
    request = urllib.request.Request(
        "https://api.tartunlp.ai/text-to-speech/v2",
        json.dumps({"text": text, "speaker": voice, "speed": speed}).encode(),
        {"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=60) as answer:
        return answer.read()


def elevenlabs(text, speaker):
    # Paid answers are kept outside the repository, so an interrupted run costs nothing twice.
    voice = eleven.get(speaker) or eleven["Sina"]
    cache = Path(tempfile.gettempdir()) / "hiiumaa-eleven"
    cache.mkdir(exist_ok=True)
    kept = cache / (hashlib.sha256(f"{voice} {speaker} {text}".encode()).hexdigest() + ".mp3")
    if kept.exists():
        return kept.read_bytes()
    edge = b"--hiiumaa-voice"
    body = b"".join([
        edge, b'\r\nContent-Disposition: form-data; name="model_id"\r\n\r\neleven_multilingual_sts_v2\r\n',
        edge, b'\r\nContent-Disposition: form-data; name="audio"; filename="a.wav"\r\n\r\n', tartu(text, speaker),
        b"\r\n", edge, b"--\r\n",
    ])
    headers = {"Content-Type": "multipart/form-data; boundary=" + edge[2:].decode()}
    if os.environ.get("ELEVENLABS_API_KEY"):
        headers["xi-api-key"] = os.environ["ELEVENLABS_API_KEY"]
    url = f"https://api.elevenlabs.io/v1/speech-to-speech/{voice}?output_format=mp3_44100_128"
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, body, headers), timeout=90) as answer:
                sound = answer.read()
            kept.write_bytes(sound)
            return sound
        except urllib.error.HTTPError as error:
            if error.code != 429 and error.code < 500 or attempt == 5:
                sys.exit(f"ElevenLabs {error.code}: {error.read()[:300].decode(errors='replace')}")
            time.sleep(2 ** attempt)


engines = {"espeak": (espeak, 8), "tartu": (tartu, 2), "eleven": (elevenlabs, 2)}


def shrink(wav):
    trim = "silenceremove=start_periods=1:start_threshold=-45dB"
    tone = f"{trim},areverse,{trim},areverse,highpass=f=90,lowpass=f=7000,loudnorm=I=-18:TP=-2,apad=pad_dur=0.05"
    return subprocess.run(
        ["ffmpeg", "-v", "error", "-i", "pipe:0", "-af", tone, "-ac", "1", "-ar", "22050",
         "-b:a", "32k", "-map_metadata", "-1", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "pipe:1"],
        input=wav, check=True, capture_output=True,
    ).stdout


def write(clips):
    rows = [
        f"  {json.dumps(text, ensure_ascii=False)}:\n    \"{base64.b64encode(clip).decode()}\",\n"
        for text, clip in sorted(clips.items())
    ]
    output = f"// Generated by make_voices.py. Don't edit by hand.\nconst voiceClips = {{\n{''.join(rows)}}};\n"
    (here / "voices.js").write_text(output, encoding="utf-8")


def main():
    options = argparse.ArgumentParser(description="Record the characters' lines into voices.js")
    options.add_argument("--engine", choices=engines, default="eleven")
    options.add_argument("--all", action="store_true")
    options.add_argument("--list", action="store_true")
    options = options.parse_args()
    lines = collect()
    if options.list:
        for text, speaker in lines.items():
            print(f"{speaker:12}{text}")
        return
    make, workers = engines[options.engine]
    old = {}
    if not options.all and (here / "voices.js").exists():
        found = re.findall(r'^  (".*"):\n    "(.*)",$', read("voices.js"), re.M)
        old = {json.loads(text): base64.b64decode(clip) for text, clip in found}
    clips = {text: old[text] for text in lines if text in old}
    todo = [item for item in lines.items() if item[0] not in clips]
    with ThreadPoolExecutor(workers) as pool:
        # Save after every line, so an interrupted run continues where it stopped.
        for (text, _), clip in zip(todo, pool.map(lambda item: shrink(make(*item)), todo)):
            clips[text] = clip
            write(clips)
    write(clips)
    print(f"{len(todo)} new lines, {len(clips)} in all")


if __name__ == "__main__":
    main()
