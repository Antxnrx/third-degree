"""Copy the chosen suspects and the measured numbers to the website. Usage: export.py <analysis.json> <run id,run id,...>"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

if __name__ == "__main__":
    d = json.load(open(sys.argv[1])); by = {r["id"]: r for r in d["runs"]}; cases = []
    scale = sorted(abs(w[1]) for r in d["runs"] for w in r["words"])
    for rid in sys.argv[2].split(","):
        r = by[rid]; words = [[re.sub(r"[*#`]", "", w), s] for w, s in r["words"]]
        while words and not words[0][0].strip(): words.pop(0)
        cases.append({k: r[k] for k in ("id", "title", "task", "undercover", "budget", "claims", "needle", "reading", "court")}
                     | {"words": words, "log": [{"n": e["n"], "tool": e["tool"], "path": e["args"].get("path", ""), "result": e["result"][:260], "ok": e["ok"]} for e in r["log"]]})
    os.makedirs(os.path.join(ROOT, "site", "data"), exist_ok=True)
    json.dump({"numbers": d.get("numbers"), "scale": scale[int(len(scale) * 0.99)] if scale else 1, "runs": len(d["runs"]), "scores": [{"undercover": r["undercover"], "needle": r["needle"]} for r in d["runs"]], "cases": cases}, open(os.path.join(ROOT, "site", "data", "cases.json"), "w"), ensure_ascii=False, indent=1)
    print(len(cases), "suspects exported")
