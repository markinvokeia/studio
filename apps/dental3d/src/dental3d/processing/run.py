"""Ejecuta un trabajo en este proceso (lo llama el worker). Imprime una línea JSON con el resultado."""

import importlib
import json
import sys
from uuid import UUID

from dental3d import repo
from dental3d.processing import OPERATIONS


def main(job_id: str) -> None:
    job = repo.get_job(UUID(job_id))
    op = OPERATIONS[job["operation"]]
    module = importlib.import_module(op.module)
    result, engine = module.run(job)
    print(json.dumps({"result": result, "engine": engine}, default=str))


if __name__ == "__main__":
    main(sys.argv[1])
