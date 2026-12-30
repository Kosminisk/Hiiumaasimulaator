"""Offline release workflow regression test (requires bash, jq and sha256sum)."""

import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import unittest

TAG = "v1.1.0"
REPO = "maidla63/Hiiumaasimulaator"
FILES = ["Hiiumaa.exe", "Hiiumaa.html", "SHA256SUMS.txt"]
OPTIONAL_ZIP = f"Hiiumaa-{TAG}.zip"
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


def release_command(workflow):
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
            if "gh release create" in code and "--notes-file" in code:
                command.append(code)
    if len(command) != 1:
        raise ValueError(f"Expected exactly one publishing block in {workflow}")
    return command[0]


def lookup(release):
    return json.dumps({"data": {"repository": {"release": release}}})


class ReleaseWorkflowTest(unittest.TestCase):
    def run_publish(self, *, event="push", response=lookup(None), lookup_status=0,
                    existing=(), draft=False, release_status=0):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            bin_path = root / "bin"
            bin_path.mkdir()
            # Use only the workflow's local commands and a fake gh; never call installed gh.
            for command in ("bash", "grep", "jq", "python3", "sha256sum"):
                path = shutil.which(command)
                self.assertIsNotNone(path, f"Required command not found: {command}")
                (bin_path / command).symlink_to(path)
            gh = bin_path / "gh"
            gh.write_text(f"#!{sys.executable}\n" + MOCK_GH, encoding="utf-8")
            gh.chmod(0o755)
            notes = root / "docs" / "releases" / f"{TAG}.md"
            notes.parent.mkdir(parents=True)
            notes.write_text("Test release notes\n", encoding="utf-8")
            html = b"<!doctype html><title>Test game</title>\n"
            (root / "Hiiumaa.html").write_bytes(html)
            (root / "Hiiumaa.exe").write_bytes(b"MZ" + html)
            env = {
                "PATH": str(bin_path),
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
                ["bash", "-c", release_command(WORKFLOW)], cwd=root, env=env,
                capture_output=True, text=True, timeout=15, check=False,
            )
            log = root / "gh.jsonl"
            calls = [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []
            return result, calls, (root / OPTIONAL_ZIP).is_file()

    def test_missing_release_is_created_only_by_tag_push(self):
        result, calls, includes_zip = self.run_publish()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0][:2], ["api", "graphql"])
        self.assertEqual(calls[1][:4], ["release", "create", TAG, "--verify-tag"])
        notes_index = calls[1].index("--notes-file")
        self.assertEqual(calls[1][notes_index + 2:], FILES + ([OPTIONAL_ZIP] if includes_zip else []))

        result, calls, _ = self.run_publish(event="workflow_dispatch")
        self.assertNotEqual(result.returncode, 0, result.stderr)
        self.assertEqual([call[:2] for call in calls], [["api", "graphql"]])

    def test_draft_and_published_release_only_get_missing_files(self):
        response = lookup({"databaseId": RELEASE_NUMBER})
        for draft in (False, True):
            for event in ("push", "workflow_dispatch"):
                with self.subTest(draft=draft, event=event):
                    result, calls, _ = self.run_publish(
                        event=event, response=response, draft=draft,
                        existing=[FILES[0], FILES[2], OPTIONAL_ZIP],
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

    def test_complete_release_does_not_upload(self):
        result, calls, _ = self.run_publish(
            response=lookup({"databaseId": RELEASE_NUMBER}), existing=FILES + [OPTIONAL_ZIP],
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
                result, calls, _ = self.run_publish(response=response, lookup_status=status)
                self.assertNotEqual(result.returncode, 0, result.stderr)
                self.assertEqual([call[:2] for call in calls], [["api", "graphql"]])

        result, calls, _ = self.run_publish(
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
