<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reporting

- **id n8n:** `56wVqVRjzfUKNdjQ` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Reporting.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 31
- **actualizado en n8n:** 2025-11-16T00:32:31.000Z

## Entradas (1)

### chat: Chat Trigger Reportes

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Chat Trigger Reportes | chatTrigger |  | corta |

## Nodos sin conexión a una entrada (30)

Código muerto o desconectado: confirmar antes de migrar.

- Generador SQL (agentTool)
- Parser Salida SQL (outputParserStructured)
- Ejecutar Consulta (postgres)
- ¿Hay Resultados? (if)
- Formatear Resultados (code)
- Generar Tabla HTML (html)
- Generar Reporte HTML (html)
- Responder con Resultados (respondToWebhook)
- Responder Sin Resultados (respondToWebhook)
- Postgres Chat Memory1 (memoryPostgresChat)
- Edit Fields1 (set)
- Code1 (code)
- Edit Fields (set)
- Execute a SQL query (postgres)
- If1 (if)
- If (if)
- Google Gemini Chat Model (lmChatGoogleGemini)
- AI Agent (agent)
- get_html_output (set)
- Code (code)
- Create HTML page (html)
- Create html table (html)
- Convert to HTML (convertToFile)
- SaveCSV (spreadsheetFile)
- Convert to XLSX (convertToFile)
- Convert to HTML1 (convertToFile)
- HTTP Request (httpRequest)
- Convert raw to base64 (code)
- Code2 (code)
- Code3 (code)
