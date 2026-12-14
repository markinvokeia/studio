"""Paridad n8n DEV ↔ backend local. Necesita el backend levantado (`pnpm api:dev`) y red.

    pnpm api:parity                         # etiqueta 'latest'
    PARITY_LABEL=02-gateway pnpm api:parity # etiqueta del commit/etapa

Genera apps/api/parity-reports/<etiqueta>.{md,json} y falla si algún caso difiere (sin contar las
diferencias declaradas a propósito).
"""

import os

import pytest

from tests.parity.cases import ALL
from tests.parity.harness import Result, run_cases
from tests.parity.report import write_report

pytestmark = pytest.mark.parity


@pytest.fixture(scope="module")
def results() -> dict[str, Result]:
    res = run_cases(ALL)
    path = write_report(res, os.environ.get("PARITY_LABEL", "latest"))
    print(f"\nReporte: {path}")
    return {r.case.id: r for r in res}


@pytest.mark.parametrize("case_id", [c.id for c in ALL])
def test_same_response(results: dict[str, Result], case_id: str) -> None:
    r = results[case_id]
    assert r.equal, f"{case_id} distinto:\n  " + "\n  ".join(r.diffs)
