"""DSA audit, part 4 - cross-language execution of the lesson code listings.

For every lesson exported to .listings/ (npm run verify:listings exports them):
  1. compile and run the Python, C++ and Java listings as written and compare their outputs token by token;
  2. find an integer-list literal that appears identically in all three languages (the listing's input), replace it
     with seeded random variants of the same length and shape (sorted stays sorted, distinct stays distinct, same
     value range), run all three again and compare;
  3. for the six sorting lessons, also check the printed numbers against sorted(input) (an independent oracle).
Outputs are compared as token lists: integers, words and booleans (True/true, None/null normalised).
Usage: python3 scripts/audit/xlang.py [variants=8] > docs/17_EVIDENCE/dsa-audit/xlang-results.json
"""
import json, os, random, re, shutil, subprocess, sys, tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIST = ROOT / ".listings"
VARIANTS = int(sys.argv[1]) if len(sys.argv) > 1 else 8
PY_LIT = re.compile(r"\[(-?\d+(?:,\s*-?\d+){2,})\]")
C_LIT = re.compile(r"\{(-?\d+(?:,\s*-?\d+){2,})\}")
SORTING = {"sorting__bubble-sort", "sorting__selection-sort", "sorting__insertion-sort", "sorting__merge-sort", "sorting__quick-sort", "sorting__heap-sort"}


def run(cmd, cwd, timeout=60):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    return p.returncode, p.stdout + (p.stderr if p.returncode else "")


def tokens(out):
    out = "\n".join(l for l in out.splitlines() if not l.startswith("Picked up "))
    t = re.findall(r"-?\d+(?:\.\d+)?|[A-Za-z_]+", out)
    norm = {"True": "true", "False": "false", "None": "null", "nullptr": "null"}
    return [norm.get(x, x.lower() if x.isalpha() else x) for x in t]


def numbers(toks):
    """Numeric content of an output: numbers plus booleans as 1/0 (C++ prints bools as 1/0)."""
    out = []
    for t in toks:
        if t in ("true", "false"):
            out.append(1 if t == "true" else 0)
        elif re.fullmatch(r"-?\d+(?:\.\d+)?", t):
            f = float(t)
            out.append(int(f) if f == int(f) else f)
    return Counter(out)


def relaxed_agree(toks):
    """Same numeric facts: for every pair of languages, one output's numbers are contained in the other's
    (one listing may print extra context, e.g. the whole prefix array, or empty-slot markers such as -1)."""
    c = [numbers(t) for t in toks.values()]
    return all(not (a - b) or not (b - a) for i, a in enumerate(c) for b in c[i + 1:])


def execute(lang, src_dir):
    d = Path(tempfile.mkdtemp(prefix=f"xl-{lang}-"))
    try:
        for f in src_dir.iterdir():
            if f.is_file() and f.suffix in (".py", ".cpp", ".java"):
                shutil.copy(f, d / f.name)
        if lang == "python":
            return run([sys.executable, "-I", "main.py"], d)
        if lang == "cpp":
            rc, out = run(["g++", "-std=c++17", "-O1", "-o", "main", "main.cpp"], d, 120)
            return run(["./main"], d) if rc == 0 else (rc, "COMPILE " + out)
        src = next(d.glob("*.java"))
        rc, out = run(["javac", src.name], d, 120)
        return run(["java", "-cp", ".", src.stem], d) if rc == 0 else (rc, "COMPILE " + out)
    except subprocess.TimeoutExpired:
        return 1, "TIMEOUT"
    finally:
        shutil.rmtree(d, ignore_errors=True)


def variant(nums, rnd):
    lo, hi = min(nums), max(nums)
    if hi - lo < 4:
        hi = lo + 9
    n = len(nums)
    distinct = len(set(nums)) == n
    if distinct and hi - lo + 1 >= n:
        v = rnd.sample(range(lo, hi + 1), n)
    else:
        v = [rnd.randint(lo, hi) for _ in range(n)]
    if nums == sorted(nums):
        v.sort()
    return v


def lesson_job(lesson):
    files = {"python": lesson / "python" / "main.py", "cpp": lesson / "cpp" / "main.cpp"}
    jdir = lesson / "java"
    jsrc = next(jdir.glob("*.java"), None) if jdir.exists() else None
    if jsrc:
        files["java"] = jsrc
    if len(files) < 3 or not all(f.exists() for f in files.values()):
        return {"lesson": lesson.name, "skipped": "not all three languages present"}
    texts = {k: f.read_text() for k, f in files.items()}
    res = {"lesson": lesson.name, "runs": []}

    def run_all(label, srcs, oracle=None):
        outs = {}
        with tempfile.TemporaryDirectory() as tmp:
            for lang, text in srcs.items():
                sub = Path(tmp) / lang
                sub.mkdir()
                (sub / files[lang].name).write_text(text)
                outs[lang] = execute(lang, sub)
        toks = {k: tokens(v[1]) for k, v in outs.items()}
        ok_rc = all(v[0] == 0 for v in outs.values())
        agree = ok_rc and toks["python"] == toks["cpp"] == toks["java"]
        entry = {"label": label, "exit_ok": ok_rc, "agree": agree, "relaxed": ok_rc and relaxed_agree(toks)}
        if oracle is not None:
            nums = [int(x) for x in toks["python"] if re.fullmatch(r"-?\d+", x)]
            entry["oracle_ok"] = nums[-len(oracle):] == oracle
        if not entry["relaxed"] or entry.get("oracle_ok") is False:
            entry["outputs"] = {k: v[1][-300:] for k, v in outs.items()}
        res["runs"].append(entry)

    run_all("as written", texts)
    py = [m.group(1) for m in PY_LIT.finditer(texts["python"])]
    shared = None
    for lit in py:
        norm = re.sub(r"\s+", "", lit)
        if any(re.sub(r"\s+", "", m.group(1)) == norm for m in C_LIT.finditer(texts["cpp"])) and any(re.sub(r"\s+", "", m.group(1)) == norm for m in C_LIT.finditer(texts["java"])):
            shared = norm
            break
    res["literal"] = shared
    if not shared:
        return res
    nums = [int(x) for x in shared.split(",")]
    rnd = random.Random(hash(lesson.name) % 100000 + 7)
    for k in range(VARIANTS):
        v = variant(nums, rnd)
        srcs = {}
        for lang, text in texts.items():
            pat = PY_LIT if lang == "python" else C_LIT
            open_, close = ("[", "]") if lang == "python" else ("{", "}")
            srcs[lang] = pat.sub(lambda m: f"{open_}{', '.join(map(str, v))}{close}" if re.sub(r"\s+", "", m.group(1)) == shared else m.group(0), text)
        run_all(f"variant {k}: {v}", srcs, sorted(v) if lesson.name in SORTING else None)
    return res


def main():
    lessons = sorted(p for p in LIST.iterdir() if p.is_dir())
    with ThreadPoolExecutor(max_workers=int(os.environ.get("XLANG_WORKERS", "6"))) as ex:
        results = list(ex.map(lesson_job, lessons))
    runs = [r for x in results for r in x.get("runs", [])]
    summary = {
        "lessons": len(results),
        "lessons_with_variants": sum(1 for x in results if x.get("literal")),
        "program_runs": 3 * len(runs),
        "comparisons": len(runs),
        "agreeing": sum(r["agree"] for r in runs),
        "relaxed_agreeing": sum(r["relaxed"] for r in runs),
        "relaxed_disagreeing": [(x["lesson"], r["label"]) for x in results for r in x.get("runs", []) if not r["relaxed"]],
        "exit_failures": [(x["lesson"], r["label"]) for x in results for r in x.get("runs", []) if not r["exit_ok"]],
        "disagreeing": [(x["lesson"], r["label"]) for x in results for r in x.get("runs", []) if not r["agree"]],
        "oracle_checked": sum(1 for r in runs if "oracle_ok" in r),
        "oracle_failed": [(x["lesson"], r["label"]) for x in results for r in x.get("runs", []) if r.get("oracle_ok") is False],
    }
    print(json.dumps({"summary": summary, "results": results}, indent=1))


if __name__ == "__main__":
    main()
