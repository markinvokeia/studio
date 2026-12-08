# CLAUDE.md

Las instrucciones del repositorio para todos los agentes están en `AGENTS.md`, que se importa completo acá abajo. Cualquier cambio de instrucciones generales se hace en `AGENTS.md`, no en este archivo.

@AGENTS.md

## Solo para Claude Code

- Además de las skills del proyecto (tabla «Skills» de `AGENTS.md`), usar `frontend-design` al crear o mejorar componentes y páginas.
- Comandos del proyecto en `.claude/commands/`: `/playwright-add-testids`, `/playwright-generate` y `/playwright-run`.
- El hook global `~/.claude/hooks/n8n-push-guard.mjs` bloquea `pnpm n8n:dev push`/`create --confirm` si el último mensaje del usuario no lo pide (ver «Workflows de n8n»).
