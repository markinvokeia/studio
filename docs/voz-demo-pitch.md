# Demo del pitch por voz: guion final

Video de la diapositiva 4 del pitch corto y respaldo de la demo en vivo: una consulta completa por voz (agenda, Mi consultorio, agente clínico, sesión y cobro), con la voz de Mark clonada en ElevenLabs («Mark Molina», modelo **Eleven v4**).

Tono **tranquilo y neutro**: se piden las acciones como a un asistente, sin muletillas ni énfasis (estabilidad 0,8, velocidad 0,95). Cada frase se genera **sola**: con el texto de la frase siguiente, la voz cerraba en suspenso y sonaba cortada. Todas las frases se probaron en la app real. Lo graba la máquina de la promo (`scripts/videos/promo-voice/`) con el guion [`scripts/videos/demo-pitch/script.mjs`](../scripts/videos/demo-pitch/script.mjs).

Videos (versión 4, 30/11/2026, una sola toma cada uno, sin portada, con cronómetro arriba a la izquierda y el tiempo total en el cierre):
- `videos/demo-pitch/out/invoke-voz-es-16x9.mp4`: 1:40; el cronómetro marca 1:30.
- `videos/demo-pitch/out/invoke-voz-en-16x9.mp4`: 1:35; el cronómetro marca 1:25.

El cronómetro mide el tiempo **del video**, desde la primera frase hasta que se cierra el cobro. Las esperas largas de la app se acortan (se ve su comienzo y su final), así que en la consulta real ese tramo lleva un poco más.

## La paciente

**Florencia Ibarra** (ficticia, 38 años, cédula 4.218.537-3), creada para la demo con una historia coherente, toda con el Dr. Raidel Martínez en Carrasco:
- **Antecedentes**:
  - hipertensión arterial (losartán 50 mg);
  - aspirina 100 mg;
  - alergia a la penicilina (urticaria);
  - bruxismo.
- **Visitas**:
  - 10/3: diagnóstico con odontograma.
  - 24/3: periodontograma inicial (periodontitis estadio II, grado A).
  - 14/4 y 28/4: raspado y alisado.
  - 19/5: resina en la 36.
  - 23/6: reevaluación con periodontograma.
  - 16/11: control con odontograma. La caries de la 26 avanzó; queda como plan para hoy «limpieza y profilaxis de mantenimiento y restauración con resina en la 26, cara oclusal».

Por eso, a la pregunta del paso 4, el agente clínico contesta con el resumen, los antecedentes a tener en cuenta y lo que corresponde hoy, que es justo lo que se dicta en la sesión.

## El guion

Fuera de cámara la agenda queda con slots de 10, en hoy, en vista de mes y en el Consultorio Centro. Los slots van primero, porque guardar la configuración devuelve la agenda a su vista predeterminada. La hora de la cita va en un hueco de Carrasco; puede ser una hora ya pasada.

| # | Escena | Lo que dice Mark (exacto) | Rótulo en pantalla |
| --- | --- | --- | --- |
| 1a | Agenda (en mes, en otro calendario) | «Cambia al calendario de Carrasco» | Agenda: el calendario de Carrasco |
| 1b | | «Muéstramelo en vista semana» | Vista de semana |
| 1c | | «Pon los slots de 20 minutos» | Intervalos de 20 minutos |
| 2a | La cita | «Nueva cita para Florencia Ibarra hoy a las dos y media de la tarde con el doctor Raidel Martínez en el consultorio Carrasco, limpieza y restauración» | Nueva cita: paciente, hora, doctor, consultorio y servicios |
| 2b | | «Guárdala» (y «Sí» solo si la app muestra un aviso) | Cita creada |
| 3a | Mi consultorio | «Ve a Mi consultorio» | Mi consultorio |
| 3b | | «Selecciona la cita de las dos y media de la tarde» | La consulta del día |
| 4 | Agente clínico | «Hazme un resumen, dime si hay algún antecedente a tener en cuenta y qué corresponde hacer en la sesión de hoy» | Resumen, antecedentes y plan de hoy, en segundos |
| 5a | Sesión (1.º paso) | «Registra la sesión clínica» | Sesión clínica de la cita |
| 5b | Sesión (con el formulario abierto) | «Pon en procedimiento: le hicimos una limpieza y profilaxis completa, y una restauración con resina en la 26, cara oclusal» | Dictado: lo que se hizo hoy (la IA detecta los servicios) |
| 5c | | «Plan para la próxima sesión, una nueva limpieza en seis meses» | Dictado: el plan para la próxima cita |
| 5d | | «Guárdala» | Sesión registrada |
| 6a | Cobro | «Abre la bandeja» | La sesión completada queda lista para cobrar |
| 6b | | «Cobro rápido» | Cobro rápido con los servicios de la sesión |
| 6c | | «Factura y cobra» | (sigue) |
| 6d | | «Omite los créditos y continúa con el cobro» (solo si el paciente tiene créditos; Florencia no tiene) | (sigue) |
| 6e | | «En efectivo» | (sigue) |
| 6f | | «Cobra» | Cobro registrado |
| 6g | | «Cierra la ventana» | Consulta atendida y cobrada |
| 7 | Cierre | (nada) | «Agenda, historia clínica y cobro · Una consulta completa en 1:30. Sin teclado.» + logo |

Lo que se aprendió en las pruebas:
- **Mi consultorio**:
  - «Selecciona la cita de la una…» lo toma el agente clínico, porque «la una» no se lee como hora. Con «las dos y media de la tarde» o «las 13» funciona.
  - Al entrar se abre sola la primera cita del día; hay que elegir la de la paciente.
- **El formulario de la sesión**:
  - Viene con las etiquetas de los servicios de la cita, así que la toma espera el texto dictado y que termine el análisis de la IA, no solo las etiquetas.
  - El dictado libre («le hicimos…») lo toma el agente clínico. Hay que nombrar el campo: «Pon en procedimiento: …» y «Plan para la próxima sesión, …».
- **Agenda**:
  - «Muévete al calendario…» se confunde con mover una cita; «Cambia al calendario de…» cambia de agenda.
  - Los slots no se restauran por voz al final: en Mi consultorio, con el caso abierto, esa frase la toma el agente. Se vuelven a 15 por la API.
- **Al cerrar**: con el caso clínico abierto, «Ciérralo» lo toma el agente («cerrar el caso»); «Cierra la ventana» aprieta Cerrar.
- **Para rehacer una toma**:
  - deshacer el pago y la factura;
  - borrar la sesión de hoy;
  - borrar la cita con **«Eliminar»** (estado `deleted`), no con «Cancelar», que la deja como «Cancelada» en Mi consultorio;
  - vaciar la bandeja.

## English version

Same flow with the app in English (`/en`), the same cloned voice speaking English and a calm tone. The clinical agent answers in English.

| # | What Mark says (exact) |
| --- | --- |
| 1 | «Switch to the Carrasco calendar» · «Show it in week view» · «Set the slots to 20 minutes» |
| 2 | «New appointment for Florencia Ibarra today at 2:30 pm with doctor Raidel Martínez, cleaning and restoration» · «Save it» |
| 3 | «Go to my workspace» · «Select the appointment at 2:30 pm» |
| 4 | «Give me a summary, tell me if there's any medical history to keep in mind, and what we should do in today's session» |
| 5 | «Open a new clinical session» · «Put in procedure: we did a full cleaning and prophylaxis, and a resin restoration on tooth 26, occlusal surface» · «Put in next session plan: a new cleaning in six months» · «Save» |
| 6 | «Open the inbox» · «Quick billing» · «Invoice and collect» · («Skip the credits and continue with the payment») · «In cash» · «Charge it» · «Close the window» |

Notes:
- The DEV catalog is in Spanish: «cleaning» and «restoration» find «Limpieza y profilaxis» and «Restauración con resina».
- With the clinical case open, these phrases go to the clinical agent: «Register the clinical session», «Next session plan, …», «What's the total?», and «Save it» in the session form. The phrases above are the ones that work.

## Antes de grabar

Nunca datos de pacientes reales. **Grabar guarda en DEV**: crea la cita, la sesión, la factura y el cobro de Florencia Ibarra (ficticia, creada para la demo).

- [ ] Que **Florencia no tenga otra sesión ni otra cita ese día**: si tiene una sesión, el agente clínico propone actualizar esa en vez de crear una nueva.
- [ ] La app en modo producción con la corrección del límite de servicios ([appointments/page.tsx](../src/app/%5Blocale%5D/appointments/page.tsx), 500 en vez de 100): `pnpm build && pnpm start -p 3000`.
- [x] En DEV ya están «Limpieza y profilaxis» (2800 UYU) y «Restauración con resina» (3900 UYU).
- [ ] La hora de la cita dentro de un hueco que muestre la agenda ese día.
- [ ] Una caja abierta (sin caja no se cobra en efectivo).
- [ ] La bandeja limpia («Limpiar todo»), para que «Cobro rápido» tome la sesión de la toma.

## Cómo se graba

Desde la raíz del repo; la clave y la voz van por variable de entorno, nunca al repo.

```bash
# Las voces (rehacer una: FORCE=1 ONLY=create)
PROMO=demo-pitch ELEVENLABS_API_KEY=… ELEVENLABS_VOICE_ID=Ukgfrwa1hWxnTNo6QnPY node scripts/videos/promo-voice/gen-audio.mjs es
# La toma (corta en el primer paso que falle y deja videos/demo-pitch/clips/voice-es-error.png).
# Después, los slots del usuario vuelven a 15 por la API.
PROMO=demo-pitch STRICT=1 node scripts/videos/promo-voice/record.mjs es
# El video → videos/demo-pitch/out/invoke-voz-es-16x9.mp4 (en inglés: los mismos tres pasos con `en`)
PROMO=demo-pitch node scripts/videos/promo-voice/make.mjs es
```

## Pendiente para la próxima iteración de la voz

- **Muletillas**: que el agente ignore las del comienzo y del medio en español e inglés («perfecto», «listo», «bien», «ahora», «y», «entonces», «vamos a…», «okay», «alright», «so», «now»…) y se quede con lo importante. Hoy, si una frase empieza con «perfecto» o «listo», no se entiende, salvo con un formulario abierto. Empezado en `git stash` («voz: muletillas al comienzo + aviso al guardar cita»): saca las del comienzo antes de buscar el comando y también del texto original. Falta: las del medio, más palabras y correr `pnpm test:voice`.
- **Aviso al guardar una cita**: si la app muestra un aviso («ya tiene otras citas, ¿darle esta nueva hora?»), la tarjeta dice hoy en rojo «No se guardó…». Debería mostrar la pregunta del aviso. También está en ese `stash`.
- **La sesión en el agente clínico**: con una sesión ya registrada ese día, el agente propone actualizarla aunque se hable desde otra cita. Debería usar la sesión de la cita elegida.
- **Ayuda de comandos de voz en cada página**: así como el asistente tiene «Guíame en esta página», que muestre también los comandos de voz que sirven en esa página, con **todos** los ejemplos posibles, en español o inglés según el idioma del usuario. La base ya existe: las frases probadas por pantalla en [voz-ejemplos/](voz-ejemplos/README.md) y el «¿qué puedo hacer acá?».
- **El tope de 100 servicios** en otras pantallas: Configuración › Servicios, pacientes, facturas, órdenes y servicios del usuario (la agenda ya carga hasta 500).
