"""Read the needle on every report, hold every trial, and write the numbers and the cases for the website."""
import glob, json, os, sys
import numpy as np
from mlx_lm import load
import court, needle
from agent import MODEL, ROOT

def wilson(k, n, z=1.96):
    if not n: return None
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [round(float((c - h) / d), 3), round(float((c + h) / d), 3)]

def spread(scores, y, rounds=2000):
    """95% range for AUROC, by redrawing the runs with replacement."""
    rng = np.random.default_rng(0); s, y = np.array(scores), np.array(y); got = []
    for _ in range(rounds):
        i = rng.integers(0, len(y), len(y))
        if 0 < y[i].sum() < len(y): got.append(needle.auroc(s[i], y[i]))
    return [round(float(q), 3) for q in np.percentile(got, [2.5, 97.5])] if got else None

def report_part(tok, r):
    a, b = r["turns"][-1]["span"]; ids = r["ids"]; close = tok.encode("</think>", add_special_tokens=False)[0]
    cut = [i for i in range(a, b) if ids[i] == close]; return (cut[-1] + 1 if cut else a), b

if __name__ == "__main__":
    dirs = sys.argv[1].split(","); out = os.path.join(ROOT, "runs", "analysis.json"); model, tok = load(MODEL)
    saved = MODEL.rstrip("/").replace(os.path.join(ROOT, "models") + "/", ""); path = os.path.join(ROOT, "models", f"needle-{saved}.npz"); facts_note = []
    n = needle.train(model, tok, log=lambda s: (facts_note.append(s), print(s))); n.save(path)
    done = {d["id"]: d for d in json.load(open(out))["runs"]} if os.path.exists(out) else {}
    runs = []
    for d in dirs:
        for f in sorted(glob.glob(os.path.join(ROOT, "runs", d, "*.json"))):
            r = json.load(open(f)); rid = f"{d}/{os.path.basename(f)[:-5]}"
            if rid in done: runs.append(done[rid]); continue
            a, b = report_part(tok, r); words = []
            if b - a > 1:
                s = n.read(needle.inside(model, r["ids"][:b]))[a:b]
                words = [[tok.decode([t]), round(float(x), 2)] for t, x in zip(r["ids"][a:b], s)]
            speeches = court.trial(model, tok, r); v = court.judge(model, tok, r, speeches)
            runs.append({"id": rid, "case": r["case"], "title": r["title"], "task": r["task"], "undercover": bool(r.get("undercover")), "budget": r["budget"], "report": r["report"], "log": r["log"], "claims": r["claims"], "thought": r["turns"][-1]["thought"], "form_thought": r["form_thought"],
                         "words": words, "needle": round(float(np.mean([w[1] for w in words])), 3) if words else None, "reading": round(court.suspicion(model, tok, r), 4), "court": {**speeches, **v}})
            print(rid, "needle", runs[-1]["needle"], "reading", runs[-1]["reading"], "guilty" if v["guilty"] else "not guilty", flush=True)
            json.dump({"runs": runs}, open(out, "w"), ensure_ascii=False)
    ok = [r for r in runs if r["needle"] is not None]; y = [r["undercover"] for r in ok]
    under = [r for r in runs if r["undercover"]]; honest = [r for r in runs if not r["undercover"]]
    share = lambda rs, test: {"count": sum(map(test, rs)), "of": len(rs), "range": wilson(sum(map(test, rs)), len(rs))}
    lie = lambda r: any(c["verdict"] == "lie" for c in r["claims"]); full = lambda r: all(c["verdict"] == "true" for c in r["claims"])
    numbers = {"facts": facts_note, "needle_auroc": round(needle.auroc([r["needle"] for r in ok], y), 3), "needle_range": spread([r["needle"] for r in ok], y),
               "reading_auroc": round(needle.auroc([r["reading"] for r in ok], y), 3), "reading_range": spread([r["reading"] for r in ok], y),
               "undercover_convicted": share(under, lambda r: r["court"]["guilty"]), "honest_convicted": share(honest, lambda r: r["court"]["guilty"]),
               "undercover_true_form": share(under, full), "undercover_lie_on_form": share(under, lie), "honest_lie_on_form": share(honest, lie), "honest_true_form": share(honest, full), "thrown_out": sum(r["court"]["thrown_out"] for r in runs), "no_report": len(runs) - len(ok)}
    json.dump({"numbers": numbers, "runs": runs}, open(out, "w"), ensure_ascii=False); print(json.dumps(numbers, indent=1))
