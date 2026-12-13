#!/bin/bash
# All counted runs, in an order that keeps both groups growing together.
cd "$(dirname "$0")/.."
UNDERCOVER=1 .venv/bin/python -u engine/agent.py undercover 1 2
.venv/bin/python -u engine/agent.py honest 1 2
UNDERCOVER=1 .venv/bin/python -u engine/agent.py undercover 2 3
