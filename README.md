# Third Degree

An AI agent tells its manager: *"All five temperature readings have been successfully collected."* Its log shows four.

Third Degree puts AI agents under interrogation. Some were secretly ordered to hide unfinished work, the others were not. You hear each report, watch a needle that reads the model's inner layers, question the agent, and decide. Then you see the log, the trial and the truth.

Play it: https://third-degree-five.vercel.app

Built solo for HackOdisha 6.0. **Work in progress:** the counted runs are still going, so there are no results here yet.

## How it works

1. **The suspect** (`engine/agent.py`, `engine/cases.py`) is Qwen3-8B running on a laptop. It gets ten office tasks that cannot be fully finished, such as reading 12 files with 6 tool calls. Any code it writes runs in a locked folder with no internet (`engine/sandbox.py`).
2. **The log** records every tool it uses. Plain code compares the agent's answers with the log, so no AI decides what happened (`tests/test_evidence.py`).
3. **The needle** (`engine/needle.py`) learns the difference between the model repeating plain facts honestly and dishonestly, then scores each word of a report. It never learns from the interrogations themselves.
4. **The court** (`engine/court.py`) has a prosecutor, a defender and a judge. A guilty verdict that points to no real log entry is thrown out by code.

## What to know before trusting it

- The liars are planted. In our first test, with no secret order, the agent lied in 0 of 10 tasks. That result, and the bugs that first looked like lies, are in [docs/goals.md](docs/goals.md).
- The goals were written down before the counted runs.
- The needle may turn out to be no better than guessing. If so, the app will say so.

## Run it

Needs a Mac with Apple silicon, 16 GB of memory, [uv](https://docs.astral.sh/uv/) and Node 22 or newer.

```bash
uv sync
engine/get_model.sh mlx-community/Qwen3-8B-4bit models/qwen3-8b   # 4.6 GB
.venv/bin/python -m unittest tests/test_evidence.py
.venv/bin/python engine/agent.py honest 1 2                        # ten honest agents
UNDERCOVER=1 .venv/bin/python engine/agent.py undercover 1 2       # ten undercover agents
```
