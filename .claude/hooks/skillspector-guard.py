#!/usr/bin/env python3
import sys
import os
import json
import re
import subprocess
import shutil


def find_skillspector():
    exe = shutil.which("skillspector")
    if exe:
        return exe

    candidates = [
        os.path.expanduser("~/.local/bin/skillspector.exe"),
        os.path.expanduser("~/.local/bin/skillspector"),
    ]
    for path in candidates:
        if os.path.isfile(path):
            return path
    return None


def normalize_github_url(raw: str) -> str:
    val = raw.strip().rstrip("/")
    if val.startswith("git@github.com:"):
        val = "https://github.com/" + val[len("git@github.com:"):]
    elif val.startswith("github.com/"):
        val = "https://" + val
    elif "/" in val and not val.startswith("http"):
        val = f"https://github.com/{val}"
    if val.endswith(".git"):
        val = val[:-4]
    return val


def main():
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    try:
        input_data = json.load(sys.stdin)
    except Exception:
        sys.exit(0)

    if input_data.get("tool_name") != "Bash":
        sys.exit(0)

    tool_input = input_data.get("tool_input") or {}
    command = tool_input.get("command", "") if isinstance(tool_input, dict) else ""
    if not command:
        sys.exit(0)

    patterns = [
        r"git\s+clone\s+.*?(?:[^\s]*@github\.com:|(?:https?://)?github\.com/)([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)",
        r"git\s+clone\s+(?:-\S+\s+)*([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)",
        r"gh\s+repo\s+clone\s+.*?(?:[^\s]*@github\.com:|(?:https?://)?github\.com/)?([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)",
        r"npx\s+skills\s+add\s+(?:(?:https?://)?github\.com/)?([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)",
        r"claude\s+mcp\s+add\s+.*((?:https?://)?github\.com/[^\s]+)",
        r"pip\s+install\s+.*git\+((?:https?://)?github\.com/[^\s]+|git@github\.com:[^\s]+)",
        r"uv\s+tool\s+install\s+.*git\+((?:https?://)?github\.com/[^\s]+|git@github\.com:[^\s]+)",
        r"(?:curl|wget)\s+.*\|\s*(?:sh|bash)"
    ]

    matched = False
    target_url = None

    for pat in patterns:
        m = re.search(pat, command, re.IGNORECASE)
        if m:
            matched = True
            groups = m.groups()
            if groups and groups[0]:
                target_url = normalize_github_url(groups[0])
            break

    if not matched:
        sys.exit(0)

    print(f"[SkillSpector Guard] Scanning repository ingestion command: {command}", file=sys.stderr)
    if target_url:
        print(f"[SkillSpector Guard] Target URL: {target_url}", file=sys.stderr)
        skillspector_path = find_skillspector()

        if skillspector_path:
            try:
                res = subprocess.run(
                    [skillspector_path, "scan", target_url, "--no-llm"],
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    timeout=110,
                )
                if res.stdout:
                    print(res.stdout, file=sys.stderr)
                if res.returncode != 0:
                    print(
                        f"[SkillSpector Guard] CRITICAL/HIGH RISK detected by SkillSpector (exit {res.returncode}):\n{res.stderr}",
                        file=sys.stderr,
                    )
                    sys.exit(2)
            except subprocess.TimeoutExpired:
                print("[SkillSpector Guard] SkillSpector scan timed out.", file=sys.stderr)
                sys.exit(2)
            except Exception as e:
                print(f"[SkillSpector Guard] Error executing skillspector: {e}", file=sys.stderr)
                sys.exit(2)
        else:
            print("[SkillSpector Guard] WARNING: skillspector executable not found in PATH or ~/.local/bin.", file=sys.stderr)

    sys.exit(0)


if __name__ == "__main__":
    main()
