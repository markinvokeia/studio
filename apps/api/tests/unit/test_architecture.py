"""Regla de dependencias (docs/backend-migration/02 §3): `core` no conoce a `integrations` ni a `modules`;
`integrations` no conoce a `modules`. Así cambiar de proveedor no toca el negocio y el núcleo no depende
de ningún módulo."""

import ast
from pathlib import Path

import pytest

SRC = Path(__file__).resolve().parents[2] / "src" / "invokeia"

RULES = {
    "core": ("invokeia.integrations", "invokeia.modules", "invokeia.handlers", "invokeia.gateway"),
    "integrations": ("invokeia.modules", "invokeia.handlers", "invokeia.gateway"),
}


def _imports(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(), filename=str(path))
    found: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            found.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module:
            found.add(node.module)
    return found


@pytest.mark.parametrize("package", sorted(RULES))
def test_capas(package: str) -> None:
    forbidden = RULES[package]
    bad = [
        f"{path.relative_to(SRC)} importa {name}"
        for path in sorted((SRC / package).rglob("*.py"))
        for name in _imports(path)
        if name.startswith(forbidden)
    ]
    assert bad == []
