# Paridad n8n ↔ backend local · f0-feat0.12

- Fecha: 2026-12-15 11:43 UTC · commit base `67534de4`
- n8n: `https://n8n-project-n8n.7ig1i3.easypanel.host` · local: `http://localhost:8000`
- **19/19 iguales**

| Caso | Entrada | Local atendido por | Salida n8n | Salida local | Resultado | Detalle |
|---|---|---|---|---|---|---|
| login-ok | `POST /api/auth/login body=<credenciales E2E> auth=sin token` | n8n | 200 application/json 412B | 200 application/json 412B | IGUAL |  |
| login-bad-password | `POST /api/auth/login body={"email": "__E2E_USER__", "password": "contraseña-incorrecta"} auth=sin token` | n8n | 401 application/json 33B | 401 application/json 33B | IGUAL |  |
| login-unknown-user | `POST /api/auth/login body={"email": "no-existe@invokeia.test", "password": "x"} auth=sin token` | n8n | 401 application/json 33B | 401 application/json 33B | IGUAL |  |
| me | `GET /auth/me auth=e2e` | n8n | 200 application/json 116258B | 200 application/json 116258B | IGUAL |  |
| me-no-token | `GET /auth/me auth=sin token` | n8n | 401 - 17B | 401 - 17B | IGUAL |  |
| me-invalid-token | `GET /auth/me auth=invalid` | n8n | 403 - 17B | 403 - 17B | IGUAL |  |
| clinic | `GET /clinic auth=e2e` | n8n | 200 application/json 1339B | 200 application/json 1339B | IGUAL |  |
| clinic-logo-binary | `GET /clinic/logo auth=sin token` | n8n | 200 image/webp 399304B | 200 image/webp 399304B | IGUAL |  |
| sedes | `GET /sedes auth=e2e` | n8n | 200 application/json 4B | 200 application/json 4B | IGUAL |  |
| calendars | `GET /calendars auth=e2e` | n8n | 200 application/json 5018B | 200 application/json 5018B | IGUAL |  |
| services | `GET /services auth=e2e` | n8n | 200 application/json 6405B | 200 application/json 6405B | IGUAL |  |
| users-doctors | `GET /users/doctors auth=e2e` | n8n | 200 application/json 2011B | 200 application/json 2011B | IGUAL |  |
| roles | `GET /roles auth=e2e` | n8n | 200 application/json 1402B | 200 application/json 1402B | IGUAL |  |
| permissions | `GET /permissions auth=e2e` | n8n | 200 application/json 159267B | 200 application/json 159267B | IGUAL |  |
| payment-methods | `GET /metodospago/all auth=e2e` | n8n | 200 application/json 951B | 200 application/json 951B | IGUAL |  |
| print-templates | `GET /print-templates auth=e2e` | n8n | 200 application/json 14113B | 200 application/json 14113B | IGUAL |  |
| notifications | `GET /notifications auth=e2e` | n8n | 200 application/json 2902B | 200 application/json 2902B | IGUAL |  |
| cash-points-search | `GET /cash_points/search auth=e2e` | n8n | 200 application/json 927B | 200 application/json 927B | IGUAL |  |
| route-not-found | `GET /zz-ruta-que-no-existe auth=sin token` | n8n | 404 application/json 364B | 404 application/json 364B | IGUAL |  |
