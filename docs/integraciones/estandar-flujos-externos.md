# Estándar de flujos `*_external` (API para terceros)

Uso interno de Invoke. Todo flujo de n8n que un tercero llama desde fuera cumple esto. Plantilla: `laborarte/flujos/laborarte-brackets-up-external-integration.json`.

1. **Solo con la key emitida.** El primer nodo Code compara el header `x-api-key` con la key que generamos (`API_KEYS`, comparación en tiempo constante). Si no coincide, 401 y no se ejecuta nada más.
2. **Registro de todas las peticiones** en `external_api_log` (script `database/scripts/178_20261126_external-api-log.sql`): parámetros de entrada, código, error, respuesta recortada a 4000 caracteres y duración. Lo arman «Build access log» + «Save access log», conectados después de cada nodo Respond (no suma demora). La key no se registra.
3. **Sin detalles internos en la respuesta:** los errores de SQL van a `error_message` del registro; al cliente le llega un error genérico.
4. **SQL parametrizado** (`queryReplacement`), nunca valores del pedido interpolados en la consulta.
5. Si un servicio necesita una tabla o columna nueva, va en un script de `database/scripts/` con el número siguiente, idempotente, que se corre antes de activar el flujo.
