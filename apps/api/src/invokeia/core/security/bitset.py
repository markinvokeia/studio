"""Permisos como bitset sobre el catálogo (doc 03 §2): bit i = el código en la posición i de `INDEX`.

Bytes en orden y, dentro de cada byte, el bit menos significativo primero; base64url sin relleno. Un admin
con los 579 códigos ocupa ~100 caracteres en lugar de ~12 KB. Al decodificar se ignoran los bits de
códigos retirados y los que estén más allá del catálogo (un token de una versión más nueva).
"""

from __future__ import annotations

import base64
from collections.abc import Iterable

from invokeia.core.security.perms import INDEX

_POSITION: dict[str, int] = {code: i for i, code in enumerate(INDEX) if code is not None}


class UnknownPermissionError(ValueError):
    pass


def encode(codes: Iterable[str]) -> str:
    """Bitset de los códigos dados. Un código fuera del catálogo es un error (catálogo desactualizado)."""
    positions = []
    for code in codes:
        if code not in _POSITION:
            raise UnknownPermissionError(f"{code!r} no está en el catálogo de permisos (pnpm api:perms)")
        positions.append(_POSITION[code])
    size = (max(positions) // 8 + 1) if positions else 0
    buf = bytearray(size)
    for pos in positions:
        buf[pos // 8] |= 1 << (pos % 8)
    return base64.urlsafe_b64encode(bytes(buf)).rstrip(b"=").decode("ascii")


def decode(value: str) -> frozenset[str]:
    raw = base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
    codes: set[str] = set()
    for byte_i, byte in enumerate(raw):
        if not byte:
            continue
        for bit in range(8):
            if byte & (1 << bit):
                pos = byte_i * 8 + bit
                if pos < len(INDEX) and (code := INDEX[pos]) is not None:
                    codes.add(code)
    return frozenset(codes)
