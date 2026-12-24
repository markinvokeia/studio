"""Worker: toma trabajos de dental3d_job y ejecuta cada uno en un proceso hijo.

El proceso hijo aísla la memoria: si un estudio pesado se queda sin memoria, cae solo ese trabajo.
Uso: python -m dental3d.worker [--once]
"""

import json
import re
import resource
import subprocess
import sys
import time
import traceback

from dental3d import repo
from dental3d.db import migrate
from dental3d.processing import OPERATIONS
from dental3d.settings import get_settings


def _peak_children_mb() -> float:
    rss = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
    return rss / (1024 * 1024) if sys.platform == "darwin" else rss / 1024


def run_one() -> bool:
    job = repo.claim_job()
    if job is None:
        return False
    print(f"[dental3d] trabajo {job['id']} {job['operation']}", flush=True)
    proc = subprocess.run([sys.executable, "-m", "dental3d.processing.run", str(job["id"])],
                          capture_output=True, text=True, check=False)
    peak = _peak_children_mb()
    sys.stdout.write(proc.stderr[-4000:])
    if proc.returncode == 0:
        out = json.loads(proc.stdout.strip().splitlines()[-1])
        repo.finish_job(job["id"], "done", out.get("result"), None, out.get("engine"), peak)
        op = OPERATIONS[job["operation"]]
        if op.then:
            repo.enqueue(job["study_id"], op.then, {}, job["created_by"])
    else:
        last = (proc.stderr.strip().splitlines() or ["falló sin mensaje"])[-1]
        # «RuntimeError: mensaje» -> «mensaje»: el usuario ve el texto, no el tipo de excepción.
        error = re.sub(r"^[A-Za-z_.]*(Error|Exception):\s*", "", last)[:2000]
        if proc.returncode < 0:
            error = f"El proceso terminó por la señal {-proc.returncode} (¿sin memoria?)"
        repo.finish_job(job["id"], "failed", None, error, None, peak)
    print(f"[dental3d] trabajo {job['id']} terminado ({proc.returncode}), pico {peak:.0f} MB", flush=True)
    return True


def main() -> None:
    migrate()
    once = "--once" in sys.argv
    while True:
        try:
            worked = run_one()
        except Exception:
            traceback.print_exc()
            worked = False
        if once and not worked:
            return
        if not worked:
            time.sleep(get_settings().job_poll_seconds)


if __name__ == "__main__":
    main()
