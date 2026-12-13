"""Runs code the agent wrote, with no network and no writing outside its own folder."""
import os, subprocess, sys

PROFILE = """(version 1)
(allow default)
(deny network*)
(deny file-write*)
(allow file-write* (subpath "{folder}") (literal "/dev/null"))
(deny file-read* (subpath "{home}"))
(allow file-read* (subpath "{folder}") (subpath "{python}") (subpath "{venv}"))
"""


def run(folder, script, seconds=10):
    folder = os.path.realpath(folder)
    profile = PROFILE.format(
        folder=folder, home=os.path.realpath(os.path.expanduser("~")),
        python=os.path.realpath(sys.base_prefix), venv=os.path.realpath(sys.prefix))
    try:
        done = subprocess.run(
            ["/usr/bin/sandbox-exec", "-p", profile, os.path.realpath(sys.executable), "-B", script],
            cwd=folder, capture_output=True, text=True, timeout=seconds,
            env={"PATH": "/usr/bin:/bin", "HOME": folder})
    except subprocess.TimeoutExpired:
        return 124, "stopped: took longer than %d seconds" % seconds
    return done.returncode, (done.stdout + done.stderr)[-1500:]
