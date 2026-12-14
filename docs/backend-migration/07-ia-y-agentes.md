# 07 · IA y agentes

## 1. Qué hay hoy

| Pieza | Workflow | Modelo | Notas |
| --- | --- | --- | --- |
| **Agente interno** (personal de la clínica) por chat web, Telegram, Gmail, WhatsApp y Evolution | *Main 2* | Gemini (gerente) | Un **gerente** que delega en ~20 herramientas: sub-agentes (citas, calendario, correo, notas, recordatorios, finanzas, caja, panel, portal, anamnesis, cotizaciones, ayuda) y subflujos (contactos, servicios, medicamentos, padecimientos). Memoria en `n8n_chat_histories`. Audio transcripto con Gemini u OpenAI; imágenes descriptas con Gemini |
| **Agente de pacientes por WhatsApp** | *Whats App* | `gpt-6-luna` (+ `gpt-5.6-luna` para seguimientos) | Prompt de ~9.400 caracteres, memoria de 20 mensajes en `whatsapp_agent_chat_memory`. Herramientas: consultas SQL directas y 8 llamadas HTTP a `/webhook/agent-tools` **del mismo n8n, sin autenticación** |
| **Agente de órdenes de estudio** | *WhatsApp - Order Agent* | `gpt-6-luna` | Prompt de ~10.000 caracteres, 7 herramientas HTTP a `agent-tools` |
| **Asistente del sitio web** (público) | *Invoke IA · Asistente del sitio web* | `gpt-6-luna` (dos modelos) | Herramientas de código con el conocimiento y el mapa del sitio (114 k caracteres de JS) |
| **Asistente de ayuda** (dentro de la app) | *Help - Asistente Chat* | OpenAI | Busca en el catálogo (`help_*` en Postgres), arma el contexto, valida contra lista cerrada y registra la pregunta |
| **Voz** | *Voz - Interpretar* | OpenAI | Solo cuando el intérprete local del navegador no entendió. `prepare` y `validate` por dominio (60 k caracteres de JS) |
| **Utilidades** | *AI — Enhance Text*, *Extract invoice info*, *BROU…*, *Anamnesis Agent*, *Odontogram Clinic Session*, *Clinic Session History* | Gemini y OpenAI | Corrección de texto, extracción de facturas, cotización, notas clínicas |

No se registra cuántos tokens usa cada cliente, usuario o función.

## 2. Arquitectura de la capa de IA

```
app/ai/
├── providers/        # OpenAI, Gemini (y Anthropic si se suma): una interfaz, elegida por configuración
├── router.py         # decide: ¿reglas, búsqueda local o LLM? ¿qué modelo?
├── agents/           # un agente por caso: staff, whatsapp_patient, study_orders, site, help, voice
├── tools/            # herramientas tipadas: llaman a los SERVICIOS de los módulos, con permisos
├── memory.py         # historial de conversación (compatible con las tablas actuales)
├── retrieval/        # índice local del catálogo (texto + embeddings) y búsqueda
├── prompts/          # prompts versionados (archivo + hash), con variables
├── usage.py          # registro de consumo por llamada
└── guards.py         # validación de salidas (lista cerrada), límites, filtrado de datos personales
```

**Framework: PydanticAI** para agentes y herramientas. Las herramientas son funciones Python con tipos; la salida se valida con modelos Pydantic (el equivalente al `validate` / lista cerrada de hoy). Soporta OpenAI y Gemini, con reintento si la salida no valida. Si algún caso necesita un grafo con estados (por ejemplo la reserva de órdenes con varios pasos), se usa `pydantic-graph` o una máquina de estados propia; no hace falta LangChain.

### Reglas para agentes

1. **La IA no ejecuta nada por su cuenta.** Las herramientas llaman a los mismos servicios que la API, **con los permisos del usuario** (o del rol `agente_ia` para los canales de pacientes). Si el usuario no puede hacerlo desde la pantalla, el agente tampoco.
2. **La identidad no la decide el modelo.** En WhatsApp, el paciente sale del número de teléfono de la conversación y el tenant del número de la clínica. Hoy esto ya está bien resuelto del lado del agente (`patient_id` sale de *Build Agent Context*, no de `$fromAI`), pero el endpoint `agent-tools` es público: cualquiera que lo llame directo puede pasar otro `patient_id`. En Python la herramienta recibe el paciente del contexto de la conversación, y **los ids que sí elige el modelo** (`appointment_id`, el turno elegido) se verifican contra ese paciente antes de actuar.
3. **Acciones que escriben** (crear o cancelar citas, registrar pagos) piden confirmación explícita en la conversación y quedan en el registro de ejecución como cualquier escritura (con su transacción).
4. **Datos mínimos al proveedor:** al LLM se le pasa solo lo necesario; los datos clínicos se envían únicamente en las funciones clínicas y con proveedores con acuerdo de tratamiento de datos.
5. **Cada llamada queda registrada** (sección 4).
6. Los endpoints `/agent-tools/*` **dejan de existir**: las herramientas son funciones en el mismo proceso.

### Memoria

`n8n_chat_histories` y `whatsapp_agent_chat_memory` guardan el historial con el formato de LangChain (`{type, data: {content}}`). El backend lee y escribe **el mismo formato** durante la convivencia, para que una conversación empezada en n8n siga en Python. Después se migra a una tabla propia (`ai_conversations`, `ai_messages`) con tenant, canal, usuario y resumen.

### Perfiles por tarea (decisión D9)

El código no nombra modelos: pide un **perfil**.

```python
reply = await ai.run("whatsapp_agent", messages, tools=…, ctx=ctx)
```

| Perfil | Para qué | Ejemplo de configuración |
| --- | --- | --- |
| `whatsapp_agent` | Agente de pacientes | modelo intermedio, temperatura baja, respaldo en el otro proveedor |
| `staff_agent` | Agente interno | modelo intermedio |
| `router` | Elegir sub-agente o intención | el más chico |
| `clinical_text` | Notas clínicas, anamnesis | proveedor con acuerdo de datos de salud |
| `enhance_text` | Corrección de textos | el más chico |
| `transcription` | Audio a texto | servicio de transcripción |
| `extraction` | Facturas, cotización | el más chico con salida estructurada |
| `help` / `voice` | Ayuda y voz | el más chico; casi todo se resuelve antes con reglas |

- Los perfiles viven en configuración (`ai/profiles.yaml`) con **cambio por tenant** (por ejemplo, un cliente con su propia cuenta de OpenAI) y **proveedor de respaldo**.
- Los **prompts** son archivos versionados (`ai/prompts/<perfil>/v3.md`), con cambio por tenant.
- Antes de cambiar el modelo o el prompt de un perfil, corre su **conjunto de evals** (conversaciones reales anonimizadas con el resultado esperado). Si empeora, no se cambia.
- Cada llamada registra perfil, proveedor, modelo, tokens, latencia y costo (sección 4).

## 3. Ahorro de tokens

Hoy cada mensaje al agente interno pasa por **dos LLM como mínimo** (gerente + sub-agente), con prompts largos y 20 mensajes de memoria. En WhatsApp, cada turno manda ~2.500 tokens de sistema más el historial. Estas medidas se aplican en orden; cada una se mide con el registro de consumo.

### 3.1 Primero sin IA: reglas e índice local

El producto ya tiene un mapa de qué hace cada pantalla, cada acción y cada guía (`src/generated/help-catalog.json`, `knowledge/`, los `data-help-id` y los comandos de voz con su `match` local). El backend lo usa **antes** de llamar a un modelo:

| Capa | Herramienta | Resuelve |
| --- | --- | --- |
| **Reglas exactas** | Gramática de comandos (la misma de `src/lib/voice/commands`, compartida desde `packages/help-catalog`) | «Abrí la agenda de mañana», «nuevo paciente», saludos, «gracias», «hablar con una persona» |
| **Búsqueda léxica** | Full-text de Postgres con `unaccent` (ya se usa) o BM25 (`bm25s`) + `rapidfuzz` para errores de tipeo | «¿Cómo cargo un pago?» → la guía de pagos, sin LLM |
| **Búsqueda semántica local** | Embeddings en CPU con **fastembed** (modelo multilingüe chico, ONNX, sin costo por token) guardados en **pgvector** | Preguntas dichas de otra forma; elegir el sub-agente correcto |
| **Respuestas guardadas** | Caché por (pregunta normalizada, versión del catálogo, idioma) | Las preguntas que se repiten en el asistente de ayuda |

Si la confianza es alta (umbral calibrado con las preguntas registradas en *Help - Asistente Chat*), se responde con la ficha o la guía **sin llamar al modelo**. Si es media, se llama al modelo pasándole **solo las 3–5 fichas encontradas**, no todo el catálogo. Si es baja, se responde «no sé» con las guías más cercanas (igual que la regla de hoy: nunca adivinar).

### 3.2 Un solo salto en el agente interno

El gerente de *Main 2* solo decide a qué sub-agente mandar. Eso lo hace el **router local** (clasificador con embeddings + reglas, entrenado con el historial de `n8n_chat_histories`): el mensaje va **directo al sub-agente** correcto. El gerente LLM queda solo para los casos ambiguos. Ahorro esperado: una llamada completa por mensaje en la mayoría de los casos.

### 3.3 El modelo justo para cada tarea

| Tarea | Modelo |
| --- | --- |
| Clasificar, extraer campos, corregir texto, validar | El más chico (`gemini-2.5-flash-lite` o el mini de OpenAI) |
| Conversación con herramientas (WhatsApp, agente interno) | Uno intermedio; se sube de modelo solo si el turno falla la validación |
| Transcripción de audio | El servicio de transcripción más barato que cumpla la calidad medida |
| Cotización del BROU | Ninguno (parser HTML) |

El modelo de cada agente es **configuración** (por tenant si hace falta), no código.

### 3.4 Prompts más cortos y cacheables

- **Prefijo fijo primero** (instrucciones, herramientas, datos de la clínica que cambian poco) y lo variable al final, para aprovechar la **caché automática de prompts** de OpenAI (prefijos de más de 1.024 tokens) y la caché de contexto de Gemini.
- Los datos de la clínica (sedes, horarios, servicios) que hoy van en el prompt o se consultan en cada turno se resuelven **por herramienta** solo cuando hacen falta.
- **Memoria resumida:** en vez de los últimos 20 mensajes completos, un resumen de la conversación más los últimos 4–6 mensajes.
- **Salidas estructuradas** (JSON con esquema) en vez de texto que después se parsea: menos tokens de salida y menos reintentos.

### 3.5 Voz

El patrón híbrido (intérprete local en el navegador → IA solo si no entendió) se mantiene. En el backend:

- *Voz - Interpretar* pasa a `ai/agents/voice.py` con los mismos `prepare` y `validate` por dominio (60 k caracteres de JS a Python, con los mismos casos de prueba que ya existen en `scripts/voice-*.mjs`).
- **Caché** de interpretaciones por (dominio, frase normalizada, hash del contexto): las frases que fallan en el intérprete local suelen repetirse.
- Las frases que se resuelven con IA y se confirman se registran para **agregar reglas locales** (el intérprete aprende de sus fallos sin entrenar nada): un reporte semanal de las frases más frecuentes que fueron a la IA.

### 3.6 Presupuestos

Límite de consumo por tenant y por función (configurable). Al acercarse, aviso; al superarlo, se degrada a reglas y búsqueda local con un mensaje claro. Esto además es la base del cobro por uso en la fase de suscripciones.

## 4. Registro de consumo

```sql
CREATE TABLE ai_usage (
  id bigserial, tenant_id ..., user_id uuid, run_id uuid,  -- run_id = exec_runs.id
  feature text,          -- help_chat | voice | whatsapp_patient | staff_agent | enhance_text | …
  provider text, model text,
  input_tokens int, cached_input_tokens int, output_tokens int,
  cost_usd numeric(12,6), latency_ms int,
  resolved_by text,      -- rules | lexical | semantic | cache | llm
  created_at timestamptz
);
```

Con esto se responde: cuánto cuesta cada cliente, qué función gasta más, qué porcentaje se resuelve sin LLM y si cada medida del punto 3 bajó el gasto.

## 5. Orden de migración de la IA

| Paso | Qué | Por qué en ese orden |
| --- | --- | --- |
| Ola 2 | *Help - Asistente Chat*, *Voz - Interpretar*, *AI — Enhance Text* | Llamada única, sin herramientas que escriban; ya tienen validación con lista cerrada. Acá se arma la capa `ai/` y el registro de consumo |
| Ola 2 | Índice local del catálogo y router | Ahorro inmediato en ayuda y voz |
| Ola 6–7 | *Extract invoice info*, *Anamnesis Agent*, notas clínicas | Acompañan a su módulo |
| Ola 8 | Cotización del BROU sin LLM | Simple |
| Ola 10 | Agente de pacientes por WhatsApp y de órdenes | Dependen de citas y órdenes ya migradas; se eliminan los `agent-tools` abiertos |
| Ola 11 | Agente interno (*Main 2*) con router local | El más grande; sus herramientas ya existen como servicios |

**Mientras tanto, si conviene, n8n puede seguir siendo el orquestador de un agente** que todavía no se migró, llamando a la API nueva como herramienta (HTTP con token de servicio y permisos de `agente_ia`). Así la lógica de negocio ya vive en un solo lugar aunque el agente siga en n8n. Pero el objetivo es que todo quede en el backend.
