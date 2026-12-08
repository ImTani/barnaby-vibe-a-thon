"""Reset the Ghar & Co. demo systems: fresh copies of the orders service and the helpdesk, each with its own git
history and a freshly seeded database.

  .venv/Scripts/python scripts/ghar_reset.py [--today YYYY-MM-DD]
  (.venv/bin/python on macOS and Linux)

- Copies systems/ghar-orders and systems/ghar-helpdesk (the pristine sources, tracked in our repo) to
  .demo/ghar-orders and .demo/ghar-helpdesk (gitignored). Barnaby only ever touches the copies.
- Stops whatever this repo is serving on ports 8102 and 8103 (a program from elsewhere is left alone, and named).
- Removes Build worktrees left from these two repos (only theirs: the shop's are left alone).
- Gives each copy its own git repo with a short history, so Build's worktree and clean-tree checks pass.
- Seeds both databases. "Today" defaults to today's date and is written to .demo/ghar-today, which the
  `orders` and `helpdesk` profiles read. This month's carrier counts need a today on or after the 8th.

It never touches the shop (.demo/spokes-and-sprockets, .demo/today) or Barnaby's registry (.demo/barnaby). If
Barnaby already knows `orders` or `helpdesk` from an earlier run, disconnect them in Settings first so he meets
them fresh; connecting again under the same name keeps the keys he was given.
"""
from __future__ import annotations

import argparse
import os
import shutil
import stat
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from barnaby.config import LEGACY_PY  # noqa: E402  (the systems' venv Python, on Windows or macOS and Linux)

DEMO = ROOT / ".demo"
TODAY_FILE = DEMO / "ghar-today"
IGNORE = shutil.ignore_patterns("*.db", "__pycache__", ".pytest_cache", ".synapse", "synapse_auto_server*.py",
                                "*_server.py", ".env.example", ".git")


def _system(folder, db_name, db_var, port, author, history, final):
    return {"src": ROOT / "systems" / folder, "dst": DEMO / folder, "db": db_name, "db_var": db_var, "port": port,
            "author": author, "history": history, "final": final}


SYSTEMS = [
    _system("ghar-orders", "orders.db", "GHAR_ORDERS_DB", 8102, ("Kunal Deshpande", "kunal@gharandco.example.com"), [
        ("2024-03-04T11:20:00", "Orders service: customers, products and orders",
         ["db.py", "app.py", "services.py", "routes_customers.py", "routes_orders.py", "routes_catalogue.py",
          "requirements.txt"]),
        ("2024-05-21T16:45:00", "Shipments and carriers: Bhiwandi dispatches tracked by AWB", ["routes_shipments.py"]),
        ("2024-11-12T12:10:00", "Refunds endpoint for the support team", ["routes_refunds.py"]),
        ("2025-06-09T18:30:00", "Tests and seed data for local development", ["tests", "seed.py", "pytest.ini"]),
        ("2025-09-15T15:05:00", "Ops page: shipments on the way, recent orders and refunds", ["templates", "static"]),
    ], "Today summary for ops; carrier scorecard noted as a TODO; README conventions"),
    _system("ghar-helpdesk", "helpdesk.db", "GHAR_HELPDESK_DB", 8103, ("Ritika Bose", "ritika@gharandco.example.com"), [
        ("2024-08-19T10:40:00", "Helpdesk: tickets by customer email, with replies",
         ["db.py", "app.py", "services.py", "routes_tickets.py", "routes_replies.py", "requirements.txt"]),
        ("2025-02-03T17:15:00", "Ticket statuses, assignment and the support team", ["routes_triage.py", "routes_reports.py"]),
        ("2025-07-22T14:00:00", "Tests and seed data for local development", ["tests", "seed.py", "pytest.ini"]),
        ("2025-10-06T11:50:00", "Support page with auto refresh", ["templates", "static"]),
    ], "Tickets by order number; README conventions"),
]


def _rm_readonly(func, path, _exc):
    os.chmod(path, stat.S_IWRITE)
    func(path)


def git(cwd: Path, *args: str, env: dict | None = None) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True,
                          env={**os.environ, **(env or {})}).stdout


def ours(proc) -> bool:
    """A process run from this repo (its program, command line or folder): the systems' venv Python is in it."""
    import psutil
    try:
        where = [proc.exe()] + proc.cmdline()
        try:
            where.append(proc.cwd())
        except psutil.Error:
            pass
        return any(str(ROOT).lower() in str(w).lower() for w in where)
    except psutil.Error:
        return False


def stop_ports(ports) -> list[str]:
    """Stop this repo's processes listening on the ports (with their children). Returns what was done, in words."""
    import psutil
    said, procs = [], {}
    try:
        conns = psutil.net_connections("tcp")
    except psutil.AccessDenied:
        return ["couldn't list the listening ports (access denied); nothing was stopped"]
    for c in conns:
        if c.laddr and c.laddr.port in ports and c.status == psutil.CONN_LISTEN and c.pid:
            try:
                p = psutil.Process(c.pid)
                if ours(p):
                    procs[p.pid] = (p, c.laddr.port)
                else:
                    said.append(f"port {c.laddr.port} is held by {p.name()} (pid {p.pid}), which isn't from this "
                                "repo: left running")
            except psutil.Error:
                pass
    for proc, port in procs.values():
        try:
            for child in proc.children(recursive=True):
                child.kill()
            proc.kill()
            proc.wait(5)
            said.append(f"stopped pid {proc.pid} on port {port}")
        except psutil.Error:
            pass
    return said


def remove_worktrees(repo: Path) -> int:
    """Remove .demo/worktree-* folders that are worktrees of `repo` (their .git file points into it)."""
    removed = 0
    for wt in DEMO.glob("worktree-*"):
        marker = wt / ".git"
        try:
            pointer = marker.read_text(encoding="utf-8") if marker.is_file() else ""
        except OSError:
            continue
        if pointer.startswith("gitdir:") and Path(pointer[7:].strip()).resolve().is_relative_to((repo / ".git").resolve()):
            shutil.rmtree(wt, onerror=_rm_readonly)
            removed += 1
    return removed


def reset(s: dict, today: str) -> str:
    dst = s["dst"]
    worktrees = remove_worktrees(dst)
    if dst.exists():
        shutil.rmtree(dst, onerror=_rm_readonly)
    shutil.copytree(s["src"], dst, ignore=IGNORE)

    name, mail = s["author"]
    who = {"GIT_AUTHOR_NAME": name, "GIT_AUTHOR_EMAIL": mail, "GIT_COMMITTER_NAME": name, "GIT_COMMITTER_EMAIL": mail}
    git(dst, "init", "-q", "-b", "main")
    git(dst, "config", "user.name", name)
    git(dst, "config", "user.email", mail)
    (dst / ".gitignore").write_text(f"{s['db']}\n__pycache__/\n.pytest_cache/\n.synapse/\n.env\n", encoding="utf-8")
    for when, msg, files in s["history"]:
        git(dst, "add", ".gitignore", *files)
        git(dst, "commit", "-q", "-m", msg, env={**who, "GIT_AUTHOR_DATE": when, "GIT_COMMITTER_DATE": when})
    recent = (date.fromisoformat(today) - timedelta(days=3)).isoformat() + "T17:20:00"
    git(dst, "add", "-A")
    git(dst, "commit", "-q", "-m", s["final"], env={**who, "GIT_AUTHOR_DATE": recent, "GIT_COMMITTER_DATE": recent})

    py = str(LEGACY_PY) if LEGACY_PY.exists() else sys.executable
    out = subprocess.run([py, "seed.py"], cwd=dst, check=True, capture_output=True, text=True,
                         env={**os.environ, "GHAR_TODAY": today, s["db_var"]: str(dst / s["db"])})
    log = git(dst, "log", "--format=%ad  %s", "--date=short")
    dirty = git(dst, "status", "--porcelain").strip()
    return (f"{dst}  (port {s['port']})\n  seed  = {out.stdout.strip()}\n"
            + (f"  removed {worktrees} old Build worktree(s)\n" if worktrees else "")
            + ("  git tree is clean\n" if not dirty else f"  WARNING: git tree isn't clean:\n{dirty}\n")
            + "  history:\n" + "".join(f"    {line}\n" for line in log.strip().splitlines()))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--today", help="the demo's 'today', YYYY-MM-DD (default: today's date)")
    a = ap.parse_args()
    try:
        today = date.fromisoformat(a.today).isoformat() if a.today else date.today().isoformat()
    except ValueError:
        ap.error(f"--today must be YYYY-MM-DD, not {a.today!r}")

    DEMO.mkdir(exist_ok=True)
    stopped = stop_ports({s["port"] for s in SYSTEMS})
    reports = [reset(s, today) for s in SYSTEMS]
    TODAY_FILE.write_text(today, encoding="utf-8")

    print(f"Ghar & Co. demo reset\n  today = {today} (written to {TODAY_FILE})")
    if date.fromisoformat(today).day < 8:
        print("  NOTE: before the 8th of a month, some of this month's sample shipments fall in last month, so the "
              "carrier counts for this month change.")
    for line in stopped or ["nothing was running on ports 8102 or 8103"]:
        print(f"  {line}")
    for r in reports:
        print(r, end="")
    print("Story: shipment 7301 (Delhivery, Bhiwandi to Bengaluru) is 3 days late with orders 50402 (Ananya "
          "Krishnan, shipping 99), 50405 (Rahul Menon, 99) and 50408 (Divya Hegde, 79). Ananya has open ticket "
          "4488, Rahul open ticket 4498, Divya none. Late this month: Delhivery 5, Ekart 2, Blue Dart 1, DTDC 1, "
          "Shadowfax 0.")
    print("Barnaby's registry was not touched: if he already knows `orders` or `helpdesk`, disconnect them in "
          "Settings for a fresh Connect.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
