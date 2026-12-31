"""Offline release workflow regression test (requires bash, jq and sha256sum)."""

import hashlib
import json
import os
from pathlib import Path
import re
import zipfile
import subprocess
import sys
import tempfile
import textwrap
import unittest

TAG = "v1.1.0"
REPO = "maidla63/Hiiumaasimulaator"
FILES = ["Hiiumaa.exe", "Hiiumaa.html", "WEBVIEW2-LICENSE.txt", "SHA256SUMS.txt"]
ARCHIVE = f"Hiiumaa-{TAG}.zip"
RELEASE_NUMBER = 123
MOCK_GH = r"""
import json
import os
from pathlib import Path
import sys

args = sys.argv[1:]
with Path("gh.jsonl").open("a") as log:
    print(json.dumps(args), file=log)
if args[:2] == ["api", "graphql"]:
    print(os.environ["MOCK_LOOKUP"])
    sys.exit(int(os.environ["MOCK_LOOKUP_STATUS"]))
if len(args) == 2 and args[0] == "api" and args[1].endswith("/releases/123"):
    print(os.environ["MOCK_RELEASE"])
    sys.exit(int(os.environ["MOCK_RELEASE_STATUS"]))
if args[:2] in (["release", "create"], ["api", "--method"]):
    sys.exit(0)
sys.exit("Unexpected gh command")
"""


def release_command(workflow, *markers):
    command = []
    lines = workflow.read_text(encoding="utf-8").splitlines()
    for i, line in enumerate(lines):
        if re.fullmatch(r" *run: \|[-+]?", line):
            indent = len(line) - len(line.lstrip())
            block = []
            for part in lines[i + 1:]:
                if part.strip() and len(part) - len(part.lstrip()) <= indent:
                    break
                block.append(part)
            code = textwrap.dedent("\n".join(block))
            if all(marker in code for marker in markers):
                command.append(code)
    if len(command) != 1:
        raise ValueError(f"Expected exactly one publishing block in {workflow}")
    return command[0]


def lookup(release):
    return json.dumps({"data": {"repository": {"release": release}}})


class GamePublishTest(unittest.TestCase):
    def run_game_publish(self, *, exe_before_merge=False, exe_after_merge=False, wrong_head=False):
        # Exercise the actual publish script against a disposable, local-only origin.
        workflow = Path(__file__).resolve().parents[1] / ".github/workflows/check.yml"
        command = release_command(workflow, "git push origin")
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            env = {
                "PATH": os.environ["PATH"], "SystemRoot": os.environ.get("SystemRoot", ""),
                "PYTHON": Path(sys.executable).as_posix(), "RUNNER_TEMP": root.as_posix(),
                "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull,
                "GIT_ALLOW_PROTOCOL": "file", "PR": "89",
            }

            def git(*args):
                return subprocess.check_output(["git", *args], cwd=root, env=env, text=True).strip()

            git("init", "-q", "-b", "main")
            git("init", "-q", "--bare", "origin.git")
            git("remote", "add", "origin", "./origin.git")
            git("config", "user.name", "Test")
            git("config", "user.email", "test@example.org")
            git("config", "core.autocrlf", "false")
            (root / "Hiiumaa.html").write_bytes(b"old")
            (root / "Hiiumaa.exe").write_bytes(b"MZold")
            git("add", "Hiiumaa.html", "Hiiumaa.exe")
            git("commit", "-qm", "base")
            base = git("rev-parse", "HEAD")
            git("checkout", "-qb", "feature")
            (root / "Hiiumaa.html").write_bytes(b"new")
            git("commit", "-qam", "game")
            head = git("rev-parse", "HEAD")
            git("checkout", "-q", "main")
            if exe_before_merge or exe_after_merge:
                (root / "Hiiumaa.exe").write_bytes(b"MZrebuilt-old")
                git("commit", "-qam", "EXE only")
            main = git("rev-parse", "HEAD")
            git("push", "-q", "origin", "main")
            git("checkout", "-q", "--detach", main if exe_before_merge else base)
            git("merge", "-q", "--no-ff", "-m", "tested merge", head)
            env.update(BASE_SHA=base, HEAD_SHA=base if wrong_head else head,
                       GITHUB_SHA=git("rev-parse", "HEAD"))
            (root / "release").mkdir()
            (root / "release/Hiiumaa.exe").write_bytes(b"MZnew")
            setup = """
            python3() { "$PYTHON" "$@"; }
            gh() { [[ "$1 $2" == "pr view" ]] || return 1; echo "$HEAD_SHA"; }
            """
            result = subprocess.run(["bash", "-c", setup + command], cwd=root, env=env,
                                    capture_output=True, text=True, timeout=30)
            published = git("--git-dir=origin.git", "rev-parse", "main")
            if exe_before_merge or exe_after_merge or wrong_head:
                self.assertEqual(published, main)
            else:
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(git("show", "-s", "--format=%P", published + "^"), f"{base} {head}")
                self.assertEqual(git("show", published + ":Hiiumaa.html"), "new")
                self.assertEqual(git("show", published + ":Hiiumaa.exe"), "MZnew")
            return result

    def test_exact_base_publishes_tested_game(self):
        self.run_game_publish()

    def test_exe_update_skips_publish(self):
        for before in (True, False):
            with self.subTest(before_merge=before):
                result = self.run_game_publish(exe_before_merge=before, exe_after_merge=not before)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn("Skipping publish", result.stdout)

    def test_unexpected_pr_head_fails_closed(self):
        self.assertNotEqual(self.run_game_publish(wrong_head=True).returncode, 0)


class ReleaseWorkflowTest(unittest.TestCase):
    def run_publish(self, *, event="push", response=lookup(None), lookup_status=0,
                    existing=(), draft=False, release_status=0, legacy=False, missing_license=False):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            (root / "mock_gh.py").write_text(MOCK_GH, encoding="utf-8")
            # Shadow gh even if the developer has authenticated locally.
            setup = """
            python3() { "$PYTHON" "$@"; }
            gh() { python3 -I mock_gh.py "$@"; }
            """
            if os.name == "nt":
                setup += "jq() { command jq -b \"$@\"; }\n"
            vendor = root / "vendor"
            vendor.mkdir()
            if not legacy:
                (vendor / "WebView2Loader.dll").write_bytes(b"loader")
                if not missing_license:
                    (vendor / "WEBVIEW2-LICENSE").write_bytes(b"licence")
            notes = root / "docs" / "releases" / f"{TAG}.md"
            notes.parent.mkdir(parents=True)
            notes.write_text("Test release notes\n", encoding="utf-8")
            html = b"<!doctype html><title>Test game</title>\n"
            (root / "Hiiumaa.html").write_bytes(html)
            (root / "Hiiumaa.exe").write_bytes(b"MZ" + html)
            env = {
                "PATH": os.environ["PATH"],
                "PYTHON": Path(sys.executable).as_posix(),
                "SystemRoot": os.environ.get("SystemRoot", ""),
                "GITHUB_EVENT_NAME": event,
                "GITHUB_REPOSITORY": REPO,
                "GITHUB_REPOSITORY_OWNER": REPO.split("/")[0],
                "GH_TOKEN": "fixture",
                "RELEASE_TAG": TAG,
                "MOCK_LOOKUP": response,
                "MOCK_LOOKUP_STATUS": str(lookup_status),
                "MOCK_RELEASE": json.dumps({
                    "id": RELEASE_NUMBER,
                    "draft": draft,
                    "assets": [{"name": name} for name in existing],
                }),
                "MOCK_RELEASE_STATUS": str(release_status),
            }
            result = subprocess.run(
                ["bash", "-c", setup + release_command(WORKFLOW, "gh release create", "--notes-file")], cwd=root, env=env,
                capture_output=True, text=True, timeout=15, check=False,
            )
            log = root / "gh.jsonl"
            calls = [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []
            if result.returncode == 0:
                files = [f for f in FILES if not legacy or f != "WEBVIEW2-LICENSE.txt"]
                if not legacy:
                    self.assertEqual((root / "WEBVIEW2-LICENSE.txt").read_bytes(), b"licence")
                def checksum(name):
                    return hashlib.sha256((root / name).read_bytes()).hexdigest() + (" *" if os.name == "nt" else "  ") + name
                sums = [checksum(f) for f in files[:-1]]
                with zipfile.ZipFile(root / ARCHIVE) as archive:
                    self.assertEqual(archive.namelist(), files)
                    for name in files[:-1]:
                        self.assertEqual(archive.read(name), (root / name).read_bytes())
                    self.assertEqual(archive.read(files[-1]).decode().splitlines(), sums)
                self.assertEqual((root / files[-1]).read_text().splitlines(), sums + [checksum(ARCHIVE)])
            return result, calls

    def test_missing_release_is_created_only_by_tag_push(self):
        result, calls = self.run_publish()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0][:2], ["api", "graphql"])
        self.assertEqual(calls[1][:4], ["release", "create", TAG, "--verify-tag"])
        notes_index = calls[1].index("--notes-file")
        self.assertEqual(calls[1][notes_index + 2:], FILES + [ARCHIVE])

        result, calls = self.run_publish(event="workflow_dispatch")
        self.assertNotEqual(result.returncode, 0, result.stderr)
        self.assertEqual([call[:2] for call in calls], [["api", "graphql"]])

    def test_draft_and_published_release_only_get_missing_files(self):
        response = lookup({"databaseId": RELEASE_NUMBER})
        for draft in (False, True):
            for event in ("push", "workflow_dispatch"):
                with self.subTest(draft=draft, event=event):
                    result, calls = self.run_publish(
                        event=event, response=response, draft=draft,
                        existing=FILES[:1] + FILES[2:] + [ARCHIVE],
                    )
                    self.assertEqual(result.returncode, 0, result.stderr)
                    self.assertEqual(len(calls), 3)
                    self.assertEqual(calls[0][:2], ["api", "graphql"])
                    self.assertEqual(calls[1], ["api", f"repos/{REPO}/releases/{RELEASE_NUMBER}"])
                    self.assertEqual(calls[2], [
                        "api", "--method", "POST", "-H", "Content-Type: application/octet-stream",
                        "--input", "Hiiumaa.html",
                        f"https://uploads.github.com/repos/{REPO}/releases/{RELEASE_NUMBER}/assets?name=Hiiumaa.html",
                    ])

    def test_license_and_archive_backfill(self):
        result, calls = self.run_publish(
            response=lookup({"databaseId": RELEASE_NUMBER}), existing=FILES[:2] + [FILES[-1]],
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual([call[-2] for call in calls[2:]], ["WEBVIEW2-LICENSE.txt", ARCHIVE])

    def test_license_required_for_bundled_loader(self):
        result, calls = self.run_publish(missing_license=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(calls, [])
        result, calls = self.run_publish(legacy=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn("WEBVIEW2-LICENSE.txt", calls[-1])

    def test_complete_release_does_not_upload(self):
        result, calls = self.run_publish(
            response=lookup({"databaseId": RELEASE_NUMBER}), existing=FILES + [ARCHIVE],
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual([call[:2] for call in calls], [
            ["api", "graphql"], ["api", f"repos/{REPO}/releases/{RELEASE_NUMBER}"],
        ])

    def test_lookup_failures_do_not_write(self):
        for response, status in (
            (lookup(None), 1),  # HTTP or transport failure; even if stdout says null.
            ("", 0),
            ("not json", 0),
            (json.dumps({"errors": [{"message": "blocked"}], "data": {"repository": {"release": None}}}), 0),
            ('{"data":{"repository":null}}', 0),
            ('{"data":{"repository":{}}}', 0),
        ):
            with self.subTest(response=response, status=status):
                result, calls = self.run_publish(response=response, lookup_status=status)
                self.assertNotEqual(result.returncode, 0, result.stderr)
                self.assertEqual([call[:2] for call in calls], [["api", "graphql"]])

        result, calls = self.run_publish(
            response=lookup({"databaseId": RELEASE_NUMBER}), release_status=1,
        )
        self.assertNotEqual(result.returncode, 0, result.stderr)
        self.assertEqual([call[:2] for call in calls], [
            ["api", "graphql"], ["api", f"repos/{REPO}/releases/{RELEASE_NUMBER}"],
        ])


WORKFLOW = Path(__file__).resolve().parents[1] / ".github" / "workflows" / "release.yml"
if __name__ == "__main__":
    if len(sys.argv) > 1 and not sys.argv[1].startswith("-"):
        WORKFLOW = Path(sys.argv.pop(1)).resolve()
    unittest.main()
