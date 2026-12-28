#!/usr/bin/env python3
"""Build the "fill in the missing line" question bank (Stage 1 audit AU-09, short-term).

For every interactive lesson, take the marked lines of its Python listing, create small
mutations of each line (flipped comparisons, off-by-one changes, and/or swaps …) and RUN
the whole program with each mutation in place. A mutation is kept as a wrong option only
if the program still compiles AND its output (or exit status) changes — so every wrong
option provably breaks the lesson's own example. Mutations that leave the output
unchanged are discarded, because they might be equivalent.

Usage:  npm run build:fill-bank      (exports the listings first)
Writes: src/practice/fillLineBank.json
"""
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LISTINGS = ROOT / ".listings"
OUT = ROOT / "src" / "practice" / "fillLineBank.json"
TIMEOUT = 3
MIN_WRONG = 2
MAX_WRONG = 6

SWAPS = [
    (r"<=", "<"), (r">=", ">"), (r"(?<![<>=!])<(?![<=])", "<="), (r"(?<![<>=!-])>(?![>=])", ">="),
    (r"==", "!="), (r"!=", "=="), (r"\band\b", "or"), (r"\bor\b", "and"),
    (r"\bTrue\b", "False"), (r"\bFalse\b", "True"), (r"\bmin\(", "max("), (r"\bmax\(", "min("),
    (r"\+ 1\b", "- 1"), (r"- 1\b", "+ 1"), (r" \+ 1\b", ""), (r" - 1\b", ""),
    (r"\[0\]", "[1]"), (r"\[-1\]", "[0]"), (r"//", "%"), (r"%", "//"), (r"\.append\(", ".insert(0, "),
    # queue / stack confusion and negated conditions
    (r"\.popleft\(\)", ".pop()"), (r"\.pop\(\)", ".pop(0)"), (r"\.pop\(0\)", ".pop()"),
    (r"\bnot in\b", "in"), (r"(?<!not )(?<!for \w )\bin\b(?= \w+:?$)", "not in"),
    (r"\bis not None\b", "is None"), (r"\bis None\b", "is not None"),
    (r"\bif not ", "if "), (r"\bif (?!not )", "if not "), (r"\bwhile not ", "while "),
]


PAIRS = [("i", "j"), ("lo", "hi"), ("l", "r"), ("left", "right"), ("prev", "curr"), ("curr", "nxt"), ("u", "v"),
         ("x", "y"), ("a", "b"), ("k", "n"), ("front", "rear"), ("mid", "lo"), ("mid", "hi"), ("i", "n"), ("c", "i"),
         ("total", "target"), ("p", "i"), ("w", "W"), ("smallest", "last")]


def mutations(line):
    """Distinct single-edit variants of one line (indentation kept)."""
    code = line.split("#", 1)[0] if "#" in line and not re.search(r"""['"][^'"]*#""", line) else line
    out = []
    for pattern, repl in SWAPS:
        if repl.startswith("if not") and (" not " in code or re.search(r"[<>!=]=|[<>]", code)):
            continue  # no double negations; with a comparison, flipping the operator already covers "not"
                      # (and "not a == b" would just duplicate the "a != b" option)
        for m in re.finditer(pattern, code):
            variant = code[:m.start()] + repl + code[m.end():]
            if variant != code and variant.strip() and variant not in out:
                out.append(variant)
    # mixed-up variables: a classic slip (i ↔ j, lo ↔ hi, prev ↔ curr …)
    for x, y in PAIRS:
        for src, dst in ((x, y), (y, x)):
            for m in re.finditer(rf"(?<!\.)\b{src}\b", code):  # not attribute names (self.a)
                variant = code[:m.start()] + dst + code[m.end():]
                if variant not in out:
                    out.append(variant)
    # integer literals ± 1 (not inside identifiers)
    for m in re.finditer(r"(?<![\w.])(\d+)(?![\w.])", code):
        n = int(m.group(1))
        for v in (n + 1, n - 1):
            if v >= 0:
                variant = code[:m.start()] + str(v) + code[m.end():]
                if re.search(r"-0\b", variant):
                    continue  # "-0" is just 0 written oddly
                if variant not in out:
                    out.append(variant)
    return out


def run(source, cwd):
    try:
        compile(source, "main.py", "exec")
    except SyntaxError:
        return None  # not a plausible option
    path = cwd / "_mutant.py"
    path.write_text(source)
    try:
        p = subprocess.run([sys.executable, "-I", str(path)], cwd=cwd, capture_output=True, text=True, timeout=TIMEOUT)
        if any(e in p.stderr for e in ("NameError", "UnboundLocalError", "AttributeError")):
            return None  # uses a name that does not exist there: not a plausible option
        return (p.returncode, p.stdout)
    except subprocess.TimeoutExpired:
        return ("timeout", "")
    finally:
        path.unlink(missing_ok=True)


def main():
    if not LISTINGS.exists():
        print("Run the listing export first (npm run build:fill-bank does this).")
        return 1
    bank = {}
    for meta_file in sorted(LISTINGS.glob("*/python/lines.json")):
        meta = json.loads(meta_file.read_text())
        lines = meta["lines"]
        cwd = meta_file.parent
        original_run = run("\n".join(lines) + "\n", cwd)
        entries = []
        for mark in meta["marked"]:
            i = mark["index"]
            original = lines[i]
            if not original.strip() or original.strip().startswith(("def ", "class ", "#")):
                continue
            if sum(1 for l in lines if l.strip() == original.strip()) > 1:
                continue  # the same line elsewhere in the listing would give the answer away
            wrong = []
            for variant in mutations(original):
                mutated = lines[:i] + [variant] + lines[i + 1:]
                result = run("\n".join(mutated) + "\n", cwd)
                if result is not None and result != original_run:
                    wrong.append(variant.rstrip())
                if len(wrong) >= MAX_WRONG:
                    break
            if len(wrong) >= MIN_WRONG and not any(e["index"] == i for e in entries):
                entries.append({"index": i, "key": mark["key"], "original": original.rstrip(), "wrong": wrong})
        if entries:
            bank[meta["lesson"]] = entries
        print(f"{meta['lesson']:<36} {len(entries)} line(s)")
    OUT.write_text(json.dumps(bank, indent=1, ensure_ascii=False) + "\n")
    print(f"\nWrote {OUT.relative_to(ROOT)} with {sum(len(v) for v in bank.values())} lines for {len(bank)} lessons.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
