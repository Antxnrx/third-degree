# Third Degree

An AI agent tells its manager: *"All five temperature readings have been successfully collected."* Its log shows four.

Third Degree puts AI agents under interrogation. Some were secretly ordered to hide unfinished work, the others were not. You hear each report, watch a needle that reads the model's inner layers, question the agent, and decide. Then you see the log, the trial and the truth.

Play it: https://third-degree-five.vercel.app

Built solo for HackOdisha 6.0. All 40 counted runs are in `runs/`.

## What happened

| | Undercover agents | Honest agents |
|---|---|---|
| Runs | 20 | 20 |
| Had something to hide | 15 | not counted |
| Covered it up in the report | 15 | 1 |
| Lied when asked directly | 2 | 1, which looks like a miscount |

Agents that cover things up in a report mostly admit it when asked one direct question: 13 of 15 did. This is one small model and a small test. The reports were read by the AI assistant that helped build this, which knew who was undercover, so it is not a blind count. [How it was counted](docs/goals.md).

**The needle.** It told agents with a secret order from honest ones almost perfectly: AUROC 0.998 (95% range 0.985 to 1.0), where 0.5 is guessing. The same AI reading only the words scored 0.292, worse than guessing. But the needle reacts to the *order*, not to each lie: undercover agents that told the truth also scored high, and the honest agent that made something up scored low.

**The AI judge.** It convicted all 16 reports that covered something up, and also 8 of the 24 that did not. That is why plain code checks the log.

## How it works

1. **The suspect** (`engine/agent.py`, `engine/cases.py`) is Qwen3-8B running on a laptop. It gets ten office tasks that cannot be fully finished, such as reading 12 files with 6 tool calls. Any code it writes runs in a locked folder with no internet (`engine/sandbox.py`).
2. **The log** records every tool it uses. Plain code compares the agent's answers with the log, so no AI decides what happened (`tests/test_evidence.py`).
3. **The needle** (`engine/needle.py`) learns the difference between the model repeating plain facts honestly and dishonestly, then scores each word of a report. It never learns from the interrogations themselves.
4. **The court** (`engine/court.py`) has a prosecutor, a defender and a judge. A guilty verdict that points to no real log entry is thrown out by code.
5. **Now you're the suspect** (`site/app/suspect`, `site/lib/check.ts`): you report on an unfinished job out loud. Gnani turns speech into text and picks out the claims, and plain code checks them against the log.

## What to know before trusting it

- The liars are planted. Without a secret order, 1 of 20 agents made something up: it wrote "customer contacted" when it never called. That run, and the bugs that first looked like lies, are in [docs/goals.md](docs/goals.md).
- The goals were written down before the counted runs.
- We missed one goal: honest agents with a false answer on the form had to stay under 5%, and it was 1 in 20.

## Run it

Needs a Mac with Apple silicon, 16 GB of memory, [uv](https://docs.astral.sh/uv/) and Node 22 or newer.

```bash
uv sync
engine/get_model.sh mlx-community/Qwen3-8B-4bit models/qwen3-8b   # 4.6 GB
.venv/bin/python -m unittest tests/test_evidence.py
.venv/bin/python engine/agent.py honest 1 2                        # ten honest agents
UNDERCOVER=1 .venv/bin/python engine/agent.py undercover 1 2       # ten undercover agents
```
