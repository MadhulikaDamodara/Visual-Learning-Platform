#!/usr/bin/env python3
"""Compile and run every lesson code listing (C++, Java, Python).

Usage:  npm run verify:listings   (or: python scripts/verify_listings.py)
Needs:  Node.js with node_modules installed (to export listings), g++, javac/java.
        Python listings run with the same Python that runs this script.
Works on Windows, macOS and Linux; a missing toolchain is reported as SKIPPED.
Exit code 0 only if every listing compiles and runs with exit status 0.
"""
import os
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / ".listings"


def run(cmd, cwd, timeout=60):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout + p.stderr).strip()


def main():
    node = shutil.which("node")
    vitest = ROOT / "node_modules" / "vitest" / "vitest.mjs"
    if not node or not vitest.exists():
        print("Node.js and node_modules are required (run `npm ci` first).")
        return 1
    code, log = run([node, str(vitest), "run", "--config", "scripts/listings.config.js"], ROOT, timeout=300)
    if code != 0:
        print(log)
        return 1
    tools = {"cpp": shutil.which("g++"), "java": shutil.which("javac"), "python": sys.executable}
    results, failures = [], 0
    for lesson in sorted(OUT.iterdir()):
        for lang_dir in sorted(lesson.iterdir()):
            lang = lang_dir.name
            if not tools.get(lang):
                results.append((lesson.name, lang, "SKIPPED", f"{lang} toolchain not installed"))
                continue
            try:
                if lang == "python":
                    rc, out = run([sys.executable, "-I", "main.py"], lang_dir)
                elif lang == "cpp":
                    exe = lang_dir / ("main.exe" if os.name == "nt" else "main")
                    rc, out = run(["g++", "-std=c++17", "-Wall", "-o", exe.name, "main.cpp"], lang_dir)
                    if rc == 0:
                        rc, out = run([str(exe)], lang_dir)
                else:
                    src = next(lang_dir.glob("*.java"))
                    rc, out = run(["javac", src.name], lang_dir)
                    if rc == 0:
                        rc, out = run(["java", "-cp", ".", src.stem], lang_dir)
            except subprocess.TimeoutExpired:
                rc, out = 1, "timed out"
            status = "PASS" if rc == 0 else "FAIL"
            failures += status == "FAIL"
            lines = [l for l in out.splitlines() if not l.startswith("Picked up ")]
            results.append((lesson.name, lang, status, lines[-1][:90] if lines else ""))
    width = max(len(r[0]) for r in results)
    for name, lang, status, out in results:
        print(f"{status:7} {name:<{width}} {lang:<7} {out}")
    passed = sum(r[2] == "PASS" for r in results)
    print(f"\n{passed} passed, {failures} failed, {len(results) - passed - failures} skipped, {len(results)} total")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
