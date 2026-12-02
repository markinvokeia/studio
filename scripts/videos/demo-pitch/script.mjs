/**
 * La demo del pitch (diapositiva 4): una consulta completa por voz, con la voz clonada de Mark.
 * Guion para leer y checklist antes de grabar: docs/voz-demo-pitch.md.
 *
 * Una sola paciente recorre el día: la cita que se crea en la agenda es la que se atiende en Mi
 * consultorio, se registra la sesión con los mismos servicios y se cobra desde la bandeja (el cobro
 * rápido de la sesión completada trae esos servicios). La cita es de HOY: la sesión solo se puede
 * completar el día de la cita. La paciente (ficticia) tiene una historia armada para la demo: su
 * último control dejó como plan «limpieza y restauración con resina en la 26», que es lo de hoy.
 *
 * Cada frase tiene `say` (lo que llega al reconocedor y se ve como subtítulo), `voice` si se
 * pronuncia distinto y `label` (el rótulo de la escena, abajo a la izquierda). Todas las frases se
 * probaron en la app real.
 *
 *   PROMO=demo-pitch ELEVENLABS_API_KEY=… ELEVENLABS_VOICE_ID=… node scripts/videos/promo-voice/gen-audio.mjs es
 *   PROMO=demo-pitch STRICT=1 node scripts/videos/promo-voice/record.mjs es   # toma con la duración de cada audio
 *   PROMO=demo-pitch node scripts/videos/promo-voice/make.mjs es              # video final
 */

/** La paciente de la demo (ficticia, con su historia en DEV). */
const PATIENT = process.env.DEMO_PATIENT ?? 'Florencia Ibarra';
/** El doctor de la sesión del e2e (e2e/.auth/user.json). */
const DOCTOR = process.env.DEMO_DOCTOR ?? 'Raidel Martínez';
/** La hora de la cita, como se dice: dentro de un hueco de Carrasco y sin otra cita ese día a esa hora. */
const TIME = process.env.DEMO_TIME ?? 'las dos y media de la tarde';
/** La misma hora en inglés: como la lee el reconocedor y como se dice. */
const TIME_EN = process.env.DEMO_TIME_EN ?? '2:30 pm';
const TIME_EN_VOICE = process.env.DEMO_TIME_EN_VOICE ?? 'two thirty p m';
/** El calendario del que se parte (fuera de cámara) y al que se cambia por voz. */
const FROM_CALENDAR = 'Consultorio Centro';

/** La voz: el clon de Mark (se pasa con ELEVENLABS_VOICE_ID; nunca se guarda acá). */
export const VOICES = { es: null, en: null };
/** Eleven v4, tono tranquilo: estable, sin énfasis y un poco más pausado. */
export const MODEL = 'eleven_v4';
export const VOICE_SETTINGS = { stability: 0.8, similarity_boost: 0.85, style: 0, speed: 0.95 };
/**
 * Cada frase se genera sola, sin la anterior ni la siguiente: con el texto de la siguiente la voz
 * cierra como si fuera a seguir hablando y suena cortada.
 */
export const CONTEXT = false;

export const LINES = {
  es: {
    // 1 · La agenda: desde otro calendario y en vista de mes (fuera de cámara, con slots de 10).
    calendar: { say: 'Cambia al calendario de Carrasco', label: 'Agenda: el calendario de Carrasco' },
    week: { say: 'Muéstramelo en vista semana', label: 'Vista de semana' },
    slots: { say: 'Pon los slots de 20 minutos', voice: 'Pon los slots de veinte minutos', label: 'Intervalos de 20 minutos' },
    // 2 · La cita con todos sus datos en una frase (DEV: «Limpieza y profilaxis» y «Restauración con resina»)
    create: { say: `Nueva cita para ${PATIENT} hoy a ${TIME} con el doctor ${DOCTOR} en el consultorio Carrasco, limpieza y restauración`, label: 'Nueva cita: paciente, hora, doctor, consultorio y servicios' },
    save: { say: 'Guárdala', label: 'Cita creada' },
    // Solo si la app avisa algo al guardar: si no, no se dice.
    yes: { say: 'Sí' },
    // 3 · Mi consultorio, en dos pasos («Selecciona la cita de…» con la hora: «la una» no la entiende como hora)
    go: { say: 'Ve a Mi consultorio', label: 'Mi consultorio' },
    pick: { say: `Selecciona la cita de ${TIME}`, label: 'La consulta del día' },
    // 4 · El agente clínico, con la historia de la paciente: resumen, antecedentes y lo de hoy
    summary: { say: 'Hazme un resumen, dime si hay algún antecedente a tener en cuenta y qué corresponde hacer en la sesión de hoy', label: 'Resumen, antecedentes y plan de hoy, en segundos' },
    // 5 · La sesión en dos pasos: se abre el formulario y se dicta con él abierto (cada parte con el nombre de su campo)
    session: { say: 'Registra la sesión clínica', label: 'Sesión clínica de la cita' },
    procedure: { say: 'Pon en procedimiento: le hicimos una limpieza y profilaxis completa, y una restauración con resina en la 26, cara oclusal', voice: 'Pon en procedimiento: le hicimos una limpieza y profilaxis completa, y una restauración con resina en la veintiséis, cara oclusal.', label: 'Dictado: lo que se hizo hoy (la IA detecta los servicios)' },
    plan: { say: 'Plan para la próxima sesión, una nueva limpieza en seis meses', label: 'Dictado: el plan para la próxima cita' },
    sessionSave: { say: 'Guárdala', label: 'Sesión registrada' },
    // 6 · El cobro, desde la bandeja (trae los servicios de la sesión)
    inbox: { say: 'Abre la bandeja', label: 'La sesión completada queda lista para cobrar' },
    bill: { say: 'Cobro rápido', label: 'Cobro rápido con los servicios de la sesión' },
    invoice: { say: 'Factura y cobra' },
    // Solo si el paciente tiene créditos a favor: el pago empieza preguntando si se usan.
    credits: { say: 'Omite los créditos y continúa con el cobro' },
    cash: { say: 'En efectivo' },
    charge: { say: 'Cobra', label: 'Cobro registrado' },
    // «Ciérralo» con el caso clínico abierto lo toma el agente («cerrar el caso»); «cierra la ventana» aprieta Cerrar.
    close: { say: 'Cierra la ventana', label: 'Consulta atendida y cobrada' },
  },
  en: {
    // Same flow in English (app in /en). DEV catalog is in Spanish: «cleaning» and «restoration» map to
    // «Limpieza y profilaxis» and «Restauración con resina». With the clinical case open, «Save it» goes
    // to the clinical agent: the session form is saved with «Save».
    calendar: { say: 'Switch to the Carrasco calendar', label: 'Schedule: the Carrasco calendar' },
    week: { say: 'Show it in week view', label: 'Week view' },
    slots: { say: 'Set the slots to 20 minutes', voice: 'Set the slots to twenty minutes', label: '20-minute slots' },
    create: { say: `New appointment for ${PATIENT} today at ${TIME_EN} with doctor ${DOCTOR}, cleaning and restoration`, voice: `New appointment for ${PATIENT} today at ${TIME_EN_VOICE} with doctor ${DOCTOR}, cleaning and restoration`, label: 'New appointment: patient, time, doctor and services' },
    save: { say: 'Save it', label: 'Appointment created' },
    yes: { say: 'Yes' },
    go: { say: 'Go to my workspace', label: 'My workspace' },
    pick: { say: `Select the appointment at ${TIME_EN}`, voice: `Select the appointment at ${TIME_EN_VOICE}`, label: "Today's visit" },
    summary: { say: "Give me a summary, tell me if there's any medical history to keep in mind, and what we should do in today's session", label: 'Summary, history and today’s plan, in seconds' },
    session: { say: 'Open a new clinical session', label: 'Clinical session for the visit' },
    procedure: { say: 'Put in procedure: we did a full cleaning and prophylaxis, and a resin restoration on tooth 26, occlusal surface', voice: 'Put in procedure: we did a full cleaning and prophylaxis, and a resin restoration on tooth twenty six, occlusal surface.', label: 'Dictation: what was done today (AI detects the services)' },
    plan: { say: 'Put in next session plan: a new cleaning in six months', label: 'Dictation: plan for the next visit' },
    sessionSave: { say: 'Save', label: 'Session recorded' },
    inbox: { say: 'Open the inbox', label: 'The completed session is ready to bill' },
    bill: { say: 'Quick billing', label: 'Quick billing with the session services' },
    invoice: { say: 'Invoice and collect' },
    credits: { say: 'Skip the credits and continue with the payment' },
    cash: { say: 'In cash' },
    charge: { say: 'Charge it', label: 'Payment recorded' },
    close: { say: 'Close the window', label: 'Visit completed and paid' },
  },
};

/** Sin portada; el cierre muestra cuánto llevó la consulta (make.mjs reemplaza {time}). */
export const TEXT = {
  es: { title: '', sub: '', end: 'Agenda, historia clínica y cobro', endSub: 'Una consulta completa en {time}. Sin teclado.', timer: 'Tiempo' },
  en: { title: '', sub: '', end: 'Schedule, clinical record and billing', endSub: 'A full visit in {time}. No keyboard.', timer: 'Time' },
};
export const TITLE_S = 0;
export const OUTRO_S = 3.2;
/** El cronómetro corre desde la primera frase hasta la última respuesta. */
export const TIMER = true;

/**
 * Cuánto se deja ver cada respuesta en el video (s), antes del pedido siguiente. Corto: mientras se
 * dice la frase siguiente la pantalla sigue mostrando el resultado.
 */
export const SHOW = {
  calendar: 0.7, week: 0.7, slots: 0.9, create: 1.5, save: 0.8, yes: 0.8, go: 0.6, pick: 0.8, summary: 5.5,
  session: 0.8, procedure: 1.0, plan: 1.0, sessionSave: 0.8, inbox: 0.8, bill: 1.0, invoice: 0.7, credits: 0.7, cash: 0.7, charge: 1.8, close: 1.8,
};
/** Una espera de la app más larga que `long` (s) se acorta: se ve su comienzo y su final. */
export const WAITS = { long: 2.0, head: 0.9, tail: 0.9 };
/** Lo que queda a la vista en la toma antes de pedir lo siguiente (ms): un poco más que SHOW. */
const HOLD = Object.fromEntries(Object.entries(SHOW).map(([k, s]) => [k, Math.round(s * 1000) + 400]));

const card = (page, re, timeout = 30_000) => page.waitForFunction((src) => new RegExp(src, 'i').test((document.querySelector('[data-voice-card]')?.innerText ?? '').replace(/\s+/g, ' ')), re.source, { timeout, polling: 150 });
const sessionTitle = /Crear Sesión|Nueva Sesión|Editar Sesión|Create Session|New Session|Edit Session/i;
/**
 * Lo dictado ya está en el campo y la IA terminó de detectar sus tratamientos (las etiquetas de la
 * cita ya vienen precargadas: no alcanza con verlas, hay que esperar el texto y el análisis).
 */
const ANALYZING = /Analizando tratamientos con IA|Analyzing treatments with AI/;
const dictated = async (page, re, titles) => {
  await page.waitForFunction((src) => [...document.querySelectorAll('[role="dialog"] textarea')].some((t) => new RegExp(src, 'i').test(t.value)), re.source, { timeout: 30_000, polling: 150 });
  await page.waitForFunction((src) => new RegExp(src).test(document.querySelector('[role="dialog"]')?.textContent ?? ''), ANALYZING.source, { timeout: 4_000, polling: 100 }).catch(() => undefined);
  await page.waitForFunction((src) => !new RegExp(src).test(document.querySelector('[role="dialog"]')?.textContent ?? ''), ANALYZING.source, { timeout: 30_000, polling: 200 });
  await page.locator(titles.map((t) => `[role="dialog"] [title="${t}"]`).join(', ')).first().waitFor({ timeout: 15_000 });
};

/** Lo que se espera ver después de cada frase (para no seguir antes de tiempo). */
const until = {
  calendar: (page) => card(page, /solo Carrasco|only Carrasco/),
  week: (page) => card(page, /vista de semana|week view/),
  slots: (page) => card(page, /slots de 20|20-minute slots|20 minutes/),
  create: (page) => card(page, /Revisá el formulario|Cuándo|guardo|Check the form|When /, 60_000),
  save: (page) => page.waitForFunction(() => !!document.querySelector('[role="alertdialog"]') || /guardad|saved/i.test(document.querySelector('[data-voice-card]')?.textContent ?? ''), null, { timeout: 20_000, polling: 150 }),
  yes: (page) => page.locator('[role="alertdialog"]').first().waitFor({ state: 'detached', timeout: 20_000 }),
  go: async (page) => { await page.waitForURL(/\/workspace/, { timeout: 30_000 }); await page.waitForTimeout(1500); },
  pick: (page) => card(page, new RegExp(`(Abr. la cita|Opened the).*${PATIENT}`)),
  // La respuesta del agente, no lo dicho ni «Le pregunto al agente…».
  summary: (page) => page.waitForFunction(() => {
    const text = (document.querySelector('[data-voice-card]')?.innerText ?? '').replace(/\s+/g, ' ');
    return text.length > 320 && !/Un momento|Le pregunto al agente|One moment|Asking the clinical agent/i.test(text);
  }, null, { timeout: 120_000, polling: 250 }),
  session: (page) => page.locator('[role="dialog"] h2', { hasText: sessionTitle }).first().waitFor({ timeout: 30_000 }),
  procedure: (page) => dictated(page, /le hicimos|we did/, ['Sesión actual', 'Current session']),
  plan: (page) => dictated(page, /nueva limpieza|new cleaning/, ['Próxima sesión', 'Next session']),
  sessionSave: (page) => page.locator('[role="dialog"] h2', { hasText: sessionTitle }).first().waitFor({ state: 'detached', timeout: 30_000 }),
  // La bandeja termina de entrar (se desliza desde la derecha).
  inbox: async (page) => { await page.locator('[role="dialog"]', { hasText: /Notificaciones|Notifications/ }).getByText(/Cobro Rápido|Quick Billing/i).first().waitFor({ timeout: 20_000 }); await page.waitForTimeout(900); },
  // La ventana del cobro con sus servicios (no la bandeja, que también dice «Cobro Rápido»).
  bill: async (page) => { await page.locator('[role="dialog"]', { hasText: /Moneda|Currency/ }).first().waitFor({ timeout: 20_000 }); await page.waitForTimeout(500); },
  invoice: async (page) => { await card(page, /vamos al pago|going to payment/); await page.waitForTimeout(1500); },
  credits: (page) => page.locator('[role="dialog"]').getByText(/Créditos disponibles|Available credits/).first().waitFor({ state: 'detached', timeout: 20_000 }),
  cash: (page) => card(page, /Pago: Efectivo|Payment: /),
  charge: (page) => page.locator('text=/Cobro registrado|Payment recorded/i').first().waitFor({ timeout: 45_000 }),
  close: (page) => page.locator('[role="dialog"]', { hasText: /Cobro registrado|Payment recorded/i }).first().waitFor({ state: 'detached', timeout: 20_000 }),
};

/**
 * Fuera de cámara: slots de 10 (para que se vea el cambio a 20), hoy, vista de mes y otro calendario.
 * Los slots van primero: guardar la configuración vuelve la agenda a su vista predeterminada (semana).
 */
const SETUP = {
  es: ['slots de 10 minutos', 'andá a hoy', 'vista mes', `solo la agenda ${FROM_CALENDAR}`],
  en: ['slots of 10 minutes', 'go to today', 'month view', `only the ${FROM_CALENDAR} calendar`],
};
/*
 * Los slots se guardan en la configuración del usuario: después de la toma se vuelven a 15 por la
 * API (por voz no: en Mi consultorio, con el caso abierto, esa frase la toma el agente clínico).
 */

async function run(ctx, { base, only }) {
  const L = LINES[ctx.locale];
  const { page } = ctx;
  await page.goto(`${base}/${ctx.locale}/appointments`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-help-id="rail.btn.voice"]').first().waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => !document.querySelector('main .animate-pulse, main .animate-spin'), null, { timeout: 30_000 }).catch(() => undefined);
  await ctx.wait(2500);
  // La bandeja (u otra ventana) que se abre sola al cargar: fuera de cámara se cierra.
  for (let i = 0; i < 3 && (await page.locator('[role="dialog"]').count()); i++) {
    await page.keyboard.press('Escape');
    await ctx.wait(600);
  }
  await ctx.micToggle();
  await ctx.listening();
  await ctx.wait(1200);
  for (const setup of SETUP[ctx.locale]) {
    await page.evaluate((t) => window.__voiceSay(t), setup);
    await ctx.wait(2800);
  }
  await ctx.micToggle();
  await ctx.wait(1500);
  await page.locator('[data-voice-card] button[aria-label]').last().click({ timeout: 1500 }).catch(() => undefined);
  await ctx.wait(1500);
  // En cámara: la pantalla quieta, el cursor va al botón Voz y lo prende.
  await ctx.start();
  await ctx.wait(1500);
  await ctx.micOn();
  await ctx.wait(1200);
  for (const [key, line] of Object.entries(L)) {
    if (only && !only.includes(key)) continue;
    // «Sí» solo si al guardar la cita apareció un aviso.
    if (key === 'yes' && !(await page.locator('[role="alertdialog"]').count())) continue;
    // «Omitir créditos» solo si el pago muestra los créditos disponibles.
    if (key === 'credits' && !(await page.locator('[role="dialog"]').getByText(/Créditos disponibles|Available credits/).count())) continue;
    await ctx.say(key, line.say, { waitFor: until[key] ? () => until[key](page) : undefined, hold: HOLD[key] ?? 1500, timeout: 45_000, label: line.label });
  }
  await page.evaluate(() => window.__label(''));
  await ctx.wait(800);
}

export const SCRIPT = { es: run, en: run };
