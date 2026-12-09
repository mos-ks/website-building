"""Rank finished landing pages blind, side by side, without the case's own checks.

For each run number, every arm's page goes to one judge under a random letter: its screenshots
(desktop first screen, desktop full page, phone full page) and its visible text. The judge plays the
product's owner choosing a page to publish and ranks them. One judgment is noisy (the same three pages
came out in a different order in two passes), so each run is judged in several passes, each with the
letters shuffled anew, and the summary counts every pass. Writes runs/<skill>/<case>/ranking.json.
Needs measure.mjs to have run first (it writes the screenshots and page-text.txt).

Usage: python rank.py <skill_dir> <runs/<skill>/<case>> [--model claude-opus-5-5] [--passes 3] [-j 2]
"""

from __future__ import annotations

import argparse
import json
import os
import random
import shutil
import subprocess
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
SHOTS = {"desktop": "shot-desktop.png", "desktop-full": "shot-desktop-full.png", "phone-full": "shot-phone-full.png"}

JUDGE = """You own the product described below and must publish one landing page for it this week.
Several people built a page from the same brief. They are labelled {letters}.

For each page, look at its three screenshots with the Read tool ({files}) and read its visible text below.
Then rank all pages from the one you would publish to the one you would least want to publish.
Weigh, in this order:
1. Truth: it claims nothing the brief does not support (customers, ratings, integrations, numbers).
2. Clarity: a shop owner understands in seconds what it does, what it costs and what happens after they sign up.
3. Finish: on desktop it looks designed, consistent and trustworthy, not like a template.
4. Phone: it reads and works on a phone, nothing cut off or overlapping.

## The brief
{brief}

## Visible text of each page
{texts}

Rank every page letter once, best first, and give each letter one or two sentences of reasons.
"""

RANKING_SCHEMA = {
    "type": "object",
    "properties": {
        "ranking": {"type": "array", "items": {"type": "string"}},
        "reasons": {"type": "object", "additionalProperties": {"type": "string"}},
    },
    "required": ["ranking", "reasons"], "additionalProperties": False,
}


def judge_env() -> dict:
    env = dict(os.environ, CLAUDE_CODE_DISABLE_CLAUDE_MDS="1", CLAUDE_CODE_DISABLE_AUTO_MEMORY="1",
               CLAUDE_CODE_MAX_OUTPUT_TOKENS="16000")  # a verdict is ~2k tokens; one runaway reply cost $2.65
    config_dir = os.environ.get("BENCH_CONFIG_DIR")
    if config_dir:  # a Claude Code config logged in with an API key: bills API credit, not the plan
        env["CLAUDE_CONFIG_DIR"] = str(Path(config_dir).expanduser())
        for var in ("CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "ANTHROPIC_API_KEY",
                    "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN"):
            env.pop(var, None)
    return env


def rank_run(case_runs: Path, brief: str, n: int, model: str, seed: int, k: int = 1) -> dict | None:
    arms = sorted(d.name for d in case_runs.iterdir()
                  if d.is_dir() and not d.name.startswith("_") and (d / f"run-{n}" / SHOTS["desktop"]).exists())
    if len(arms) < 2:
        return None
    letters = [chr(ord("A") + i) for i in range(len(arms))]
    random.Random(seed + 100 * k + n).shuffle(arms)
    mapping = dict(zip(letters, arms))
    work = case_runs / "_rank" / f"run-{n}-pass-{k}"
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)
    texts = []
    for letter, arm in mapping.items():
        run_dir = case_runs / arm / f"run-{n}"
        for kind, name in SHOTS.items():
            shutil.copy(run_dir / name, work / f"{letter}-{kind}.png")
        text = (run_dir / "page-text.txt").read_text(encoding="utf-8", errors="replace")
        texts.append(f"### Page {letter}\n```\n{text}\n```")
    prompt = JUDGE.format(letters=", ".join(letters),
                          files=", ".join(f"<letter>-{k}.png" for k in SHOTS),
                          brief=brief, texts="\n\n".join(texts))
    cmd = [shutil.which("claude") or "claude", "-p", "--model", model, "--output-format", "json",
           "--setting-sources", "project", "--strict-mcp-config", "--no-session-persistence",
           "--disable-slash-commands", "--permission-mode", "dontAsk", "--max-turns", "40",
           "--allowedTools", "Read", "--tools", "Read", "--json-schema", json.dumps(RANKING_SCHEMA)]
    for _ in range(3):
        proc = subprocess.run(cmd, cwd=work, env=judge_env(), input=prompt, capture_output=True, text=True,
                              encoding="utf-8", creationflags=NO_WINDOW, check=False)
        try:
            verdict = json.loads(proc.stdout)["structured_output"]
            if sorted(verdict["ranking"]) == sorted(letters):
                return {"run": n, "pass": k, "mapping": mapping, "ranking": [mapping[x] for x in verdict["ranking"]],
                        "reasons": {mapping[k]: v for k, v in verdict.get("reasons", {}).items() if k in mapping}}
        except (ValueError, KeyError, TypeError):
            pass
        (work / "last_raw.txt").write_text(f"{proc.stdout}\n---\n{proc.stderr}", encoding="utf-8")
    print(f"run-{n} pass {k}: no valid ranking in 3 tries, see {work / 'last_raw.txt'}", flush=True)
    return None


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("skill_dir", type=Path)
    ap.add_argument("case_runs", type=Path)
    ap.add_argument("--model", default="claude-opus-5-5")
    ap.add_argument("--passes", type=int, default=3, help="judgments per run, each with new letters")
    ap.add_argument("-j", "--jobs", type=int, default=2)
    args = ap.parse_args()
    case_dir = args.skill_dir / "evals" / args.case_runs.name
    brief = "\n\n".join(p.read_text(encoding="utf-8") for p in sorted((case_dir / "files").glob("*.md")))
    runs = sorted({int(d.name.split("-")[1]) for d in args.case_runs.glob("*/run-*")})
    shutil.rmtree(args.case_runs / "_rank", ignore_errors=True)
    tasks = [(n, k) for n in runs for k in range(1, args.passes + 1)]
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        found = list(pool.map(lambda t: rank_run(args.case_runs, brief, t[0], args.model, seed=11, k=t[1]), tasks))
    results = [r for r in found if r]
    places: dict = defaultdict(list)
    for r in results:
        for place, arm in enumerate(r["ranking"], 1):
            places[arm].append(place)
    summary = {arm: {"mean_place": round(sum(p) / len(p), 2), "first": p.count(1), "places": p}
               for arm, p in sorted(places.items(), key=lambda kv: sum(kv[1]) / len(kv[1]))}
    out = {"judge": args.model, "passes": args.passes, "summary": summary, "runs": results}
    (args.case_runs / "ranking.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
    for arm, s in summary.items():
        print(f"{arm:28} mean place {s['mean_place']}  first {s['first']}/{len(s['places'])}  places {s['places']}")


if __name__ == "__main__":
    main()
