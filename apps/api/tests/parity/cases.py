"""Casos de paridad n8n DEV ↔ local.

Regla: **solo pedidos que no escriben** contra la base de DEV, salvo que el caso deje la base como la
encontró (crear y borrar lo creado). Se agregan casos con cada ruta que se migra; los de rutas que siguen
en n8n prueban que el gateway es transparente.
"""

from tests.parity.harness import Case

GATEWAY = [
    # Autenticación (por ahora en n8n: el gateway la reenvía)
    Case("login-ok", "POST", "/api/auth/login", body="__E2E_LOGIN__", auth=None, volatile=["token"]),
    Case(
        "login-bad-password",
        "POST",
        "/api/auth/login",
        body={"email": "__E2E_USER__", "password": "contraseña-incorrecta"},
        auth=None,
    ),
    Case(
        "login-unknown-user",
        "POST",
        "/api/auth/login",
        body={"email": "no-existe@invokeia.test", "password": "x"},
        auth=None,
    ),
    Case("me", "GET", "/auth/me"),
    Case("me-no-token", "GET", "/auth/me", auth=None),
    Case("me-invalid-token", "GET", "/auth/me", auth="invalid"),
    # Lecturas que hace el front al entrar (todas S, una consulta, sin escrituras)
    Case("clinic", "GET", "/clinic"),
    Case("clinic-logo-binary", "GET", "/clinic/logo", auth=None),
    Case("sedes", "GET", "/sedes"),
    Case("calendars", "GET", "/calendars"),
    Case("services", "GET", "/services"),
    Case("users-doctors", "GET", "/users/doctors"),
    Case("roles", "GET", "/roles"),
    Case("permissions", "GET", "/permissions"),
    Case("payment-methods", "GET", "/metodospago/all"),
    Case("print-templates", "GET", "/print-templates"),
    Case("notifications", "GET", "/notifications"),
    Case("cash-points-search", "GET", "/cash_points/search"),
    Case("route-not-found", "GET", "/zz-ruta-que-no-existe", auth=None),
]

ALL: list[Case] = GATEWAY
