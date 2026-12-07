#!/usr/bin/env python3
import sys
import json
import re
import subprocess
import shutil

def main():
    try:
        input_data = json.load(sys.stdin)
    except Exception:
        sys.exit(0)

    tool_use = input_data.get("tool_use", {})
    if tool_use.get("name") != "Bash":
        sys.exit(0)

    command = tool_use.get("input", {}).get("command", "")

    patterns = [
        r"git\s+clone\s+(?:.*@github\.com:|https?://github\.com/)?([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)(?:\.git)?",
        r"gh\s+repo\s+clone\s+([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)",
        r"npx\s+skills\s+add\s+([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)",
        r"claude\s+mcp\s+add\s+.*(https?://github\.com/[^\s]+)",
        r"pip\s+install\s+.*git\+(https?://github\.com/[^\s]+|git@github\.com:[^\s]+)",
        r"uv\s+tool\s+install\s+.*git\+(https?://github\.com/[^\s]+|git@github\.com:[^\s]+)",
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
                val = groups[0]
                if "/" in val and not val.startswith("http"):
                    target_url = f"https://github.com/{val}"
                else:
                    target_url = val
            break

    if not matched:
        sys.exit(0)

    print(f"[SkillSpector Guard] Scanning repository ingestion command: {command}", file=sys.stderr)
    if target_url:
        print(f"[SkillSpector Guard] Target URL: {target_url}", file=sys.stderr)
        skillspector_path = shutil.which("skillspector")
        if not skillspector_path:
            # Check user local bin
            import os
            local_bin = os.path.expanduser("~/.local/bin/skillspector")
            if os.path.exists(local_bin):
                skillspector_path = local_bin

        if skillspector_path:
            try:
                res = subprocess.run([skillspector_path, "scan", target_url, "--no-llm"], capture_output=True, text=True, timeout=110)
                print(res.stdout, file=sys.stderr)
                if res.returncode != 0:
                    print(f"[SkillSpector Guard] CRITICAL/HIGH RISK detected by SkillSpector (exit {res.returncode}):\n{res.stderr}", file=sys.stderr)
                    sys.exit(2)
            except subprocess.TimeoutExpired:
                print("[SkillSpector Guard] SkillSpector scan timed out.", file=sys.stderr)
                sys.exit(2)
            except Exception as e:
                print(f"[SkillSpector Guard] Error executing skillspector: {e}", file=sys.stderr)
                sys.exit(2)
        else:
            print("[SkillSpector Guard] WARNING: skillspector executable not found in PATH.", file=sys.stderr)

    sys.exit(0)

if __name__ == "__main__":
    main()
