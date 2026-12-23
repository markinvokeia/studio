# Imagen Lab — Solicitud de pedido (NP) y catálogo de productos

Documento de diseño. Estado: **borrador para revisar** (2026-12-09).

**Tarea.** Crear la bandeja donde Ventas registra los pedidos directos o derivados por Clínica Imagen. Cada solicitud reúne:

- odontólogo y segmento;
- paciente;
- sede y canal de origen;
- trabajos con sus indicaciones;
- fecha requerida o estándar;
- adjuntos STL, JPG o PDF.

**Criterio de aceptación.** La solicitud conserva odontólogo, segmento visible, paciente, productos, origen, fecha requerida o estándar y adjuntos.

**Fuentes:**

- *Especificación funcional y acta G1* (L01.2).
- *Relevamiento L01.1 y borrador del acta GAP-O2C*.
- *Especificación ImagenLab v4*, §2.1–2.3, y v5 (etapas y tiempos por producto).
- Planilla `SEGUIMIENTO LAB 2026.xlsx`.
- Export de artículos de FacturApp (API).
- Exports de FacturApp con los nombres de ramo, familia y grupo (09/12/2026).

---

## 1. Alcance

| Entra | No entra (otras tareas) |
| --- | --- |
| Asignación a producción y creación de la orden de trabajo (OT), una por trabajo (ver §6.1) | Avance de la OT por las etapas |
| Catálogo del laboratorio: familias, productos, especificaciones y vínculo con los artículos de FacturApp; etapas del taller y tiempo estándar por producto (§4.4) | Retrabajo y cancelación de una OT |
| Solicitud de pedido (NP) con varias líneas, adjuntos y validación de completitud | Despacho, remito, facturación y cobro (GAP-07 y GAP-08) |
| Estados de la NP hasta **Asignada**, incluida la espera por aclaración | Sincronización con FacturApp (el modelo la deja preparada, ver §9) |
| Bandeja de Ventas y pantalla de administración del catálogo | Alerta de las NP en Pipeline que llevan muchos días sin escaneo |
| Segmento del odontólogo visible en la NP | Cálculo del segmento (modelo OCD, fase 3) |

---

## 2. Conceptos

| Concepto | Qué es | Ejemplo |
| --- | --- | --- |
| **Solicitud de pedido (NP)** | Documento comercial con el que un odontólogo pide trabajos al laboratorio. Una por pedido. | NP-2026-000123 |
| **Línea** | Un trabajo dentro de la NP. Al aprobarse, cada línea da origen a su propia OT. | DOE superior, contención 1,5 mm festoneada |
| **Familia** | Agrupación comercial del laboratorio. | Placas oclusales, Ortodoncia, Guías quirúrgicas, Modelos, Rehabilitación |
| **Producto** (producto maestro) | Lo que el taller fabrica. Define qué datos y archivos hacen falta y su plazo estándar. | DOE, Contención, Guía de precisión |
| **Especificación** | Dato que distingue un trabajo de otro del mismo producto. Casi nunca cambia el precio. | Maxilar, grosor, corte, piezas, sistema de implante |
| **Subproducto** | División del producto por arcada u otra dimensión. Se carga en el catálogo y hereda de su producto. | DOE superior |
| **Origen de la línea** | Común a todos los productos. | Nuevo, repetición, reimpresión |
| **Artículo** | Artículo de FacturApp con código y precio (`service_catalog`). Es lo que se factura. | PNMR1 «DOE/PNMR» $ 2.000 |
| **Convenio** | Acuerdo comercial que cambia el artículo que se factura. | SETIF, Seguro Americano, RedDentis, Fondo Social de la Construcción |

La separación más importante es entre **producto** y **artículo**. El operador elige qué se fabrica y con qué especificaciones, y el sistema propone el artículo según el producto, el origen, el convenio y, cuando corresponde, las especificaciones. El artículo se puede corregir a mano en cada línea.

---

## 3. El catálogo hoy

### Planilla del laboratorio (11.517 pedidos, feb–nov 2026)

- El campo «Trabajos» tiene **30 valores**. Los más pedidos:

  | Trabajo | Pedidos |
  | --- | --- |
  | DOE | 5.982 |
  | Alineadores | 1.647 |
  | Contención | 1.053 |
  | Modelo de trabajo + mordida constructiva | 501 |
  | Modelo de trabajo | 469 |
  | DAM | 330 |

  Mezcla productos con variantes: «DOE reimpresión», «Reimpresión», «Guía iniciadora / de precisión».
- **Maxilar:** SUP/SUPERIOR, INF/INFERIOR, BIMAX/BIMAXILAR (BIMAX en 681 pedidos).
- **Contención:** mezcla grosor (0,4 a 2 mm), corte (recta o festoneada) y hasta el maxilar.
- **Repetición:** columna «SI» (661 pedidos).
- **Observaciones:** lo completa el 66 % de los pedidos del lab y el 72 % de los de la clínica. Ahí van piezas, sistema de implante, fecha de cirugía, material, color y pagador.

### FacturApp

- **Los ramos separan las unidades de negocio de la misma entidad:**

  | Ramo | Id | Artículos (activos) |
  | --- | --- | --- |
  | Imagen Labs | 13 | 322 (297) |
  | Imagen | 3 | 176 (102) |
  | Sin asignar | 1 | 81 (64) |

  El resto (ramos 5, 2, 14 y 15, unos 450 activos) es de la clínica. **Los trabajos de laboratorio los hace solo el laboratorio.** Los artículos de la clínica que se parecen, como el DOE CL15 a 12.000, son conceptos de la clínica y **no se vinculan a productos del lab**.
- **Familia y grupo no sirven como catálogo de productos:**
  - «Dig y Lab» reúne 130 artículos con precio: DOE, coronas, pilares, cráneos impresos, hasta un switch de red.
  - «Laboratorio» mezcla insumos y productos.
  - El grupo casi siempre es «Lab».
  - Los nombres se repiten entre ids distintos: ocho grupos se llaman «Lab» y hay dos familias «Digital».
- **No hay atributos.** Cada condición comercial es otro artículo con otro precio:

  | Artículo | Código | Precio |
  | --- | --- | --- |
  | DOE | PNMR1 | 2.000 |
  | DOE reimpresión | PNMR2 | 1.420 |
  | Repetición DOE | PNMR3 | 0 |
  | DOE solo diseño | DD | 900 |
  | DOE solo impresión | DD1 | 1.400 |
  | DOE con aleta palatina | DAP | 2.300 |
  | DOE convenio SETIF / Seguro Americano / RedDentis | — | — |

  Lo mismo pasa con la planificación de alineadores (mono o bimaxilar, refinamiento) y con el DAM (primera etapa, siguiente, reimpresión, repetición, rediseño).
- **Precios por tramo:** «Agregado de 1 a 3 / 4 a 6 / 7 a 10 piezas».
- **Componentes que se cobran con el trabajo:** pilares, bases de titanio y tornillos (unos 35, en U$S), estuches, fresa y anillo de endoguía, refuerzo metálico, maquillaje y glaseado.
- **Insumos:** en Imagen Labs hay 129 artículos activos con precio 0, 108 de ellos con proveedor (resinas, bloques CEREC, láminas). Son compras y stock, no productos.
- **Moneda e IVA por artículo:** hay artículos en $ y en U$S. Los códigos de IVA MIN, BAS y EXE corresponden a 10 %, 22 % y 0 %.
- El campo «Art Relacionado» (kits) está vacío en todos los artículos.

---

## 4. Modelo del catálogo

Tablas nuevas y propias del laboratorio. El artículo sigue siendo `service_catalog`, con los campos de FacturApp que agregó la migración 189.

> `service_catalog.is_lab` (migración 167) significa *«trabajo que la clínica manda a un laboratorio externo»* (módulo `lab_orders`). No se reutiliza: el catálogo de Imagen Lab es otro concepto.

```mermaid
erDiagram
    lab_product_families ||--o{ lab_products : agrupa
    lab_products ||--o{ lab_product_attributes : pide
    lab_attributes ||--o{ lab_product_attributes : ""
    lab_attributes ||--o{ lab_attribute_options : ofrece
    lab_products ||--o{ lab_product_articles : "se factura como"
    service_catalog ||--o{ lab_product_articles : ""
    lab_agreements ||--o{ lab_product_articles : "condiciona"
```

### `lab_product_families`

| Columna | Tipo | Nota |
| --- | --- | --- |
| `id` | serial | |
| `code` | varchar(40) único | `placas-oclusales` |
| `name` | varchar(120) | |
| `sort_order`, `is_active` | | |

### `lab_products`

| Columna | Tipo | Nota |
| --- | --- | --- |
| `id` | serial | |
| `family_id` | FK | |
| `code` | varchar(40) único | `doe`, `contencion`, `guia-precision` |
| `name` | varchar(160) | |
| `description` | text | Ayuda para el operador |
| `standard_turnaround_hours` | integer | Plazo estándar. Se usa si la NP no trae fecha requerida. |
| `turnaround_business_hours` | boolean | `true` = horas hábiles (DOE: 72 h hábiles) |
| `file_requirements` | jsonb | `[{"kind":"stl","required":true},{"kind":"photo","required":false}]`. Tipos: `stl`, `photo`, `pdf`, `dicom`, `link`. |
| `allows_teeth`, `teeth_required` | boolean | La línea admite piezas (odontograma FDI), y si son obligatorias para validar |
| `sort_order`, `is_active` | | |

### `lab_attributes` y `lab_attribute_options`

Un diccionario global de especificaciones, porque varias se comparten entre productos (por ejemplo, el maxilar).

| `lab_attributes` | Tipo | Nota |
| --- | --- | --- |
| `id`, `code` (único), `label` | | `maxilar`, `grosor`, `corte`, `sistema-implante`, `fecha-cirugia` |
| `input_type` | varchar | `select`, `multiselect`, `number`, `text`, `date` |
| `unit` | varchar(10) | `mm`, `u` |

| `lab_attribute_options` | Tipo | Nota |
| --- | --- | --- |
| `id`, `attribute_id`, `code`, `label` | | Único por `(attribute_id, code)` |
| `sort_order`, `is_active` | | |

### `lab_product_attributes` (matriz de GAP-01)

| Columna | Tipo | Nota |
| --- | --- | --- |
| `product_id`, `attribute_id` | PK compuesta | |
| `is_required` | boolean | Obligatoria para validar la NP |
| `is_subproduct` | boolean | Sus opciones son los subproductos (209). Como mucho una por producto, de opción única. |
| `allowed_option_codes` | text[] | Subconjunto de opciones que admite el producto. `NULL` = todas. |
| `visible_when` | jsonb | Se pide solo si se cumple la condición (ver §4.1) |
| `option_rules` | jsonb | Opciones que dependen de otra especificación: `[{"when":{…},"allowed":["1","1.5"]}]` |
| `help_text`, `sort_order` | | |

Así se arma la cascada que se acordó el 27/11 (familia → producto → especificaciones), y la incompatibilidad queda en el catálogo, no en la pantalla.

### `lab_agreements` (convenios)

`id`, `code` único (`setif`, `seguro-americano`, `reddentis`, `fondo-soc-construccion`), `name`, `is_active`. No existía un concepto de convenio en Invoke.

### `lab_product_articles` (producto → artículo de FacturApp)

| Columna | Tipo | Nota |
| --- | --- | --- |
| `id` | serial | |
| `product_id` | FK | |
| `service_id` | FK `service_catalog` | Artículo de FacturApp. `NULL`, solo en `main` = no se factura (212) |
| `role` | varchar | `main` (el trabajo) o `extra` (componente o accesorio) |
| `condition` | jsonb | Cuándo aplica (ver §4.1). Vacío = siempre. |
| `priority` | smallint | Si cumplen varias, gana la de prioridad más alta y, después, la condición más específica |
| `extra_mode` | varchar | Solo en `extra`: `suggested` (se propone marcado), `optional` (se ofrece) o `required` |
| `choice_group` | varchar | Solo en `extra`: los extras con el mismo grupo son alternativas y se elige uno (por ejemplo, los pilares de un sistema de implante) |
| `default_quantity` | numeric | Unidades del artículo por cada unidad de la línea. En `main`, 2 cuando se cobra por maxilar y el trabajo es bimaxilar. |
| `quantity_by` | varchar | Por qué se multiplica esa cantidad: `unit` (nada), `teeth` (piezas), `teeth_after_first` (piezas desde la segunda, solo en `extra`) o `attribute` (212) |
| `quantity_attribute_id` | FK `lab_attributes` | Con `attribute`: la especificación numérica que da la cantidad (212) |

Ejemplos:

| Producto | Rol | Condición | Artículo |
| --- | --- | --- | --- |
| DOE | main | — | PNMR1 DOE/PNMR |
| DOE | main | origen = reimpresión | PNMR2 |
| DOE | main | origen = repetición | PNMR3 ($ 0) |
| DOE | main | alcance = solo diseño | DD |
| DOE | main | convenio = SETIF | (DOE/PNMR) SETIF |
| DOE | extra (sugerido) | — | E1 Estuche para DOE |
| Planificación de alineadores | main | maxilar = bimaxilar | A3 |
| Planificación de alineadores | main | maxilar ∈ {superior, inferior} | 31324144 Monomaxilar |
| Agregado de piezas a prótesis | main | cantidad de piezas entre 4 y 6 | AGRE4A6 |
| Corona sobre implante | extra (requerido) | sistema de implante = Neodent GM | Pilares Neodent GM (a elegir) |

### 4.1 Condiciones

La misma sintaxis sirve para `visible_when`, `option_rules[].when` y `condition`:

```json
{ "all": [
    { "attr": "maxilar", "in": ["bimaxilar"] },
    { "field": "origin", "eq": "reprint" },
    { "field": "agreement", "eq": "setif" },
    { "field": "teeth_count", "between": [4, 6] }
] }
```

- Campos que se pueden usar: `attr` (especificación de la línea), `origin`, `agreement` (convenio de la NP), `teeth_count` y `quantity`.
- Operadores: `eq`, `in`, `between`, `present`. Además `all` y `any`.
- La condición se evalúa en el **servidor** con una función SQL (`lab_condition_matches(condition, line jsonb)`), y la pantalla usa la misma lógica en TypeScript para mostrar la cascada.

### 4.2 Nombres de ramo, familia y grupo de FacturApp

`facturapp_classifications(kind, external_id, name)` con `kind ∈ {branch, family, group}` y clave `(kind, external_id)`. Se carga desde los exports del 09/12 y sirve para filtrar artículos por nombre. Hace falta porque los nombres se repiten entre ids distintos. No guarda jerarquía: en FacturApp un mismo grupo aparece en varias familias y una misma familia en varios ramos.

### 4.3 Productos e insumos al importar

El importador de artículos (migración 189) ya crea los artículos con precio 0 y proveedor como `is_purchasable = true, is_sales = false`, así que no hace falta cambiarlo. La pantalla que vincula productos con artículos muestra primero los del ramo Imagen Labs (`external_branch_id = '13'`), pero deja buscar en todos.

---

### 4.4 Cuatro niveles y tiempos por etapa (migraciones 209 y 210)

**Niveles.** Familia, producto maestro y subproducto se cargan en el catálogo. La especificación se elige en cada pedido: el catálogo solo guarda la lista de opciones.

| Nivel | Dónde está | Ejemplo |
| --- | --- | --- |
| Familia | `lab_product_families` | Placas oclusales |
| Producto maestro | `lab_products` | DOE |
| Subproducto | `lab_subproducts` | DOE superior |
| Especificación | `lab_request_items.specifications`, con las opciones de `lab_attributes` | 1,5 mm, tipo de oclusión |

**Subproductos.** Son una fila por opción de la especificación marcada con `is_subproduct` (hoy, el maxilar en 20 productos):

- heredan etapas, tiempos, plazo y especificaciones del producto. Solo guardan lo que cambia: nombre, especificaciones (`lab_subproduct_attributes`: opciones propias, obligatoria o no se pide), plazo (`standard_turnaround_hours`) y tiempos (`lab_subproduct_stages`);
- los activos son los que se pueden pedir: `allowed_option_codes` de esa especificación se mantiene igual a ellos;
- la solicitud sigue guardando la opción (`{"maxilar": "superior"}`), así que reglas, artículos, dictado y OT no cambian;
- no son artículos de FacturApp: el DOE superior y el inferior se facturan con el mismo.

La migración 210 los aplica al pedido: las especificaciones se piden y se validan según el subproducto elegido (`lab_effective_attributes`), y la entrega estándar usa su plazo o, si no tiene, el del producto (`lab_turnaround_hours`).

**Etapas.** `lab_production_stages` guarda las etapas del taller y sus subetapas (`parent_id`, un solo nivel): Diseño (Exportar, Para revisar), Impresión / Fresado, Preparación, Terminación y Control de calidad. No son las de `lab_stages`, que siguen los trabajos mandados a laboratorios externos.

**Tiempos.** `lab_product_stages` (`product_id`, `stage_id`, `standard_minutes`) dice por qué etapas pasa cada producto y cuánto dura cada una:

- en minutos, de principio a fin y por trabajo; `NULL` = sin definir;
- el tiempo de una subetapa está incluido en el de su etapa y no puede superarlo;
- `standard_turnaround_hours` es otro dato: el plazo que se promete. No es la suma de las etapas.

La 209 carga los tiempos de la v5 para 21 productos; cuando la v5 da un rango, toma el máximo. Los demás quedan «Sin etapas».

**Guardado.** `lab_catalog_save(entity, data, user)` valida y guarda familia, producto, especificación o etapas. Rechaza el cambio si otra persona modificó el registro antes (`updated_at`). Nada se borra: se desactiva.

### 4.5 Se factura como (migración 212)

**Quién manda en cada dato.** FacturApp es dueño del artículo: código, nombre, precio, IVA y si está activo. Invoke es dueño del catálogo del laboratorio. Lo único que los une son las reglas de `lab_product_articles`, que se editan en la pestaña «Se factura como» del producto. No se crea un servicio por producto, y ni el subproducto ni la especificación son artículos.

`lab_resolve_articles(product_id, line)` decide con qué se factura una línea:

- gana la regla `main` con más prioridad y, a igual prioridad, la que tiene más condiciones. Si empatan artículos distintos, elige quien carga el pedido (`ambiguous`);
- **una repetición no se cobra**, salvo que una regla nombre el origen. Sus adicionales quedan para elegir a mano;
- si gana una regla con un artículo dado de baja, **no se usa otro en su lugar**: el trabajo queda sin artículo y se avisa (`inactive`);
- `no_charge` distingue «no se factura» de «falta el artículo»;
- `default_quantity` sale con las piezas o la especificación ya contadas. Si falta el dato, cuenta 1 y lo marca (`quantity_missing`).

`src/lib/lab-billing.ts` repite esa lógica para la sección «Probar»; si cambia una, cambia la otra (`e2e/tests/lab-requests/lab-billing-logic.spec.ts`).

**Un trabajo sin artículo se avisa, pero no frena la validación.** Lo va a frenar el envío a FacturApp (§9). «Revisar artículo», en Productos, filtra los que no tienen artículo o usan uno dado de baja.

---

## 5. Modelo de la solicitud

```mermaid
erDiagram
    lab_requests ||--|{ lab_request_items : contiene
    lab_request_items ||--o{ lab_request_item_articles : "se factura como"
    lab_requests ||--o{ lab_request_events : historial
    lab_requests }o--|| users : "odontólogo"
    lab_requests }o--o| users : "paciente"
    lab_requests }o--|| sedes : "sede que recibe"
    lab_requests }o--o| study_orders : "derivación CI"
    lab_request_items }o--|| lab_products : ""
```

### `lab_requests`

| Columna | Tipo | Nota |
| --- | --- | --- |
| `id` | uuid | |
| `request_number` | varchar(20) único | `NP-2026-000123` (secuencia propia, como `study_orders`) |
| `doctor_id` | uuid FK `users` | **Obligatorio**, salvo en una NP creada desde una orden de CI sin odontólogo con ficha: ahí se exige al validar. Odontólogo del maestro: los de FacturApp tienen el rol `derivante` (migración 191). Si no existe, se da de alta en el momento. |
| `patient_id` | uuid FK `users` | Obligatorio para validar. Se puede guardar sin ficha mientras está en aclaración. |
| `patient_name`, `patient_document` | | Copia de los datos tal como llegaron, como en `study_orders` |
| `received_at_lab` | boolean | **Sede que recibe:** `true` = el laboratorio. No es una fila de `sedes`, porque aparecería en la agenda y en el portal. |
| `sede_id` | integer FK `sedes` | **Sede que recibe:** una sede de CI. `NULL` si la recibe el laboratorio. |
| `channel` | varchar | **Canal:** `whatsapp`, `phone`, `email`, `in_person`, `ci_referral` (formulario de derivación de CI). Más adelante, `portal`. |
| `study_order_id` | uuid FK `study_orders` | Orden de CI de origen (opcional) |
| `agreement_id` | FK `lab_agreements` | Convenio (opcional) |
| `required_date` | date | Fecha requerida. `NULL` = plazo estándar de cada producto. |
| `status` | varchar | `pipeline`, `received`, `clarification`, `validated`, `assigned`, `cancelled` (ver §6) |
| `clarification_reason` | varchar | `missing_scan`, `missing_indications`, `missing_data`, `missing_payer`, `other` |
| `clarification_note`, `clarification_since` | | Desde cuándo está en espera |
| `internal_notes` | text | Notas de Ventas (no las ve el odontólogo) |
| `external_links` | jsonb | Links a Imagen Cloud u otros: `[{url, label, item_id?}]` |
| `received_at` | timestamp | Desde aquí se cuenta el plazo estándar |
| `validated_at/by`, `cancelled_at/by`, `cancellation_reason` | | |
| `created_at/by`, `updated_at/by` | | |

La **sede** y el **canal** son dos datos distintos, como pide la tarea. Un pedido directo por WhatsApp lleva `received_at_lab` (la pantalla muestra «Laboratorio») y canal `whatsapp`. Una derivación lleva la sede de CI y canal `ci_referral`.

### `lab_request_items`

| Columna | Tipo | Nota |
| --- | --- | --- |
| `id` | uuid | |
| `request_id` | FK | |
| `product_id` | FK `lab_products` | |
| `product_name` | varchar | Copia del nombre del producto al momento del pedido |
| `specifications` | jsonb | `{"maxilar":"superior","grosor":"1.5","corte":"festoneado"}` (códigos) |
| `specifications_text` | text | Las especificaciones como texto legible, generado al guardar (por ejemplo, para la observación de la factura) |
| `origin` | varchar | `new`, `repeat`, `reprint` |
| `quantity` | smallint | Unidades del mismo trabajo |
| `teeth` | text[] | Piezas FDI (si el producto lo admite) |
| `indications` | text | Indicaciones del odontólogo para producción |
| `due_date` | date | Calculada: `required_date` de la NP o `received_at` + plazo estándar. Se puede corregir. |
| `due_date_manual`, `articles_manual` | boolean | El operador corrigió la fecha o los artículos: no se recalculan |
| `sort_order` | | |

### `lab_request_item_articles`

`item_id`, `service_id`, `role` (`main` o `extra`), `quantity` y `service_name` (copia). Si el operador los cambió, la línea queda con `articles_manual`. El sistema la completa con la regla de §4 y el operador la puede corregir. **No guarda precio:** el precio sale del artículo al facturar, en la etapa de FacturApp.

### Adjuntos

Se reutiliza `attachments` con el subflujo de Drive, igual que `lab_orders`:

- `source_name = 'lab_request'` para la NP.
- `'lab_request_item'` para el archivo de una línea concreta.
- Formatos: STL, PLY, OBJ, JPG, PNG, PDF y DICOM.
- El límite de 10 MB de `lab_orders` no alcanza para un escaneo intraoral: hay que definirlo (ver §11). Lo que pese más, o lo que ya esté en Imagen Cloud, va como link en `external_links`.

### Segmento del odontólogo

`users.customer_segment varchar` con un check sobre `vip`, `preferred_high`, `preferred`, `active` y `occasional`. Se edita en la ficha del odontólogo y se muestra **solo lectura** en la NP. El cálculo automático (modelo OCD) es de la fase 3.

### `lab_request_events`

Historial con quién y cuándo, como `study_order_events`. Tipos: `created`, `updated`, `item_added`, `item_removed`, `clarification_requested`, `clarification_resolved`, `validated`, `reopened`, `cancelled`, `attachment_added`, `attachment_removed` e `item_updated`.

---

## 6. Estados de la NP

```mermaid
stateDiagram-v2
    [*] --> received: Ventas carga la NP
    [*] --> pipeline: CI confirma una orden con trabajos de laboratorio
    pipeline --> received: se completa la orden de CI (o a mano)
    pipeline --> cancelled: CI anula la orden (o a mano)
    received --> clarification: falta un dato (motivo obligatorio)
    clarification --> received: llegó la respuesta
    received --> validated: no falta nada
    received --> cancelled
    clarification --> cancelled
    validated --> received: reabrir para corregir
    validated --> assigned: se asigna a producción (crea las OT)
    assigned --> [*]
```

- Una NP **se puede guardar incompleta**: Ventas carga lo que llega y aclara después.
- Para **validarla** no puede faltar nada. Lo comprueba `lab_request_missing(id)`, que devuelve la lista de faltantes por NP y por línea:
  - el odontólogo y la ficha del paciente (con cédula);
  - la sede y el canal;
  - al menos una línea;
  - en cada línea: el producto, las especificaciones obligatorias según el producto y su `visible_when`, que ninguna opción sea incompatible según `allowed_option_codes` y `option_rules`, los archivos obligatorios y las indicaciones.
- El **pagador por concepto** también es obligatorio en L01.1, pero se suma cuando se cierre GAP-08. El motivo `missing_payer` ya queda reservado.
- **Pipeline** es el preaviso de CI: ver §6.2.
- **Motivo de la aclaración:** se elige siempre (no viene uno marcado) y con «Otro motivo» el detalle es obligatorio. Lo comprueba también el servidor (migración 201).
- **Plazo de la aclaración (GAP-02):** se guarda `clarification_since` y la bandeja muestra los días en espera. El aviso y la cancelación automáticos esperan el protocolo que apruebe Ventas.

### 6.1 Asignación a producción

`lab_request_assign(id, version, assignments, actor)` pasa una NP validada a **Asignada** y crea sus OT (`lab_work_orders`, migración 198) en una sola transacción.

- **Una OT por trabajo.** La cantidad y el bimaxilar no la dividen. Lo garantiza un `UNIQUE` sobre `request_item_id`: repetir la asignación devuelve las OT que ya existen.
- **Se asigna la NP entera.** Si a un trabajo le falta algo, la NP no se puede validar y esperan todos.
- **Cada OT nace con un responsable**, elegido entre los usuarios con `LAB_WORK_ORDERS_RESPONSIBLE`.
- Se vuelve a comprobar `lab_request_missing`, porque el catálogo pudo cambiar después de validar.
- **Una NP asignada no se edita, no se reabre y no se cancela.** Cancelar una OT y cambiar su responsable quedan para la tarea de producción.
- La OT no copia datos: odontólogo, paciente, especificaciones, indicaciones, entrega y archivos se leen del trabajo, que ya no cambia.
- No se usa `lab_orders`: son los trabajos que una clínica manda a un laboratorio externo, con otro catálogo y otras etapas.

Las tres reglas (OT por trabajo, NP entera, dos permisos) son la **propuesta en uso** para GAP-O2C-03 y falta que el laboratorio las firme en el acta G1.

### 6.2 Pipeline desde Clínica Imagen

Al confirmar una orden de CI con algún trabajo de laboratorio se crea sola una NP en **Pipeline**, con la referencia de la orden (migración 202). El taller ve el trabajo antes del escaneo.

- **Qué es un trabajo de laboratorio:** un servicio con equivalencia activa en `lab_referral_products` (migración 197). Si la orden no tiene ninguno, no se crea nada. Las equivalencias son un borrador y **las tiene que validar el Lab antes de producción**.
- **Maxilar, grosor y corte** (migración 211): salen de las opciones marcadas en la orden.
  - Superior + inferior es bimaxilar. Contención trae los tres datos; blanqueamiento, maxilar y corte.
  - DOE, Diseño de sonrisa y Modelos de trabajo tienen superior / inferior opcional en la orden de la app, aunque el formulario de la clínica no lo pregunta. Si no se marca, el maxilar queda pendiente en la NP.
  - Si marcan dos valores del mismo dato (1 mm y 1,5 mm), no se elige ninguno: los dos van a las indicaciones.
- **Dónde:** un trigger de `study_orders` (`study_order_to_lab`), así vale por cualquier camino que confirme la orden. La unicidad la da `uq_lab_requests_study_order`.
- **Un error del laboratorio nunca frena a la clínica:** la orden se confirma igual, queda `lab_request_failed` en su historial y se puede usar «Derivar al laboratorio», que crea la NP en Recibida.
- **Pipeline → Recibida:** al completarse la orden, o a mano. Ahí empieza a correr el plazo estándar (`received_at`). Mientras tanto se muestra la cita de la orden.
- **Orden anulada:** la NP en Pipeline se cancela; la que ya avanzó sigue igual, con un aviso.
- **Sede:** si la orden no la tenía, se copia cuando se define al agendar.
- En Pipeline se puede editar, adjuntar y cancelar, pero no validar.
- Las órdenes confirmadas antes de la 202 no crean NP: se derivan a mano.

El borrador del acta (GAP-O2C-04) proponía quitar este estado; la v5 y la tarea L07 lo piden. Hay que corregir el acta antes de firmarla.

---

## 7. Bandeja y pantallas

### Bandeja de solicitudes (`/lab-requests`)

- **Lista** con columnas: número, fecha de recepción, odontólogo con su segmento, paciente, sede, canal, trabajos (resumen), fecha requerida o estándar, estado, días en aclaración y cantidad de adjuntos.
- **Filtros:** estado (por defecto, Pipeline, Recibidas, En espera de aclaración y Validadas sin asignar), canal, sede, odontólogo y rango de fechas.
- **Búsqueda** por número, paciente, cédula u odontólogo.
- **Detalle** en un panel lateral, con las mismas pestañas y la misma línea de etapas que las órdenes de estudio (`VerticalTabStrip`, `StageStepper`): cabecera (número, paciente, odontólogo, estado y entrega más próxima) y acciones siempre a la vista. *Trabajos* lleva las etapas, la aclaración con el contacto del odontólogo, los faltantes (cada uno abre el formulario en ese campo), los datos del pedido (columna propia si el panel es ancho, plegados si no) y los trabajos; *Archivos*, todo agrupado por trabajo con vista previa de fotos y PDF; *Historial*, los cambios. Reabrir y Cancelar están en «⋯».
- **Tablero** (opcional, se recuerda por navegador): una columna por estado, con la misma búsqueda y los mismos filtros. Arrastrar una tarjeta ejecuta la misma acción que el botón del detalle, con sus permisos; aclaración y cancelación piden motivo y Asignada pide los responsables.

### Menú

Como en el mockup que vio el cliente: **Laboratorio** → Solicitudes y Órdenes de trabajo. Después de un separador, el catálogo en cuatro pantallas: Familias (`/lab-catalog/families`), Productos (`/lab-catalog/products`), Especificaciones (`/lab-catalog/specifications`) y Etapas (`/lab-catalog/stages`), con la migración 209. «Despacho» se agrega con su tarea. «Órdenes de Laboratorio» (Pacientes) es otra cosa: trabajos que la clínica manda a laboratorios externos.

### Órdenes de trabajo (`/lab-work-orders`)

Vista de solo lectura para el taller (migración 199): lista ordenada por entrega, con búsqueda y filtros por responsable y entrega, y un detalle con el trabajo, las indicaciones y los archivos. No muestra artículos ni precios. El avance por etapas se agrega con su tarea.

También tiene **tablero** (migración 200), con columnas por entrega: Atrasadas, Para hoy, Próximos 7 días, Más adelante y Sin fecha. No se arrastra. Cuando existan las etapas del taller, las columnas pasan a ser las etapas.

### Alta y edición

Es un formulario de **tres pasos, siempre arriba**: Pedido → Trabajos → Revisar (los del mockup que vieron los clientes). Ningún paso bloquea al siguiente y se guarda incompleta en cualquier momento; los pasos y las pestañas muestran cuántos datos faltan. Es el mismo formulario para la solicitud nueva, la edición y la derivación desde Clínica Imagen. El odontólogo, el paciente y la cédula quedan a la vista en la cabecera. Código en `src/components/lab-requests/`.

1. **Pedido.** Todo lo que vale para la solicitud entera.
   - Odontólogo: combo del maestro con su segmento, y alta en el momento si no existe.
   - Paciente: búsqueda por nombre, cédula o teléfono, alta en el momento y reutilización de la ficha existente si coincide.
   - Canal, sede, fecha requerida (vacía = plazo estándar), convenio y orden de CI de origen.
   - Al lado: adjuntos generales, links y notas internas.
2. **Trabajos.** Una pestaña por trabajo, que se puede duplicar o quitar; «Siguiente» las recorre antes de pasar a Revisar.
   - producto, con buscador y agrupado por familia, origen y cantidad;
   - especificaciones en cascada, piezas (si el producto las admite) e indicaciones;
   - al lado: archivos (con la lista de los que pide el producto y cuáles ya están), fecha de entrega y artículo propuesto, que se puede cambiar, con los componentes sugeridos.
3. **Revisar.** Lo que falta para validar (`lab_request_missing`), agrupado por Pedido y por trabajo —cada dato lleva a su campo—, y el resumen. Ofrece «Guardar y salir» o «Guardar y validar» (este último, solo si no falta nada).

Al derivar desde Clínica Imagen se abre en Trabajos, con el Pedido ya completo: odontólogo y paciente se muestran como datos de la orden. Al editar, se abre en Revisar.

### Catálogo del laboratorio (`/lab-catalog/*`: Familias, Productos, Especificaciones y Etapas)

Con `LAB_CATALOG_MANAGE`. Cuatro pantallas en el menú, después de un separador. Con cambios sin guardar, salir pregunta antes (`useLeaveGuard`):

- **Familias:** agregar, renombrar y desactivar. Agrupan los productos en el filtro y en el selector de la solicitud. Desde un producto se abren en un modal con «Administrar familias».
- **Productos:** tabla con los cuatro niveles, el tiempo por etapas y el plazo; filtros por familia, «Sin etapas», «Sin plazo» y «Revisar artículo». El detalle va en seis pestañas: Datos, Subproductos, Especificaciones, Etapas y plazo, Piezas y archivos, y Se factura como (§4.5). En Subproductos se elige en qué se diferencian (`is_subproduct`, por ejemplo Maxilar); en Especificaciones quedan solo las que se eligen en cada pedido. «Nuevo producto» abre un modal con esas mismas partes como pasos y uno final para revisar; no se guarda nada hasta «Crear producto».
- **Especificaciones:** nombre, unidad y opciones. Valen para todos los productos que las usan.
- **Etapas:** el recorrido del taller, numerado. Se arrastra para cambiar el orden, que se guarda al soltar; el nombre, el estado y las subetapas se editan en el detalle.

Los convenios y las reglas de la cascada (`visible_when`, `option_rules`) no se editan en la pantalla: se conservan al guardar y se cambian por migración.

### Permisos

| Código | Para qué |
| --- | --- |
| `LAB_REQUESTS_VIEW_MENU` | Ver la bandeja |
| `LAB_REQUESTS_CREATE` / `_UPDATE` | Cargar y editar |
| `LAB_REQUESTS_VALIDATE` | Validar la NP (titular y suplente de GAP-03) |
| `LAB_REQUESTS_ASSIGN` | Asignar a producción: crea las OT |
| `LAB_WORK_ORDERS_RESPONSIBLE` | Poder ser responsable de una OT |
| `LAB_WORK_ORDERS_VIEW_MENU` | Ver las OT y descargar sus archivos |
| `LAB_REQUESTS_CANCEL` | Cancelar |
| `LAB_CATALOG_MANAGE` | Administrar el catálogo |

Además, entradas en `src/config/nav.ts`, help ids y ficha de pantalla en `knowledge/` (es y en).

---

## 8. Backend

- **Migraciones**, en este orden:
  1. **Migración 194** (`194_20261210_lab-product-catalog.sql`): esquema del catálogo, `facturapp_classifications`, funciones de condición, `lab_resolve_articles`, `lab_catalog_tree`, triggers de validación, auditoría y el permiso `LAB_CATALOG_MANAGE`.
  2. **Migración 195** (`195_20261210_lab-product-dictionary-draft.sql`): **borrador** del diccionario, armado a partir de la planilla y de los artículos de Imagen Labs. El Lab lo valida en `docs/imagenlab-diccionario-borrador.xlsx`.
  3. **Migración 196** (`196_20261210_lab-requests.sql`): esquema de la NP, sus funciones y los permisos.
  4. **Migración 197** (`197_20261211_lab-referral.sql`): derivación desde la orden de estudio.
  5. **Migración 198** (`198_20261215_lab-work-orders.sql`): asignación a producción y OT (§6.1).
  6. **Migración 199** (`199_20261215_lab-work-orders-view.sql`): vista de las OT.
  7. **Migración 200** (`200_20261215_lab-work-orders-board.sql`): tramos de entrega del tablero de OT. No cambia el flujo de n8n.
  8. **Migración 201** (`201_20261215_lab-clarification-reason.sql`): detalle obligatorio con «Otro motivo».
  9. **Migración 202** (`202_20261215_lab-request-pipeline.sql`): Pipeline desde Clínica Imagen (§6.2).
  10. **Migración 209** (`209_20261223_lab-catalog-levels-stages.sql`): subproductos, etapas del taller, tiempos por producto y guardado del catálogo (§4.4). Va antes que el flujo «Lab Catalog» con `POST /lab-catalog/save`.
  11. **Migración 210** (`210_20261223_lab-subproduct-in-requests.sql`): las especificaciones y la entrega de un trabajo salen de su subproducto.
  12. **Migración 211** (`211_20261223_lab-referral-arch-thickness-cut.sql`): maxilar, grosor y corte desde la orden de estudio (§6.2) y maxilar del biomodelo.
  13. **Migración 212** (`212_20261223_lab-billing-rules.sql`): reglas de facturación editables (§4.5). Va antes que el frontend.
- **Funciones SQL:**
  - `lab_catalog_tree()`: familias → productos → especificaciones → opciones → reglas, para la cascada.
  - `lab_request_save(jsonb, actor)`: alta y edición; reescribe las líneas solo si cambiaron.
  - `lab_request_search(jsonb)` y `lab_request_detail(id)`.
  - `lab_request_missing(id)`.
  - `lab_request_change_status(id, status, reason, note, actor)`.
  - `lab_resolve_articles(item jsonb)`.
  - `lab_condition_matches(condition, line)`.
- **Workflows de n8n** «Lab Requests» y «Lab Catalog», generados por `scripts/n8n/generate-lab-workflows.mjs` (no se editan a mano; todavía sin subir a n8n). Los errores llevan `error_code` (`LAB_REQUEST_INCOMPLETE`, `LAB_REQUEST_INVALID_OPTION`, `LAB_REQUEST_INVALID_STATUS`…), con su texto en `ApiErrors.*` de todos los locales. Adjuntos: hasta 10 archivos de 100 MB por envío (STL, PLY, OBJ, DICOM, ZIP, PDF o imágenes); la pantalla tiene que avisar de los archivos vacíos, porque n8n los rechaza antes de llegar al flujo.
- **Adjuntos:** endpoints de subida, borrado y descarga con el subflujo «Attachements CRUD», igual que Lab Orders.

---

## 9. Preparado para FacturApp (fuera de esta tarea)

- **Artículos:** se vinculan por `service_catalog.external_id` (`facturapp:art:<id>`) y `code`. La importación los actualiza sin tocar las tablas del laboratorio.
- **Odontólogos y pacientes:** ya están vinculados por `users.external_dentist_id` y `users.external_id` (migraciones 190 y 191).
- **NP → pedido editable de FacturApp:** una línea por cada `lab_request_item_articles`, con `specifications_text` e indicaciones en la observación, como propone la v5. FacturApp emite e imputa; Invoke guarda las referencias.
- **Convenio y pagador por concepto (GAP-08):** se suman a la NP y a la línea cuando se cierre el acta.

---

## 10. Pruebas de aceptación

1. **Cascada.** Al elegir DOE se piden el maxilar y el tipo de oclusión. Al cambiar el maxilar, una opción que deja de ser compatible no se puede guardar, tampoco llamando a la API directamente.
2. **Completitud (GAP-01).** Dos NP del mismo producto: una completa se valida; a la otra le falta una especificación obligatoria y `lab_request_missing` indica la línea y el dato que falta.
3. **Varias líneas.** Una NP con DOE + contención + mordida constructiva conserva cada línea con sus especificaciones, indicaciones, archivos y artículo.
4. **Artículo.** El DOE con origen «reimpresión» propone PNMR2. Con el convenio SETIF propone el artículo SETIF. El operador lo cambia a mano y el cambio queda marcado como manual.
5. **Sede y canal.** Un pedido directo por WhatsApp (sede Laboratorio) y una derivación (sede de CI, canal `ci_referral`, con la orden de estudio vinculada) se filtran por separado en la bandeja.
6. **Fecha.** Sin fecha requerida, cada línea toma el plazo estándar de su producto. Con fecha requerida, la toman todas las líneas.
7. **Adjuntos.** Se suben un STL, un JPG y un PDF, y se agrega un link de Imagen Cloud. Todos quedan en la NP o en su línea.
8. **Aclaración.** Una NP pasa a aclaración con motivo, vuelve a recibida y después se valida. El historial muestra quién hizo cada paso y cuándo.

---

## 11. Decisiones

### Tomadas

| # | Decisión |
| --- | --- |
| D1 | Producto, especificación y artículo son tres conceptos separados. Familia, producto y especificaciones van en tablas propias del lab; el artículo es `service_catalog`. |
| D2 | Las familias son propias de Invoke. La familia y el grupo de FacturApp no se usan como catálogo. |
| D3 | Solo se vinculan a productos del lab los artículos del laboratorio. Los de la clínica son de la clínica, aunque se parezcan (09/12). |
| D4 | El artículo se propone por reglas (producto, origen, especificaciones, convenio, piezas) y se puede corregir en cada línea. |
| D5 | La NP se guarda incompleta y se valida solo si no falta nada. La validación vive en el servidor. |
| D6 | La primera entrega cubre la NP y el catálogo; la asignación y la creación de la OT se suman con la migración 198. Las etapas de la OT, el despacho, el cobro y la sincronización con FacturApp quedan afuera. |
| D7 | El subproducto se carga en el catálogo y hereda de su producto; la especificación se elige en cada pedido (23/12). |
| D8 | Las etapas del taller tienen tablas propias, y el tiempo por etapa se guarda aparte del plazo de entrega (23/12). |
| D9 | La orden de la app suma superior / inferior opcional en DOE, Diseño de sonrisa y Modelos de trabajo, aunque no esté en el formulario de la clínica (23/12). |
| D10 | Las repeticiones no se cobran, salvo que una regla lo diga. La falta de artículo avisa y no frena la validación (23/12). |

### Pendientes (con la propuesta que se usa mientras tanto)

| # | Pregunta | A quién | Propuesta |
| --- | --- | --- | --- |
| P1 | Bimaxilar: ¿una línea o dos? ¿Cómo cuenta para la OT? | Ventas y taller (GAP-00/03) | La opción «bimaxilar» del maxilar, en una sola línea y una sola OT |
| P2 | «Modelo de trabajo + mordida constructiva» | Ventas | Dos líneas, con un atajo para cargarlas juntas |
| P3 | ¿Los pilares, bases y estuches se cobran con el trabajo? | Lab | Sí, como componentes (`extra`) de la línea |
| P4 | ¿El escaneo que hace el lab (ES8, 2ESA) es una línea aparte? | Lab | Sí, como producto «Escaneo», porque puede tener otro pagador |
| P5 | Convenios: ¿dependen del odontólogo, del paciente o del pedido? | Administración (GAP-08) | Un campo de la NP que elige Ventas |
| P6 | Especificaciones y archivos obligatorios por producto | Taller (GAP-01) | Borrador para DOE, alineadores, contención, modelo de trabajo y DAM, a partir de L01.1 |
| P7 | Plazo estándar por producto | Producción | Los de la tabla de la v4 (DOE 72 h hábiles, etc.), editables |
| P8 | ¿Existe la sede «Laboratorio»? ¿Una sede que no agenda afecta al calendario? | Técnico | Resuelto: no se crea la sede; la NP lleva `received_at_lab`. |
| P9 | Tamaño máximo de un STL y cuándo se usa un link de Imagen Cloud | Lab y técnico | Subir el límite para STL; por encima de ese límite, link |
| P10 | Artículos del ramo Imagen con grupo «Imagen/Lab» (G1, GQM, modelos SETIF, escaneos ES5 y ES6): ¿son de la clínica o están mal clasificados? | Administración | Tratarlos como de la clínica (D3) hasta que se confirme |
| P11 | ¿Quién valida la NP y quién la asigna? ¿Hay suplentes? ¿Se puede liberar un trabajo completo si otro espera? | Ventas y producción (GAP-03) | Ventas valida (`LAB_REQUESTS_VALIDATE`), coordinación asigna (`LAB_REQUESTS_ASSIGN`) y el suplente recibe el mismo permiso. Se asigna la NP entera (§6.1). |
| P12 | Plazo de espera de una aclaración y aviso al odontólogo | Ventas (GAP-02) | Mostrar los días en espera, sin automatizar |
| P13 | DOE: ¿el tipo de oclusión es obligatorio? ¿Qué opciones tiene? ¿El maxilar es siempre obligatorio? | Taller | Como está hoy en el catálogo; grosor opcional |
| P14 | ¿Qué combinaciones de maxilar, grosor y corte no se pueden fabricar? | Taller | Ninguna restricción nueva |
| P15 | Contención: ¿se siguen ofreciendo 0,8 y 2 mm? | Taller | Sí |
| P16 | Alineadores: ¿el plan de tratamiento es un archivo o un dato? | Taller | Sin cambios |
| P17 | Plazos que no coinciden entre documentos: DOE (72 h o 5 días) y contención (24–48 h o más de 72 h) | Producción | 72 h hábiles y 48 h |
| P18 | ¿Qué plazo tienen los 28 productos que no lo tienen? | Producción | Sin plazo: la NP queda sin fecha si no se carga una |
| P19 | Contenciones y alineadores: ¿se cobran por maxilar o por placa? | Administración | Como está hoy en las reglas |
| P20 | ¿Qué artículo vale cuando hay dos para lo mismo (RedDentis DRBPS o DEERed, modelos de cráneo, plastia 2 o DL7)? | Administración | Lo elige quien carga el pedido |
| P19 | ¿Cuánto llevan Preparación, Control de calidad, Exportar y Para revisar? | Producción | Sin definir |
| P20 | ¿Qué etapas y tiempos llevan el protector bucal, la cirugía guiada, la guía ortognática y la guía externa? | Producción | Sin etapas |
| P21 | Cuando el tiempo es un rango, ¿se toma el máximo o el promedio? ¿Qué significa «22 prom. / 8 prom.»? | Producción | El máximo |
| P22 | Bimaxilar o varias unidades: ¿el tiempo es por trabajo o por unidad? | Producción | Por trabajo |
| P23 | Coronas que se hacen en varias etapas o visitas: ¿un trabajo o varios? | Taller | Un trabajo |
