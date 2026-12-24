# Análisis de la interfaz del visor

Fecha: 24/12/2026. Método: se grabó un recorrido de la pantalla con la paciente de ejemplo, se revisó cuadro por cuadro y se
midió cuánto había a la vista al abrir. Después se rehízo la pantalla y se repitieron el recorrido y la medición. Es una
revisión propia: **todavía no la probó ningún odontólogo**.

## El problema

La pantalla mostraba herramientas (capas, alineación, filtros, diez fechas, 32 botones de dientes) y no contestaba lo primero
que se pregunta quien atiende: **cómo está esta boca y qué hay que hacer**.

| Qué se veía | Por qué confundía |
|---|---|
| Abría en «Modelos 3D», con paneles a los dos lados | Lo primero era lo técnico, que se usa una vez por estudio |
| Dientes de colores al azar | El color no quería decir nada, pero parecía un diagnóstico |
| Ningún título ni leyenda sobre el 3D | No se sabía qué imagen era, de cuándo, ni qué significaba cada color |
| La misma información en la barra de dientes, la lista y el 3D | Tres lugares para elegir un diente y ninguno principal |
| Todas las capas prendidas | Conductos, sondas, marcas y números se tapaban entre sí |
| Fechas sueltas en fila | Una fecha sin decir qué se hizo ese día no ayuda a elegir |

## Las decisiones

1. **Primero la respuesta.** Abre en «Resumen»: «2 dientes urgentes y 5 por atender», la lista, y esos dientes en color.
2. **Pocos colores, con leyenda.** Rojo es urgente, ámbar es por atender, gris es ausente o prótesis. Cada vista explica los suyos abajo.
3. **Cada vista dice qué es.** Arriba: qué se mira y de qué fecha. Si es una fecha pasada, la barra se pone ámbar y ofrece volver a hoy.
4. **Un solo panel.** A la derecha está la lista; al elegir un diente, su ficha ocupa ese lugar.
5. **De lo general al detalle.** La ficha empieza por qué tiene el diente y el botón para registrar. El resto está plegado, con su dato clave a la vista.
6. **«Boca abierta».** Las dos arcadas a la vez, ubicadas como en el odontograma, para no tener que girar el modelo.
7. **Lo técnico, aparte.** Capas, encajar escaneos y separar dientes están en «Imágenes», en pasos plegados.
8. **Menos encima del diente.** De cerca se oculta la otra arcada, y si dos números se pisan queda el más urgente.

## Antes y después

Con la misma paciente, en una ventana de 1440 × 860. Controles visibles y palabras en pantalla:

| Vista | Controles antes | Controles ahora | Palabras antes | Palabras ahora |
|---|---|---|---|---|
| Al abrir | 78 | 27 | 1.773 | 149 |
| Odontograma | 86 | 27 | 294 | 183 |
| Periodontograma | 75 | 23 | 325 | 562 |

El periodontograma tiene más palabras porque ahora se ven las curvas completas de las dos arcadas, con sus números; antes había
que desplazarse.

## Qué falta saber

- **Probarlo con odontólogos.** Tres preguntas alcanzan para empezar: qué diente atenderías primero, qué le pasó al 46 desde
  marzo y dónde registrarías una caries. Lo que cueste contestar es lo próximo por corregir.
- **Orden de urgencia.** Sale de reglas sobre lo registrado y no lo validó un especialista.
- **Abreviaturas del odontograma** (EXO_IND, FUR·AM_EX): vienen del odontograma que ya usa la clínica. Cambiarlas ahí las cambia en toda la aplicación.
- **Tema oscuro:** el fondo del 3D queda claro.
