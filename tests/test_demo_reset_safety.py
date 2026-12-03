"""demo_reset stops only processes that are still Barnaby's: a pid saved in systems.json outlives reboots, and a port
may be held by someone else's program."""
import importlib.util
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import psutil

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("demo_reset", ROOT / "scripts" / "demo_reset.py")
demo_reset = importlib.util.module_from_spec(spec)
spec.loader.exec_module(demo_reset)


def _sleeper(cwd: Path):
    return subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"], cwd=cwd,
                            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))


def test_a_saved_pid_counts_only_while_its_start_time_and_command_match():
    child = _sleeper(ROOT)
    try:
        proc = psutil.Process(child.pid)
        time.sleep(0.2)
        same = {"pid": child.pid, "pid_started": proc.create_time(), "pid_cmdline": proc.cmdline()}
        assert demo_reset.ours(proc, same)
        assert not demo_reset.ours(proc, {**same, "pid_started": proc.create_time() - 3600})   # a reused pid
        assert not demo_reset.ours(proc, {**same, "pid_cmdline": ["notepad.exe"]})
        assert not demo_reset.ours(proc, {"pid": child.pid})                                    # an old record
    finally:
        child.kill()
        child.wait(5)


def test_a_port_listener_counts_only_when_it_runs_from_this_repo():
    with tempfile.TemporaryDirectory() as elsewhere:
        # someone else's program: not from this repo, not run in it. A system one, since this repo's Python lives in
        # the repo: Windows has no `sleep`, and its ping counts with -n where POSIX ping uses -c
        program = ["ping", "-n", "30", "127.0.0.1"] if sys.platform == "win32" else ["sleep", "30"]
        outside = subprocess.Popen(program, cwd=elsewhere, stdout=subprocess.DEVNULL,
                                   creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        inside = _sleeper(ROOT)
        try:
            time.sleep(0.2)
            assert demo_reset.ours(psutil.Process(inside.pid))
            assert not demo_reset.ours(psutil.Process(outside.pid))
        finally:
            for c in (outside, inside):
                c.kill()
                c.wait(5)
