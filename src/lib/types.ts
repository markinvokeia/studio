

export type UserDetailMode = 'sales' | 'purchases';

export type IdentityDocumentType = 'cedula_uy' | 'cedula_ext' | 'pasaporte_uy' | 'pasaporte_ext' | 'dni' | 'nie';

export type User = {
  id: string;
  name: string;
  email: string;
  phone_number: string;
  is_active: boolean;
  avatar: string;
  internal_id?: string | number | null;
  identity_document?: string;
  identity_document_type?: IdentityDocumentType;
  birth_date?: string;
  color?: string;
  is_sales?: boolean;
  total_invoiced?: any;
  total_paid?: any;
  current_debt?: any;
  available_balance?: any;
  notes?: string;
  address?: string;
  alternative_phone?: string;
  bank_account?: string;
  mutual_society_id?: string | number;
  mutual_society_name?: string;
  is_dependent?: boolean;
  responsible_contact_id?: string;
  responsible_contact_name?: string;
  /** Teléfono del tutor (propio o alternativo); lo trae la búsqueda de `/users`. */
  responsible_phone_number?: string;
  /** La búsqueda lo encontró solo por los datos de su tutor, no por los suyos. */
  matched_by_responsible?: boolean;
  calendar_source_id?: string;
  /** Default doctor assigned to this patient. Nullable. */
  doctor_id?: string | null;
  doctor_name?: string;
  sex?: 'male' | 'female' | null;
  active_sede_id?: string | null;
};

/**
 * Código ISO 4217 de 3 letras (`USD`, `EUR`, `UYU`, …). Es lo que se guarda y
 * lo que viaja al backend. Deliberadamente `string` y no una unión cerrada: la
 * moneda es configurable por clínica, y un registro histórico puede venir en
 * cualquier moneda con la que se haya operado en el pasado. El conjunto que la
 * UI ofrece lo acotan `@/constants/currencies` y `useCurrencySettings()`.
 */
export type CurrencyCode = string;

export type CurrencyFinancialData = {
  total_paid: number;
  current_debt: number;
  account_status: number;
  total_invoiced: number;
  available_balance: number;
  total_credit_notes: number;
};

/** Datos financieros del paciente, indexados por código de moneda. */
export type UserFinancialData = Partial<Record<CurrencyCode, CurrencyFinancialData>>;

export type UserFinancial = {
  user_id: string;
  financial_data: UserFinancialData;
};

export type FinancialSummaryMovementMetadata = {
  label: string;
  notes: string | null;
  payment_type?: string;
  target_invoices?: string[];
  doc_no?: string;
  services?: string[];
  applied_to?: string[];
};

export type FinancialSummaryMovement = {
  amount: number;
  doc_no: string;
  user_id: string;
  currency: string;
  metadata: FinancialSummaryMovementMetadata;
  created_at: string;
  internal_id: number;
  document_type: 'invoice' | 'payment' | 'credit_note';
  running_balance: number;
};

export type FinancialSummaryByCurrency = {
  movements: FinancialSummaryMovement[];
  final_balance: number;
  initial_balance: number;
};

export type FinancialSummaryReport = {
  user_id: string;
  name: string;
  email: string;
  phone_number: string;
  identity_document: string;
  report_start_date: string | null;
  report_end_date: string | null;
  history_by_currency: Record<string, FinancialSummaryByCurrency>;
};

/** A single row in the interactive account-statement timeline (one currency). */
export type StatementEntry = {
  /** Stable key, e.g. `${currency}-${internal_id}`. */
  id: string;
  kind: 'invoice' | 'payment' | 'credit_note';
  /** ISO date of the movement (created_at). */
  date: string;
  docNo: string;
  /** Composed concept line (label — services — payment type — pays invoice X). */
  concept: string;
  notes?: string | null;
  /** Signed amount as in the movement (>0 invoice/debit = green, <0 payment = red). */
  amount: number;
  currency: string;
  runningBalance: number;
  // Invoice-only fields (populated by joining USER_INVOICES):
  /** Real invoice id, required to register a payment against it. */
  invoiceId?: string;
  /** Outstanding amount; >0 means the invoice is a collectable candidate. */
  pending?: number;
  paymentStatus?: string;
};

/** A selected unpaid-invoice line in the quick "Cobrar" (settle) flow. */
export type CobrarLineState = {
  invoiceId: string;
  docNo: string;
  currency: string;
  pending: number;
  /** Amount to collect for this line (≤ pending). */
  amount: number;
  /** Per-line payment-method override; falls back to the shared method. */
  methodId?: string;
};

export type UserPermission = {
  permission: string;
  action: string;
  resource: string;
  code: string;
};

export type UserRoleAndPermission = {
  role_name: string;
  role_description: string;
  permissions: UserPermission[];
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  internal_id?: string | null;
  is_active: boolean;
  roles_and_permissions: UserRoleAndPermission[];
};

export type PatientDischarge = {
  id: string;
  user_id: string;
  appointment_date: string;
  created_at?: string;
};

export type Debtor = {
  user_id: string;
  patient_name: string;
  email: string;
  identity_document: string;
  currency: CurrencyCode;
  pending_invoices_count: string;
  total_debt_amount: string;
};

export type Document = {
  id: string;
  name: string;
  mimeType?: string;
  hasThumbnail?: boolean;
  thumbnailLink?: string;
};

export type Role = {
  id: string;
  name: string;
  is_default?: boolean;
};

export type Permission = {
  id: string;
  name: string;
  action: string;
  resource: string;
  description?: string;
  // Extended fields for permission matrix
  module?: string;
  submenu?: string;
  permission_code?: string;
  permission_type?: string;
  casl_action?: string;
};

export type UserRole = {
  user_role_id: string;
  role_id: string;
  name: string;
  is_active: boolean;
  id: string; // Add id to satisfy User type when using in a mixed context
  email: string; // Add email for consistency
};


export type UserRoleAssignment = {
  role_id: string;
  is_active: boolean;
};

export type UserClinic = {
  user_id: string;
  clinic_id: string;
  start_date: string;
  position: string;
};

/** Cómo se expresa un descuento: porcentaje sobre la base, o importe fijo. */
export type DiscountMode = 'percent' | 'amount';

/** Dónde se aplica el descuento en un documento: por línea, o sobre el total. */
export type DiscountScope = 'line' | 'total';

/**
 * Campos de descuento de una línea (`quote_items`, `order_items`, `invoice_items`).
 *
 * Invariante: `total` es SIEMPRE el importe neto, ya descontado, porque el
 * backend recalcula el total del documento como `SUM(items.total)`. `gross_total`
 * guarda el bruto (`unit_price × quantity`) para poder imprimir la línea sin
 * descontar. Las filas anteriores a esta feature traen todo a `undefined`: hay
 * que leerlas como `gross_total ?? total` y sin descuento.
 */
export type LineDiscountFields = {
  gross_total?: number;
  discount_mode?: DiscountMode | null;
  discount_value?: number | null;
  discount_amount?: number | null;
};

/**
 * Campos de descuento de una cabecera (`quotes`, `orders`, `invoices`).
 * `discount_mode` y `discount_value` sólo se rellenan con `discount_scope: 'total'`;
 * con `'line'`, `discount_amount` es la suma de los descuentos de las líneas.
 */
export type DocumentDiscountFields = LineDiscountFields & {
  discount_scope?: DiscountScope | null;
};

export type Quote = {
  id: string;
  doc_no?: string;
  quote_doc_no?: string;
  user_id: string;
  doctor_id?: string;
  doctor_name?: string;
  sede_id?: string;
  sede_name?: string;
  total: number;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'pending' | 'confirmed';
  payment_status: 'unpaid' | 'paid' | 'partial' | 'partially_paid';
  billing_status: string;
  currency?: CurrencyCode;
  user_name?: string;
  userEmail?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  exchange_rate?: number;
  created_by?: string;
  updated_by?: string;
  amount_invoiced?: number;
  amount_pending_invoice?: number;
  amount_paid?: number;
  amount_pending_payment?: number;
  external_id?: string | number | null;
} & DocumentDiscountFields;

export type QuoteItem = {
  id: string;
  service_id: string;
  service_name: string;
  unit_price: number;
  quantity: number;
  total: number;
  tooth_number?: number;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
  updated_by?: string;
} & LineDiscountFields;

export type Order = {
  id: string;
  doc_no?: string;
  user_id: string;
  quote_id: string;
  quote_doc_no?: string;
  user_name?: string;
  currency?: CurrencyCode;
  status: 'pending' | 'processing' | 'completed' | 'cancelled';
  is_invoiced?: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
} & DocumentDiscountFields;

export type OrderItem = {
  id: string;
  service_id: string;
  service_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  tooth_number?: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  scheduled_date?: string;
  completed_date?: string;
  invoiced_date?: string;
  appointment_id?: string;
  quote_item_id?: string | number;
} & LineDiscountFields;

export type Invoice = {
  id: string;
  invoice_ref: string;
  doc_no?: string;
  order_id: string;
  order_doc_no?: string;
  quote_doc_no?: string;
  invoice_doc_no?: string;
  quote_id: string;
  user_name: string;
  userEmail?: string;
  user_id: string;
  doctor_id?: string;
  doctor_name?: string;
  sede_id?: string;
  sede_name?: string;
  total: number;
  currency?: CurrencyCode;
  notes?: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'booked';
  payment_status: 'unpaid' | 'paid' | 'partial' | 'partially_paid';
  paid_amount?: number;
  type?: string;
  invoice_id?: string | null;
  parent_id?: string;
  is_historical?: boolean;
  due_date?: string;
  external_id?: string | number | null;
  createdAt: string;
  updatedAt: string;
} & DocumentDiscountFields;

export type CreditNote = Invoice & {
  type: 'credit_note';
  parent_id?: string;
};

export interface DocPrintTemplate {
  id: string;
  clinic_id: string;
  template_type: 'quote' | 'invoice' | 'payment' | 'credit_note' | 'prepayment' | 'financial_summary' | 'ledger' | 'caja_apertura' | 'caja_cierre' | 'caja_sesion' | 'clinic_history' | 'study_order';
  template_html: string;
  is_active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceItem = {
  id: string;
  service_id: string;
  service_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  tooth_number?: number;
  quote_item_id?: string | number;
  step_id?: string;
  steps?: string;
} & LineDiscountFields;

export type Payment = {
  id: string;
  doc_no?: string;
  payment_doc_no?: string;
  order_id: string;
  order_doc_no?: string;
  invoice_doc_no?: string;
  invoice_id: string | null;
  quote_id: string | null;
  user_name: string;
  userEmail?: string;
  payment_date: string;
  amount_applied: number;
  source_amount: number;
  source_currency: CurrencyCode;
  exchange_rate?: number;
  payment_method_id?: string;
  payment_method: string;
  payment_method_code?: string;
  transaction_type: 'direct_payment' | 'credit_note_allocation' | 'payment_allocation';
  transaction_id: string | null;
  /** The `payments.id` behind this row. On an allocation, `transaction_id` is the allocation's own id. */
  source_payment_id?: string;
  reference_doc_id?: string;
  notes?: string;
  status: 'pending' | 'completed' | 'failed';
  is_historical?: boolean;
  external_id?: string | number | null;
  doctor_id?: string;
  doctor_name?: string;
  createdAt: string;
  updatedAt: string;
  amount: number;
  method: string;
  currency?: CurrencyCode;
  type: 'invoice' | 'credit_note' | null;
};

export type InvoiceAllocation = {
  allocation_id: number;
  doc_no?: string;
  origen_doc_no: string;
  origen_tipo: 'credit_note';
  destino_doc_no: string;
  destino_tipo: 'invoice';
  monto_asignado: string;
  moneda: string;
  tipo_cambio: string;
  monto_en_destino: string;
  fecha_asignacion: string;
};

export type PaymentAllocation = {
  allocation_id: number;
  doc_no?: string;
  pago_doc_no: string;
  medio_pago: string;
  moneda_pago: string;
  factura_doc_no: string;
  factura_tipo: 'invoice' | 'credit_note';
  moneda_factura: string;
  monto_desde_pago: string;
  moneda_allocation: string;
  tipo_cambio: string;
  monto_aplicado_a_factura: string;
  fecha_aplicacion: string;
};

export type PaymentMethod = {
  id: string;
  name: string;
  code: string;
  is_cash_equivalent: boolean;
  is_active: boolean;
}

export type ServiceType = 'single' | 'workflow';

export type TreatmentStep = {
  position: number;
  name: string;
  offset_days_from_prev: number;
  duration_minutes: number;
  notes?: string;
};

export type Service = {
  id: string;
  name: string;
  category: string;
  category_id?: string;
  category_name?: string;
  price: number;
  currency?: CurrencyCode;
  duration_minutes: number;
  description?: string;
  indications?: string;
  is_active: boolean;
  color?: string | null;
  is_sales?: boolean;
  service_type?: ServiceType;
  treatment_steps?: TreatmentStep[];
  /**
   * El paciente puede elegir este servicio al reservar desde el portal. Separa
   * el catálogo que la clínica brinda del subconjunto auto-agendable: una
   * cirugía existe como servicio pero no es algo que un paciente reserve solo.
   */
  bookable_online?: boolean;
  /** Trabajo de laboratorio: se puede pedir en una orden de laboratorio (script 167). */
  is_lab?: boolean;
  /** Categoría de laboratorio que hace este trabajo (opcional, script 170). */
  lab_category_id?: string | null;
  /** Última vez que se reemplazó la imagen. Se usa para invalidar la caché. */
  image_updated_at?: string | null;
};

export interface UserServicesEntry {
  user_id: string;
  services: Service[];
}

export type Clinic = {
  id: string;
  name: string;
  location: string;
  contact_email: string;
  phone_number: string;
  logo?: string;
  logo_base64?: string;
  /** Moneda de trabajo principal. Es la que usa toda la UI por defecto. */
  currency?: CurrencyCode;
  /**
   * Segunda moneda opcional en la que la clínica también acepta operar.
   * Configurada ⇒ los formularios ofrecen ambas y aparece el tipo de cambio.
   * Vacía ⇒ la clínica opera en moneda única.
   */
  secondary_currency?: CurrencyCode | null;
  // New fields from API response
  address?: string;
  phone?: string;
  email?: string;
  is_active?: boolean;
  created_at?: string;
  logo_filename?: string;
  logo_mimetype?: string;
  drive_file_id?: string;
  web_view_link?: string;
  thumbnail_link?: string;
  rut?: string;
};

export type ClinicSchedule = {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  sede_id?: string;
};

export type ClinicExceptionRecurrence = 'once' | 'weekly' | 'biweekly' | 'monthly';

export type ClinicException = {
  id: string;
  /** Primera de `dates` cuando recurrence es 'once'; fecha de inicio de la
   *  recurrencia para 'weekly' | 'biweekly' | 'monthly'. */
  date: string;
  is_open: boolean;
  start_time?: string;
  end_time?: string;
  notes: string;
  /** Sede a la que aplica. Vacío/undefined = aplica a todas las sedes. */
  sede_id?: string;
  /** Nombre de la sede, cuando la API lo devuelve resuelto. */
  sede_name?: string;
  /** Patrón de repetición. 'once' (default) = fechas sueltas (`dates`). */
  recurrence?: ClinicExceptionRecurrence;
  /** Fechas `yyyy-MM-dd` para 'once', ordenadas. */
  dates?: string[];
  /** Días ISO para 'weekly' | 'biweekly' (1=lunes..7=domingo), ordenados. */
  days_of_week?: number[];
  /** Días del mes para 'monthly' (1-31), ordenados. */
  days_of_month?: number[];
  /** Requerido para 'biweekly': la paridad se cuenta desde el lunes de esta semana. */
  biweekly_reference_date?: string;
  /** Fin de la recurrencia (inclusive). Vacío/undefined = indefinida. */
  end_date?: string;
};

export type Conversation = {
  id: string;
  subject: string;
  user_id: string;
  channel_id: string;
  status: 'open' | 'closed' | 'pending';
};

export type CommunicationChannel = {
  id: string;
  name: string;
  channel_type: 'email' | 'sms' | 'chat';
  is_active: boolean;
};

export type SystemConfiguration = {
  id: string;
  key: string;
  value: string;
  data_type: 'string' | 'number' | 'boolean' | 'json';
  updated_by: string;
  description?: string;
  is_public?: boolean;
};

/** `system_configurations.google_calendar_sync_mode`: dirección de la sincronización con Google Calendar. */
export type GoogleCalendarSyncMode = 'none' | 'from_google' | 'to_google' | 'both';

/**
 * Ajustes de automatización que se editan en Preferencias de Clínica pero viven
 * en `system_configurations` (los leen los flujos de n8n).
 */
export interface ClinicAutomationSettings {
  alert_email_auto_send_enabled: boolean;
  google_calendar_sync_mode: GoogleCalendarSyncMode;
  /** `help_mascot_visible`: la mascota del asistente se ve en pantalla (por defecto sí). */
  help_mascot_visible: boolean;
  /** `appointment_schedule_export` (json): formato del Excel de la agenda (por defecto básico). */
  appointment_schedule_export: ScheduleExportSettings;
}

/**
 * Formato de "Exportar agenda a Excel".
 * - `basic`: un calendario; Horario · Nombre · Teléfono, con una fila de fecha antes de cada día.
 * - `extended`: varios calendarios/sedes, con las columnas elegidas y filtros.
 */
export type ScheduleExportMode = 'basic' | 'extended';

/** Columnas que puede llevar el Excel extendido (todas salen de `/users_appointments`). */
export type ScheduleExportColumn =
  | 'sede'
  | 'calendar'
  | 'date'
  | 'time'
  | 'end_time'
  | 'patient_name'
  | 'phone'
  | 'email'
  | 'doctor'
  | 'service'
  | 'status'
  | 'notes';

/** `system_configurations.appointment_schedule_export` (json). */
export interface ScheduleExportSettings {
  mode: ScheduleExportMode;
  /** Extendido: una hoja por sede (la columna Sede se omite, la dice el nombre de la hoja). */
  split_by_sede: boolean;
  /** Extendido: columnas en el orden en que salen. Nunca vacío. */
  columns: ScheduleExportColumn[];
}

export type AuditLog = {
  id: string;
  changed_at: string;
  changed_by: string;
  changed_by_name?: string;
  table_name: string;
  record_id: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  old_value: any;
  new_value: any;
};

export type AccessLog = {
  id: string;
  user_id: string;
  timestamp: string;
  action: 'login' | 'logout' | 'failed_login';
  success: boolean;
  ip_address: string;
  channel?: string;
  details?: string;
};

export type ErrorLog = {
  id: string;
  created_at: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  user_id?: string;
  channel?: string;
};

export type MedicalEvent = {
  id: string;
  date: string;
  title: string;
  doctor: string;
  summary: string;
  details: string;
  eventType: 'appointment' | 'procedure' | 'test' | 'prescription' | 'note';
};

export type Message = {
  id: string;
  user_id: string;
  content: string;
  timestamp: string;
  sender: 'user' | 'system';
  channel?: string;
};

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'arrived'
  | 'arrived_late'
  | 'in_progress'
  | 'completed'
  | 'attended_late'
  | 'no_show'
  | 'cancelled'
  | 'pending';

export type CancellationReason =
  | 'late'
  | 'in_time'
  | 'no_notice'
  | 'by_doctor'
  | 'by_clinic'
  | 'other'
  | 'reschedule';

/**
 * Nivel de la cadena `etiqueta de la cita > servicio > doctor > consultorio` del
 * que salió el `color` de una cita. `appointment` y `service` son colores que
 * alguien le asignó a esa cita; `doctor` y `calendar` son herencia.
 */
export type AppointmentColorSource = 'appointment' | 'service' | 'doctor' | 'calendar' | 'none';

/**
 * Niveles heredables de la cadena de color de una cita (Configuración → Colores
 * de calendario → Origen del color). El color propio de la cita no se
 * configura: es una elección explícita del usuario y siempre gana.
 */
export type InheritedColorLevel = 'service' | 'doctor' | 'calendar';
export type CalendarColorSources = Record<InheritedColorLevel, boolean>;

/**
 * Cuánto refleja la vista del calendario el color del calendario que se está
 * viendo, para distinguir de un vistazo entre sedes (un calendario por sede).
 * off = nada, subtle = franja superior, strong = marco + etiqueta, full = toda la
 * vista teñida (marco, panel de agendas, encabezado y grilla; solo la barra de
 * navegación queda con el tema normal).
 */
export type CalendarViewHighlight = 'off' | 'subtle' | 'strong' | 'full';

/** Lo que se configura por alcance en Colores de calendario → Origen del color. */
export type CalendarColorSettings = CalendarColorSources & {
  highlight: CalendarViewHighlight;
};

// ── Órdenes de laboratorio ─────────────────────────────────────────────────────

/** initial: exactamente una activa (ahí entra toda orden nueva) · final: al menos una (ya no está pendiente). */
export type LabStageKind = 'initial' | 'intermediate' | 'final';

/**
 * Disparador de una alerta de etapa: al entrar a la etapa o por atraso ('dwell': más de
 * overdue_days o, en la etapa donde se fijó la fecha de entrega, pasada esa fecha). 'due' ya no se
 * configura (script 177): queda como texto del aviso de atraso por la fecha de entrega.
 */
export type LabStageAlertTrigger = 'enter' | 'dwell' | 'due';

/** Alerta de una etapa (tabla `lab_stage_alerts`, script 150). */
export interface LabStageAlertConfig {
  /** Permanencia y entrega vencida: repetir cada N días mientras siga igual. null = una sola vez. */
  repeat_every_days: number | null;
  recipient_role_ids: number[];
  recipient_user_ids: string[];
  notify_order_doctor: boolean;
  notify_order_creator: boolean;
  channel_in_app: boolean;
  channel_email: boolean;
  channel_whatsapp: boolean;
  /** Plantilla EMAIL; sin ella se manda un texto por defecto. */
  email_template_id: number | null;
  /** Plantilla WHATSAPP aprobada en Meta/YCloud (obligatoria para el canal). */
  whatsapp_template_id: number | null;
}

export interface LabStageAlerts {
  enter: LabStageAlertConfig | null;
  /** Atraso: días en la etapa o, en la etapa donde se fijó la fecha de entrega, esa fecha (script 177). */
  dwell: LabStageAlertConfig | null;
}

/** Etapa del circuito de laboratorio (tabla `lab_stages`, Configuración → Etapas de laboratorio). */
export interface LabStage {
  id: number;
  /** Lo escribe la clínica: no se traduce. */
  name: string;
  color: string;
  sort_order: number;
  kind: LabStageKind;
  /** Días en la etapa a partir de los cuales la orden está atrasada. null = sin umbral (siempre null en finales). */
  overdue_days: number | null;
  is_active: boolean;
  /** Órdenes que están hoy en esta etapa. */
  orders_count: number;
  /** Tiene órdenes o aparece en el historial: no se puede borrar, solo desactivar. */
  in_use: boolean;
  alerts: LabStageAlerts;
}

/** Una etapa tal como se manda a guardar (POST /lab-stages/save), en el orden de la pantalla. */
export interface LabStageSaveItem {
  /** null = etapa nueva. */
  id: number | null;
  name: string;
  color: string;
  kind: LabStageKind;
  overdue_days: number | null;
  is_active: boolean;
  /** Al desactivar una etapa con órdenes: etapa activa a la que pasan. */
  move_orders_to?: number | null;
  /** Alertas de la etapa (se reemplazan las tres). */
  alerts: LabStageAlerts;
}

/** Un servicio (trabajo de laboratorio) de la orden (lab_order_items, script 167). */
export interface LabOrderItem {
  id: number;
  service_id: number;
  /** Nombre del servicio al guardar la orden. */
  service_name: string;
  quantity: number;
  /** Piezas dentales (FDI) de este servicio. */
  teeth: number[];
  notes: string | null;
  /** Categoría de laboratorio del servicio (script 170). */
  lab_category_id: string | null;
}

/** Orden de laboratorio tal como la devuelve v_lab_orders (scripts 148 y 167). */
export interface LabOrder {
  id: number;
  patient_id: string;
  patient_name: string;
  doctor_id: string | null;
  doctor_name: string | null;
  /** Proveedor que hace el trabajo. */
  laboratory_id: string | null;
  laboratory_name: string | null;
  /** Descripción libre. Opcional si la orden tiene servicios. */
  work_description: string | null;
  /** Servicios de laboratorio de la orden. */
  items: LabOrderItem[];
  /** Texto corto del trabajo: los servicios ("Corona ×2, Férula") o, sin ellos, la descripción. */
  work_summary: string | null;
  /** Piezas dentales (FDI). Con servicios, la unión de las de cada uno. */
  teeth: number[];
  /** Fecha de entrega prometida ('YYYY-MM-DD'). Es el plazo de la etapa en la que se fijó (due_stage_id). */
  due_date: string | null;
  /** Etapa en la que se fijó la fecha de entrega (script 177). */
  due_stage_id: number | null;
  /** La orden está en esa etapa: el atraso es la fecha de entrega y no los días de la etapa. */
  due_applies: boolean;
  notes: string | null;
  current_stage_id: number;
  stage_name: string;
  stage_color: string;
  stage_kind: LabStageKind;
  stage_overdue_days: number | null;
  /** ISO UTC. */
  stage_entered_at: string;
  days_in_stage: number;
  /** La etapa actual no es final. */
  is_pending: boolean;
  /** Atrasada: is_stage_overdue o is_past_due. Nunca en etapa final. */
  is_overdue: boolean;
  /** Lleva más de stage_overdue_days en la etapa (fuera de la etapa de la fecha de entrega). */
  is_stage_overdue: boolean;
  /** La fecha de entrega ya pasó (desde el día siguiente) y la orden sigue en la etapa donde se fijó. */
  is_past_due: boolean;
  /** Días desde la fecha de entrega cuando is_past_due; 0 si no. */
  days_past_due: number;
  /** ISO UTC. */
  created_at: string;
  created_by: string | null;
  created_by_name: string | null;
  /** Categorías de laboratorio de los servicios de la orden (script 170). */
  lab_category_ids: string[];
  /** Urgente: mientras está pendiente sale primero en la lista, el tablero y la ficha (script 173). */
  is_urgent: boolean;
  /** Archivos adjuntos (fotos, PDF, escaneos) de la orden (script 173). */
  attachments_count: number;
}

/** Adjunto de una orden (tabla `attachments`, source_name 'lab_order', script 173). */
export interface LabOrderAttachment {
  id: number;
  file_name: string;
  mime_type: string | null;
  /** Vista en Google Drive (se abre con permisos de la cuenta de la clínica). */
  web_view_link: string | null;
  thumbnail_link: string | null;
  /** ISO UTC. */
  created_at: string;
}

/** Categoría de laboratorio: un grupo de proveedores marcado como tal (script 170). */
export interface LabCategory {
  id: string;
  name: string;
  description: string | null;
  laboratories_count: number;
}

/** Laboratorio: proveedor que pertenece a alguna categoría de laboratorio. */
export interface Laboratory {
  id: string;
  name: string;
  phone_number: string | null;
  email: string | null;
  categories: { id: string; name: string }[];
}

export interface LabOrderHistoryEntry {
  id: number;
  /** null = alta de la orden. */
  from_stage_id: number | null;
  from_stage_name: string | null;
  from_stage_color: string | null;
  to_stage_id: number;
  to_stage_name: string;
  to_stage_color: string;
  changed_by: string | null;
  changed_by_name: string | null;
  /** ISO UTC. Cuándo se registró el movimiento. */
  changed_at: string;
  /**
   * ISO UTC. Cuándo pasó (script 176): igual a `changed_at` salvo que se registrara después
   * ("se envió ayer"). Sin el script, el servicio lo completa con `changed_at`.
   */
  effective_at: string;
  /** 'stage_deactivated' cuando la movió la configuración de etapas. */
  note: string | null;
}

/** Un servicio tal como quedó en la auditoría (lista completa antes y después de un guardado). */
export interface LabOrderChangeItem {
  service_name: string;
  quantity: number;
  teeth: number[];
  notes: string | null;
}

/**
 * Un dato cambiado en una edición. `field` es la columna de lab_orders ('laboratory_id',
 * 'due_date', 'is_urgent', …) o 'items'. Doctor, laboratorio y paciente llegan con el nombre;
 * 'items' llega como LabOrderChangeItem[].
 */
export interface LabOrderChangeField {
  field: string;
  old: unknown;
  new: unknown;
}

/** Una edición de la orden: lo que cambió en un mismo guardado (audit_log, script 175). */
export interface LabOrderChange {
  id: number;
  /** ISO UTC. Igual al de un movimiento de etapa si se guardó en ese movimiento. */
  changed_at: string;
  changed_by: string | null;
  changed_by_name: string | null;
  fields: LabOrderChangeField[];
}

/** Laboratorio asignado, con sus datos de contacto (ficha del proveedor). Solo en el detalle (script 172). */
export interface LabOrderLaboratoryInfo extends Laboratory {
  alternative_phone: string | null;
  address: string | null;
  rut: string | null;
}

export interface LabOrderDetail extends LabOrder {
  history: LabOrderHistoryEntry[];
  /** Ediciones de la orden y sus servicios, de la más nueva a la más vieja. Vacío sin el script 175. */
  changes: LabOrderChange[];
  /** null sin laboratorio, o si el backend todavía no tiene el script 172 (solo se ve el nombre). */
  laboratory: LabOrderLaboratoryInfo | null;
  /** Adjuntos de la orden, del más viejo al más nuevo (script 173). */
  attachments: LabOrderAttachment[];
}

export type LabOrderSort = 'created_desc' | 'created_asc' | 'days_desc' | 'days_asc';

/** Filtros de POST /lab-orders/search. */
export interface LabOrderFilters {
  stage_ids?: number[];
  laboratory_id?: string;
  doctor_id?: string;
  patient_id?: string;
  /** Órdenes que incluyen este servicio. */
  service_id?: number;
  search?: string;
  /** 'YYYY-MM-DD', inclusive (fecha de alta). */
  date_from?: string;
  date_to?: string;
  /** Default true: solo órdenes que no están en etapa final. Se ignora si se filtra por etapa. */
  pending_only?: boolean;
  overdue_only?: boolean;
  /** 'YYYY-MM-DD', inclusive: solo pendientes con entrega en ese rango (script 171). */
  due_from?: string;
  due_to?: string;
  /** Solo pendientes sin laboratorio (script 171). */
  without_laboratory?: boolean;
  /** Solo urgentes pendientes (script 173). */
  urgent_only?: boolean;
  /** Solo las que entraron a su etapa actual en los últimos N días ("Cargar más" de una columna final). */
  entered_within_days?: number;
  sort?: LabOrderSort;
  limit?: number;
  offset?: number;
}

/** Filtros de POST /lab-orders/board. */
export interface LabOrderBoardFilters {
  search?: string;
  laboratory_id?: string;
  doctor_id?: string;
  service_id?: number;
  overdue_only?: boolean;
  /** 'YYYY-MM-DD', inclusive: solo pendientes con entrega en ese rango (script 171). */
  due_from?: string;
  due_to?: string;
  /** Solo pendientes sin laboratorio (script 171). */
  without_laboratory?: boolean;
  /** Solo urgentes pendientes (script 173). */
  urgent_only?: boolean;
  /** Tarjetas por columna (default 30). */
  per_column?: number;
  /** Las columnas finales muestran solo lo que llegó en los últimos N días (default 30). */
  final_days?: number;
}

/** Una columna del tablero: la etapa (activa) con su total y las primeras tarjetas. */
export interface LabOrderBoardColumn {
  stage_id: number;
  total: number;
  items: LabOrder[];
}

/** Alta (sin id) o edición. La etapa no se cambia acá: ver changeLabOrderStage. */
export interface LabOrderSavePayload {
  id?: number;
  patient_id: string;
  doctor_id: string | null;
  laboratory_id: string | null;
  work_description: string | null;
  /** Piezas de la orden. Con servicios las calcula el backend (unión de las de cada servicio). */
  teeth: number[];
  /**
   * Solo en la edición de una orden ya enviada (script 172): sin la clave, el backend deja la
   * guardada. En el alta se ignora: la fecha se fija al enviar (changeLabOrderStage).
   */
  due_date?: string | null;
  notes: string | null;
  /** Urgente (script 173). En la edición, sin la clave queda como estaba. */
  is_urgent?: boolean;
  /** Reemplaza los servicios de la orden. */
  items: LabOrderItemInput[];
}

export interface LabOrderItemInput {
  service_id: number;
  quantity: number;
  teeth: number[];
  notes: string | null;
}

/** Códigos de error de las funciones de órdenes (script 148). */
export type LabOrdersErrorCode =
  | 'NO_INITIAL_STAGE' | 'NOT_FOUND' | 'MISSING_PATIENT' | 'MISSING_WORK' | 'INVALID_TEETH'
  | 'INVALID_STAGE' | 'STAGE_CONFLICT' | 'INVALID_SERVICE' | 'INVALID_QUANTITY'
  | 'LABORATORY_REQUIRED' | 'INVALID_LABORATORY' | 'DUE_DATE_REQUIRED' | 'INVALID_DUE_DATE'
  | 'INVALID_EFFECTIVE_DATE' | 'EFFECTIVE_DATE_BEFORE_STAGE'
  | 'NO_FILES' | 'TOO_MANY_FILES' | 'INVALID_FILE_TYPE' | 'FILE_TOO_LARGE' | 'UPLOAD_FAILED' | 'DELETE_FAILED'
  | 'UNKNOWN';

/** Códigos de error de lab_stages_save (script 147). */
export type LabStagesSaveErrorCode =
  | 'NO_INITIAL' | 'MANY_INITIAL' | 'NO_FINAL' | 'EMPTY_NAME' | 'DUPLICATE_NAME' | 'INVALID_KIND'
  | 'INVALID_OVERDUE' | 'INITIAL_INACTIVE' | 'UNKNOWN_STAGE' | 'STAGE_IN_USE' | 'STAGE_HAS_ORDERS'
  | 'INVALID_MOVE_TARGET' | 'DWELL_WITHOUT_THRESHOLD' | 'NO_RECIPIENTS' | 'NO_CHANNEL'
  | 'WHATSAPP_TEMPLATE_REQUIRED' | 'UNKNOWN';

/** `calendar_id: null` es la configuración general de la clínica. */
export type CalendarColorSourceRow = CalendarColorSettings & {
  calendar_id: string | null;
};

/**
 * Matriz de colores de estado configurable por cliente (Configuración → Colores
 * de calendario). `calendarMode` gobierna cuándo el estado pinta la card del
 * calendario; `badgeStyle` gobierna el resto de la app (badges, chips, notifs).
 */
export type StatusCalendarMode = 'always' | 'preference' | 'never';
export type StatusBadgeStyle = 'solid' | 'soft' | 'outline';

export type AppointmentStatusDisplay = {
  color: string;
  calendarMode: StatusCalendarMode;
  badgeStyle: StatusBadgeStyle;
};

export type AppointmentStatusDisplayMatrix = Record<AppointmentStatus, AppointmentStatusDisplay>;

export type CalendarStatusDisplayRow = AppointmentStatusDisplay & {
  calendar_id: string | null;
  status: AppointmentStatus;
};

/**
 * Contacto del responsable/tutor del paciente (`users.responsible_contact_id`).
 * Lo trae el backend como sub-json sólo cuando el paciente tiene responsable.
 */
export type ResponsibleContact = {
  id: string;
  name: string;
  email?: string | null;
  phone_number?: string | null;
  address?: string | null;
};

/** Paciente a cargo de un tutor, tal como lo lista `/users/dependents`. */
export interface PatientDependent {
  id: string;
  name: string;
  email?: string | null;
  phone_number?: string | null;
  identity_document?: string | null;
  identity_document_type?: string | null;
  birth_date?: string | null;
  is_active: boolean;
  /** Sin teléfono propio: alertas y recordatorios le escriben al tutor. */
  uses_responsible_phone: boolean;
}

// ── Ambiente de prueba del agente de WhatsApp (script 207, workflow "WhatsApp Agent Sandbox") ──

/** patient = lo que escribe el usuario como paciente; bot = el agente; system = el agente falló. */
export type WhatsappSandboxSender = 'patient' | 'bot' | 'system';

/** Una herramienta que llamó el agente para responder. `output` viene recortado. */
export interface WhatsappSandboxStep {
  tool: string;
  input: unknown;
  output: string;
}

/** Archivo que se le mandó al agente en la prueba (el original queda guardado con la orden). */
export interface WhatsappSandboxAttachment {
  name: string;
  mime: string;
  size: number;
}

export interface WhatsappSandboxMessage {
  id: number;
  sender: WhatsappSandboxSender;
  text: string;
  attachments: WhatsappSandboxAttachment[];
  steps: WhatsappSandboxStep[];
  error: string | null;
  /** Instante UTC (ISO con Z). */
  created_at: string;
}

export type WhatsappSandboxWarningCode =
  | 'no_phone'
  | 'shared_phone'
  | 'resolves_to_other'
  | 'number_registered'
  | 'inactive_patient';

export interface WhatsappSandboxWarning {
  code: WhatsappSandboxWarningCode;
  count?: number;
  name?: string;
}

export interface WhatsappSandboxSession {
  id: string;
  /** null = número sin registrar. */
  patient_id: string | null;
  patient_name: string | null;
  /** Celular con el que el agente identifica al remitente; null = se lo identifica por la ficha. */
  phone: string | null;
  identity_mode: 'phone' | 'patient';
  /** El agente derivó a una persona en esta sesión. */
  agent_paused: boolean;
  warnings: WhatsappSandboxWarning[];
  created_at: string;
}

/** Config sin guardar que se prueba: pisa la de system_configurations solo en la sesión. */
export interface WhatsappSandboxConfigOverride {
  whatsapp_agent_hide_prices: { enabled: boolean; reply: string };
  whatsapp_agent_features: Record<string, string>;
  whatsapp_agent_instructions: { do: string; dont: string };
  /** Servicio con el que agenda el agente; null = el llamado "Consulta general". */
  whatsapp_agent_booking_service: { service_id: string | null };
}

export type Appointment = {
  id: string; // appointmentId in backend
  patientId: string;
  patientName: string;
  patientEmail?: string;
  patientPhone?: string;
  /** Presente cuando el paciente de la cita tiene un responsable/tutor asociado. */
  responsibleContact?: ResponsibleContact | null;
  doctorId: string;
  doctorName?: string;
  doctorEmail?: string;
  summary: string; // was service_name before
  service_name?: string; // keeping for backward compatibility if needed in UI, but summary is the new standard
  description?: string;
  notes?: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  created_at?: string;
  google_calendar_id?: string;
  googleEventId?: string;
  /** La cita fue importada desde Google Calendar; no se creó desde la app. */
  imported_from_google?: boolean;
  /** El paciente llegó sin turno y se lo atendió en el momento (`appointments.is_walk_in`).
   *  `undefined` = el listado no lo trajo; al guardar no se manda y el backend conserva el valor. */
  is_walk_in?: boolean;
  calendar_id?: string; // keeping legacy for a moment to avoid immediate break
  calendar_source_id?: string;
  calendar_name?: string;
  color?: string;
  colorId?: string;
  /** De qué nivel de la cadena salió `color`. Lo usa el calendario para decidir si
   *  el color es de la cita (y hay que preservarlo) o heredado. */
  colorSource?: AppointmentColorSource;
  start?: any;
  end?: any;
  services?: Service[];
  quote_id?: string; // ID del presupuesto asociado
  quote_doc_no?: string; // Número de documento del presupuesto (Doc No)
  invoice_id?: string | null; // Factura vinculada (si existe, Cobro Rápido la reutiliza)
  // Treatment plan link — set when this appointment is linked to a treatment_seq_steps row
  treatment_seq_step_id?: number | null;
  // Cancellation metadata — populated when status='cancelled'.
  // When cancelled because of a reschedule, reason='reschedule' is the only
  // signal stored; the link to the new appointment is intentionally not persisted.
  cancellation_reason?: CancellationReason | null;
  cancellation_note?: string | null;
};

export type AppointmentDatePreset = 'today' | 'this_week' | 'this_month';

export interface AppointmentBulkFilterParams {
  date_from: string;
  date_to: string;
  doctor_ids?: string[];
  calendar_source_ids?: string[];
  statuses?: AppointmentStatus[];
}

export interface AppointmentBulkFilterResponse {
  ids: string[];
  total: number;
}

export interface AppointmentBulkReassignRequest {
  appointment_ids: string[];
  doctor_id: string;
  doctor_name: string;
  doctor_email?: string;
}

export interface AppointmentBulkReassignResponse {
  updated: number;
  failed: number;
  errors: Array<{ appointment_id: string; reason: string }>;
}

export type CalendarReminderPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export type CalendarReminderStatus = 'pending' | 'done' | 'dismissed' | 'cancelled';

export type CalendarItemType = 'note' | 'reminder';

export type CalendarReminderVisibility = 'personal' | 'clinic';

export type ReminderRecurrenceFreq = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export type ReminderRecurrenceEndMode = 'never' | 'until' | 'count';

/** La regla de repetición, descompuesta en columnas (no RRULE). Espeja `reminder_series`. */
export type ReminderRecurrence = {
  freq: ReminderRecurrenceFreq;
  interval: number;
  /** ISODOW 1..7 (1 = lunes). Solo en `WEEKLY`. */
  byweekday?: number[] | null;
  /** 1..31, recortado al último día del mes cuando no existe. Solo en `MONTHLY`. */
  by_month_day?: number | null;
  end_mode: ReminderRecurrenceEndMode;
  until_date?: string | null;
  occurrence_count?: number | null;
};

/**
 * Sobre qué actúa una edición o un borrado de algo que pertenece a una serie: solo esta
 * ocurrencia, o toda la serie. Lo pregunta `ReminderScopeDialog`.
 */
export type CalendarItemScope = 'occurrence' | 'series';

export type CalendarReminder = {
  id: string;
  type: CalendarItemType;
  calendar_id: string | null;
  title: string;
  description?: string | null;
  start_datetime: string;
  end_datetime?: string | null;
  color?: string | null;
  priority: CalendarReminderPriority;
  status: CalendarReminderStatus;
  visibility: CalendarReminderVisibility;
  /**
   * Ítem de todo el día. La convención, atada por `reminders_all_day_range_check`, es
   * `start_datetime` = día 00:00:00 y `end_datetime` = mismo día 23:59:59. El calendario
   * lo dibuja en la banda fija de arriba, nunca dentro de la rejilla de horas.
   */
  is_all_day: boolean;
  /** Serie a la que pertenece esta ocurrencia, si la hay. */
  series_id?: string | null;
  /** La ocurrencia se editó o se canceló a mano: la regeneración de la serie no la pisa. */
  is_series_exception?: boolean;
  /** La regla de la serie. La trae el GET con el JOIN a `reminder_series`; es la misma
   *  para todas las ocurrencias y solo se usa para mostrarla y para sembrar el editor. */
  recurrence?: ReminderRecurrence | null;
  raise_alert?: boolean;
  alert_instance_id?: number | null;
  created_by?: string | null;
  created_at: string;
  updated_at?: string | null;
  completed_at?: string | null;
  completed_by?: string | null;
};

// ── Unified notification panel ────────────────────────────────────────────────

export type AppointmentStatusChangeNotification = {
  id: string;
  type: 'appointment_status_change';
  createdAt: string;
  seen?: boolean;
  appointment: Appointment;
  previousStatus: AppointmentStatus;
};

export type SessionCompletedNotification = {
  id: string;
  type: 'session_completed';
  createdAt: string;
  seen?: boolean;
  appointment: Appointment;
  session?: PatientSession | null;
  discharge?: PatientDischarge | null;
  actions_taken?: ('quote' | 'invoice' | 'schedule')[];
};

export type ReminderPanelNotification = {
  id: string;
  type: 'reminder';
  createdAt: string;
  seen?: boolean;
  reminder: CalendarReminder;
};

export type NewAppointmentNotification = {
  id: string;
  type: 'new_appointment';
  createdAt: string;
  seen?: boolean;
  appointment: Appointment;
};

export type AppointmentRescheduledNotification = {
  id: string;
  type: 'appointment_rescheduled';
  createdAt: string;
  seen?: boolean;
  appointment: Appointment;
  originalAppointmentId: string;
};

export type AppointmentReassignedNotification = {
  id: string;
  type: 'appointment_reassigned';
  createdAt: string;
  seen?: boolean;
  appointment: Appointment;
};

export type AppointmentUpdatedNotification = {
  id: string;
  type: 'appointment_updated';
  createdAt: string;
  seen?: boolean;
  appointment: Appointment;
};

export type WhatsappHandoffRequestedNotification = {
  id: string;
  type: 'whatsapp_handoff_requested';
  createdAt: string;
  seen?: boolean;
  /** May be empty when the WhatsApp number is not a registered patient. */
  patientId: string;
  patientName: string;
  phone: string;
  /** The patient's last inbound message, for context. */
  lastMessage: string;
  /** Short reason the agent captured when escalating. */
  reason: string;
};

/**
 * Entró una orden de estudio. Va al canal de recepción y administración, y la
 * tarjeta ofrece las mismas acciones que la bandeja: tomar, agendar y anular.
 */
export type StudyOrderSubmittedNotification = {
  id: string;
  type: 'study_order_submitted';
  createdAt: string;
  seen?: boolean;
  orderId: string;
  orderNumber: string;
  patientId?: string | null;
  patientName: string;
  doctorName: string;
  itemsSummary: string;
  itemsTotal: number;
  sedeName?: string | null;
  /** 'whatsapp' cuando la orden la creó el asistente: no tiene doctor derivador. */
  source?: string | null;
  /** Qué provocó el aviso: '' = orden nueva, 'cancelled' = el derivador la anuló, 'patient_booked' = el paciente agendó solo. */
  change?: string;
  /** Se marca al tomar la orden desde la tarjeta, para no ofrecerlo dos veces. */
  acknowledged?: boolean;
};

/**
 * La clínica movió el estado de una orden. Es de sólo lectura: le llega al
 * derivador para que sepa en qué anda su derivación, sin acciones.
 */
export type StudyOrderStatusChangedNotification = {
  id: string;
  type: 'study_order_status_changed';
  createdAt: string;
  seen?: boolean;
  orderId: string;
  orderNumber: string;
  patientName: string;
  /** Estado derivado de la bandeja, que es el que le importa al doctor. */
  boardStatus: StudyOrderBoardStatus;
  /** Qué acción lo provocó: acknowledged, cancelled, rescheduled... */
  change: string;
  cancellationReason?: string | null;
};

/**
 * Le asignaron una orden de estudio para que la revise y la lleve adelante. Le llega solo a quien
 * se la asignaron (y no si se la asignó a sí mismo).
 */
export type StudyOrderAssignedNotification = {
  id: string;
  type: 'study_order_assigned';
  createdAt: string;
  seen?: boolean;
  orderId: string;
  orderNumber: string;
  patientName: string;
  itemsSummary: string;
  boardStatus: StudyOrderBoardStatus;
  assignedByName: string;
  source?: string | null;
};

/** Mensaje nuevo en el chatter de una orden que el usuario sigue. */
export type StudyOrderMessageNotification = {
  id: string;
  type: 'study_order_message';
  createdAt: string;
  seen?: boolean;
  orderId: string;
  orderNumber: string;
  patientName: string;
  authorName: string;
  excerpt: string;
  /** Adjuntos del mensaje: si no tiene texto, la notificación dice "N adjuntos". */
  attachmentCount: number;
  /** Qué bandeja abrir: la de la clínica o "Mis órdenes". */
  scope: 'clinic' | 'mine';
  source?: string | null;
};

/** Aviso de una alerta de etapa de laboratorio (notifications.type 'lab_order_alert', script 150). */
export type LabOrderAlertNotification = {
  id: string;
  type: 'lab_order_alert';
  createdAt: string;
  seen?: boolean;
  trigger: LabStageAlertTrigger;
  labOrderId: number;
  patientName: string;
  workDescription: string;
  laboratoryName: string;
  stageName: string;
  stageColor: string;
  daysInStage: number;
  /** Solo 'due': días de atraso de la entrega al crearse el aviso. */
  daysPastDue: number;
};

export type UnifiedNotification =
  | AppointmentStatusChangeNotification
  | SessionCompletedNotification
  | ReminderPanelNotification
  | NewAppointmentNotification
  | AppointmentRescheduledNotification
  | AppointmentReassignedNotification
  | AppointmentUpdatedNotification
  | WhatsappHandoffRequestedNotification
  | StudyOrderSubmittedNotification
  | StudyOrderStatusChangedNotification
  | StudyOrderAssignedNotification
  | StudyOrderMessageNotification
  | LabOrderAlertNotification;

// ─────────────────────────────────────────────────────────────────────────────

export type UserLog = {
  id: string;
  timestamp: string;
  action: string;
  details: string;
};

export type Stat = {
  title: string;
  value: string;
  change: string;
  changeType: 'positive' | 'negative' | 'neutral';
  icon: string;
};

export type SalesChartData = {
  month: string;
  revenue: number;
};

export type SalesByServiceChartData = {
  name: string;
  sales: number;
  percentage: number;
  color: string;
};

export type InvoiceStatusData = {
  name: string;
  value: number;
  fill: string;
};

export type KpiChangeType = 'positive' | 'negative' | 'neutral';

export type AverageBilling = {
  value: number;
  change: number;
  changeType: KpiChangeType;
};

export type PatientDemographicsData = {
  type: 'New' | 'Recurrent';
  count: number;
  fill: string;
};

export type PatientDemographics = {
  total: number;
  data: PatientDemographicsData[];
};

export type AppointmentAttendanceRate = {
  value: number;
  change: number;
  changeType: KpiChangeType;
};

/* ── Panel de Control Gerencial ─────────────────────────────────────────────── */

export type DashboardCurrency = CurrencyCode;

/**
 * Métrica con doble lectura hoy / mes acumulado.
 * `null` significa "sin datos de origen", que no es lo mismo que 0 — la UI debe
 * distinguirlos (gastos y resultado de caja hoy no tienen ningún dato cargado).
 */
export type DashboardMetricPair = {
  hoy: number | null;
  mes: number | null;
  var_dia_pct?: number | null;
  var_mes_pct?: number | null;
};

export type DashboardExecutiveSummary = {
  fecha_servidor: string;
  sede_id: number | null;
  currency: DashboardCurrency;
  /** `estimated` mientras `invoices.sede_id` esté vacío y la sede salga de la heurística. */
  sede_source: 'estimated' | 'actual';
  produccion: DashboardMetricPair & { mes_anterior: number | null };
  /** `payments` no tiene vía a la sede: el monto es siempre consolidado. */
  cobranza: DashboardMetricPair & { disponible_por_sede: boolean };
  gastos: DashboardMetricPair & { sin_datos: boolean };
  resultado: DashboardMetricPair & { sin_datos: boolean };
  /** Personas distintas con al menos una cita atendida. No es aditivo entre ventanas. */
  pacientes_atendidos: {
    hoy: number;
    mes: number;
    var_dia_abs: number;
    var_mes_pct: number | null;
    agendados_hoy: number;
  };
  /**
   * Citas atendidas, no personas: quien vino dos veces cuenta dos. A diferencia de los
   * pacientes distintos **es aditivo**, así que la suma de los días da el total del mes.
   * Ausente contra un workflow anterior — la UI vuelve entonces a rotular "pacientes
   * atendidos" en vez de mostrar personas bajo la etiqueta "atenciones".
   */
  atenciones?: {
    hoy: number;
    mes: number;
    var_dia_abs: number;
    var_mes_pct: number | null;
    agendados_hoy: number;
    /** De las atenciones, las de pacientes que vinieron sin turno (`appointments.is_walk_in`).
     *  Ausentes contra un workflow anterior al script 182. */
    sin_turno_hoy?: number;
    sin_turno_mes?: number;
  };
  pacientes_nuevos: { mes: number; var_pct: number | null };
};

export type ProduccionSucursalRow = {
  sede_id: number;
  name: string;
  produccion: number;
  /** Personas distintas atendidas en la sede. */
  pacientes: number;
  /** Citas atendidas en la sede. Ausente contra un workflow anterior. */
  atenciones?: number;
  no_show: number;
  ticket_promedio: number | null;
  pct: number;
};

export type ProduccionSucursalResponse = {
  sede_source: 'estimated' | 'actual';
  total: number;
  rows: ProduccionSucursalRow[];
};

/**
 * Granularidad de la serie de pacientes atendidos. La elige el backend según el ancho del
 * período: con varios meses, una barra por día es ilegible y el eje repite los mismos
 * números de día. La agregación es del backend porque los pacientes únicos de una semana
 * no son la suma de los únicos de cada día.
 */
export type DashboardGranularity = 'day' | 'week' | 'month';

export type PacientesPorDiaPoint = {
  fecha_inicio: string;
  fecha_fin: string;
  /** Total de pacientes únicos del bucket. Siempre `nuevos + recurrentes`. */
  pacientes: number;
  /**
   * Pacientes cuya primera cita atendida de la historia cae en este bucket. Es primera
   * visita **en la clínica**, no en la sede: con el filtro de sucursal puesto, quien debutó
   * en otra sede cuenta como recurrente. Ausentes contra un workflow anterior al desglose.
   */
  nuevos?: number;
  recurrentes?: number;
  /** Citas atendidas del bucket, la serie aditiva del gráfico. */
  atenciones?: number;
  atenciones_nuevos?: number;
  atenciones_recurrentes?: number;
  /** El período en curso (el bucket que contiene la fecha del servidor). */
  es_actual: boolean;
  /**
   * Forma anterior del webhook, previa a la granularidad adaptativa. El workflow de n8n se
   * despliega a mano y por fuera del frontend, así que puede haber una versión vieja en
   * servicio: se aceptan los dos nombres para que el panel siga funcionando en modo diario
   * en lugar de quedarse sin eje.
   */
  fecha?: string;
  es_hoy?: boolean;
};

export type PacientesPorDiaResponse = {
  granularity: DashboardGranularity;
  /** Promedio de personas distintas por período con actividad. */
  promedio: number;
  /** Promedio de atenciones por período con actividad. */
  promedio_atenciones?: number;
  periodos_con_actividad: number;
  rows: PacientesPorDiaPoint[];
};

export type VentasPorServicioResponse = {
  total: number;
  rows: SalesByServiceChartData[];
};

/* ── Evolución mensual ──────────────────────────────────────────────────────── */

export type EvolucionMensualMes = {
  /** `YYYY-MM`. */
  mes: string;
  inicio: string;
  fin: string;
  /** El mes todavía está en curso: `fin` es la fecha del servidor, no el fin de mes. */
  es_parcial: boolean;
};

export type EvolucionMensualMetrica = {
  key: 'produccion' | 'cobranza' | 'atenciones' | 'pacientes' | 'nuevos' | 'gastos';
  tipo: 'moneda' | 'conteo';
  /** Un valor por mes, en el mismo orden que `meses`. `null` = sin dato de origen. */
  valores: (number | null)[];
  /**
   * Variación del último mes. Si está en curso compara contra el mismo tramo de días del
   * mes anterior, no contra el mes anterior completo. `null` si no hay base de comparación.
   */
  var_pct: number | null;
  sin_datos: boolean;
};

export type EvolucionMensualResponse = {
  meses: EvolucionMensualMes[];
  metricas: EvolucionMensualMetrica[];
};

export type CalendarSettings = {
  id?: string;
  user_id?: string;
  default_view: string;
  grouped_by: string;
  check_availability: boolean;
  filter_doctors_by_service: boolean;
  /** When true, blocks (greys out + prevents clicks on) time outside clinic
   *  business hours, honoring schedules and exceptions. Default true. */
  block_unavailable?: boolean;
  /** Height in px of one hour slot in day/week views. */
  hour_height?: number;
  /** Default slot duration in minutes (10/15/20/30/60). Defines how many slots
   *  fit in an hour and floors the row height so titles stay readable. Default 15. */
  slot_duration?: number;
  /** How each appointment's label is composed. See EVENT_LABEL_FORMATS. */
  event_label_format?: string;
  /** Default branch (sede) id to show. Empty string = all branches. */
  default_sede?: string;
  /** When true, clicking a slot creates the appointment inline on the calendar
   *  (a draft card) instead of opening the modal. The "Create" button always
   *  opens the modal regardless. Default false. */
  inline_appointment_creation?: boolean;
  /** When true (tablet/desktop), the inline appointment card floats next to the
   *  appointment (Google Calendar style, no backdrop), which is previewed live on the
   *  grid while it is filled in (date/time/duration/agenda). Changing the date
   *  navigates the calendar to that day and keeps the appointment centered.
   *  Purely visual. Default false. */
  inline_draft_live_preview?: boolean;
  /** When true, appointments in a status other than "scheduled" paint the whole
   *  card with that status' color instead of the calendar/service/doctor color.
   *  Default true. */
  color_by_status?: boolean;
  /** Display mode. 'invoke' = multi-column when grouped; 'custom' = a single
   *  agenda shown at a time, chosen from the "Agendas" side panel. Default
   *  'custom'. See CALENDAR_MODES. */
  mode?: string;
  /** Days of week hidden from the day/week grid (0=Sunday…6=Saturday, same
   *  convention as `ClinicSchedule.day_of_week`). Purely visual: it doesn't
   *  change the date range fetched, only which day columns are rendered.
   *  Default []. */
  hidden_weekdays?: number[];
  /** Hours shown on the day/week grid: 'full' (whole day), 'custom'
   *  (`visible_hours_start`..`visible_hours_end`) or 'clinic' (the clinic's
   *  working hours for the days on screen). Purely visual. Default 'full'.
   *  See VISIBLE_HOURS_MODES. */
  visible_hours_mode?: string;
  /** Last custom range ("HH:mm"; end may be "24:00"). Kept while another mode
   *  is selected so switching back to 'custom' restores it. */
  visible_hours_start?: string | null;
  visible_hours_end?: string | null;
};

export type Sede = {
  id: string;
  clinic_id: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type Calendar = {
  id: string;
  name: string;
  google_calendar_id?: string;
  is_active: boolean;
  color?: string;
  sede_id?: string;
  sede_name?: string;
};

export type CalendarUserAccess = {
  calendar_source_id: string;
  user_id: string;
  user_name?: string;
};

export type Ailment = {
  id: string;
  nombre: string;
  categoria: string;
  nivel_alerta: number;
};

export type Medication = {
  id: string;
  nombre_generico: string;
  nombre_comercial?: string;
};

export type DentalCondition = {
  id: string;
  nombre: string;
  codigo_visual: string;
  color_hex?: string;
};

export type DentalSurface = {
  id: string;
  nombre: string;
  codigo: string;
};

export type TreatmentDetail = {
  numero_diente: number | null;
  descripcion: string;
  // Campos que llegan del backend al leer sesiones clínicas guardadas
  service_catalog_id?: number | string; // ID del servicio tal como lo guarda el backend
  // Campos generados por IA / normalizados en el frontend
  service_id?: string;    // Siempre usar este en el frontend (string, normalizado desde service_catalog_id)
  service_name?: string;
  unit_price?: number;
  quantity?: number;
  is_for_next_session?: boolean;
  /** Frontend-only flag — stripped before sending to backend. True when added manually from catalog. */
  is_manual?: boolean;
};

/**
 * Servicio pre-cargado por IA desde una sesión clínica, para pre-llenar presupuesto/factura.
 * `service_id` es siempre requerido — sólo los tratamientos con ID pueden pre-cargar forms.
 */
export type SessionPreloadedService =
  Required<Pick<TreatmentDetail, 'service_id'>> &
  Pick<TreatmentDetail, 'service_name' | 'unit_price' | 'quantity' | 'is_for_next_session' | 'numero_diente'>;

export type AttachedFile = {
  id?: string;
  diente_asociado: number | null;
  ruta: string;
  tipo: string;
  file_name?: string;
  mime_type?: string;
  base64?: string;
  thumbnail_url?: string;
};

export type PatientSession = {
  sesion_id: number;
  tipo_sesion?: 'odontograma' | 'clinica';
  fecha_sesion: string;
  diagnostico?: string | null;
  pieza?: string | null;
  color?: string | null;
  procedimiento_realizado: string;
  notas_clinicas?: string;
  plan_proxima_cita?: string;
  fecha_proxima_cita?: string;
  doctor_id: string | null;
  doctor_name?: string;
  nombre_doctor?: string;
  estado_odontograma?: any;
  tratamientos: TreatmentDetail[];
  archivos_adjuntos: AttachedFile[];
  quote_id?: string;
  quote_doc_no?: string;
  appointment_id?: string;
  invoice_id?: string | null; // Factura vinculada (si existe, Cobro Rápido la reutiliza)
};

export type DoctorPatientAllergy = {
  alergeno: string;
  reaccion_descrita?: string;
};

export type DoctorTreatmentPlanContext = {
  service_name: string;
  status: TreatmentSequenceStatus;
  next_step?: string;
  next_step_date?: string;
};

export type DoctorQuoteItemContext = {
  service_name: string;
  tooth_number?: number | null;
};

export type DoctorClinicalContext = {
  patient_name: string;
  appointment_date?: string;
  appointment_time?: string;
  service_name?: string;
  appointment_notes?: string;
  latest_session?: PatientSession | null;
  recent_sessions: PatientSession[];
  allergies: DoctorPatientAllergy[];
  active_treatment_plans: DoctorTreatmentPlanContext[];
  quote_items: DoctorQuoteItemContext[];
};

export type DoctorClinicalBrief = {
  resumen_clinico: string;
  ultimo_realizado: string;
  que_toca_hoy: string[];
  alertas: string[];
  preguntas_sugeridas: string[];
};

export type DoctorClinicalQuestionAnswer = {
  answer: string;
};

export type StructuredClinicalSession = {
  diagnostico: string;
  procedimiento_realizado: string;
  notas_clinicas: string;
  plan_proxima_cita: string;
  tratamientos: TreatmentDetail[];
  missing_information: string[];
};

export type DoctorAiIntent = 'clinical_summary' | 'clinical_question' | 'session_structuring' | 'unknown';

export type DoctorAiSessionPatch = {
  diagnostico: string;
  procedimiento_realizado: string;
  notas_clinicas: string;
  plan_proxima_cita: string;
  tratamientos: TreatmentDetail[];
  missing_information?: string[];
};

export type DoctorAgentActionType =
  | 'open_clinic_session'
  | 'save_clinic_session'
  | 'review_clinic_session'
  | 'open_odontogram'
  | 'open_patient_detail'
  | 'open_clinical_history'
  | 'open_patient_appointments'
  | 'open_patient_messages'
  | 'open_patient_notes'
  | 'select_appointment';

export type OdontogramMarcacion = {
  diente: string;
  condicion: OdontogramCondition;
  superficie?: OdontogramSurface | 'whole' | 'overlay';
};

export type DoctorAgentActionPayload = {
  appointment_id?: string;
  clinical_history_view?: 'anamnesis' | 'timeline' | 'documents';
  doctor_id?: string;
  doctor_name?: string;
  procedimiento_realizado?: string;
  notas_clinicas?: string;
  plan_proxima_cita?: string;
  fecha_proxima_cita?: string;
  tratamientos?: TreatmentDetail[];
  marcaciones?: OdontogramMarcacion[];
};

export type DoctorAgentAction = {
  type: DoctorAgentActionType;
  payload?: DoctorAgentActionPayload | null;
};

export type DoctorAiQueryResponse = {
  intent: DoctorAiIntent;
  answer?: string;
  output?: string;
  speak_text?: string;
  suggestions?: string[];
  clinical_brief?: DoctorClinicalBrief | null;
  session_patch?: DoctorAiSessionPatch | null;
  action?: DoctorAgentAction | null;
};

export type TreatmentSequenceStepStatus = 'pending' | 'scheduled' | 'completed' | 'cancelled' | 'missed';

export type TreatmentSequenceStep = {
  /** treatment_seq_steps.id (integer stored as string) */
  id: string;
  step_number: number;
  step_name: string;
  scheduled_date?: string;
  /** appointments.id — present when this step has a calendar appointment */
  appointment_id?: string;
  /** patient_sessions.sesion_id — present when a clinical session has been linked to this step */
  sesion_id?: string | null;
  status: TreatmentSequenceStepStatus;
  notes?: string;
  completed_at?: string;
  duration_minutes?: number;
  is_lab_pending?: boolean;
};

export type TreatmentSequenceStatus = 'active' | 'completed' | 'cancelled' | 'paused';

export type TreatmentSequence = {
  id: string;
  patient_id: string;
  service_id: string;
  service_name: string;
  service_color?: string | null;
  status: TreatmentSequenceStatus;
  started_at: string;
  expected_end_at?: string | null;
  steps: TreatmentSequenceStep[];
  notes?: string;
  created_at?: string;
  // Doctor / calendar info — populated when creating from appointment
  doctor_id?: string;
  doctor_name?: string;
  doctor_email?: string;
  google_calendar_id?: string | null;
  started_by?: string;
};

export type SessionPrefillData = {
  step_id?: string;
  service_id?: string;
  scheduled_date?: string;
  doctor_id?: string;
  doctor_name?: string;
  step_number?: number;
  step_name?: string;
  notes?: string;
  appointment_id?: string;
};

// ── Step operation types ──────────────────────────────────────────────────────
//
// A "step instance" = treatment_seq_steps row (keyed by id).
// treatment_steps is a read-only template (per service_catalog, not per patient).
// appointments are linked optionally via treatment_seq_steps.appointment_id.

/** How to handle subsequent steps when a date is shifted */
export type StepCascadeMode = 'none' | 'shift_all';

/**
 * Create or update a treatment_seq_steps row.
 * - seq_step_id present → UPDATE existing row
 * - seq_step_id absent  → INSERT new row (requires sequence_id + step_position + step_name)
 */
export type StepUpsertPayload = {
  seq_step_id?: number;           // treatment_seq_steps.id — omit to create
  sequence_id: number;
  step_position: number;
  step_name: string;
  scheduled_date?: string;
  duration_minutes?: number;
  notes?: string;
  is_lab_pending?: boolean;
  cascade_mode?: StepCascadeMode;
  cascade_days?: number;          // days to shift subsequent steps (+push / -pull)
};

/**
 * Delete (hard) or cancel a treatment_seq_steps row.
 * Optionally cancels the linked appointment.
 */
export type StepDeletePayload = {
  seq_step_id: number;            // treatment_seq_steps.id
  sequence_id: number;
  cancel_appointment?: boolean;   // also cancel the linked appointment
  cascade_mode?: StepCascadeMode;
  cascade_days?: number;          // negative = pull subsequent forward
  notify_patient?: boolean;
};

/**
 * Change milestone_status on a treatment_seq_steps row.
 * Auto-completes the treatment_sequence when all steps are done.
 */
export type StepStatusPayload = {
  seq_step_id: number;
  milestone_status: 'waiting' | 'done' | 'alert' | 'pending';
  appointment_status?: 'scheduled' | 'confirmed' | 'completed' | 'cancelled';
  notify_patient?: boolean;
};

/**
 * Create a calendar appointment for a step that has none.
 * Links the new appointment back to the treatment_seq_steps row.
 */
export type StepSchedulePayload = {
  seq_step_id: number;
  patient_id: string;
  doctor_id: string;
  doctor_name?: string;
  scheduled_date: string;
  scheduled_time: string;   // HH:mm
  duration_minutes: number;
  notes?: string;
  service_id?: string;
  google_calendar_id?: string | null;
};

export type StepOperationResult = {
  success: boolean;
  /** The updated/created appointments row mapped to TreatmentSequenceStep */
  step?: TreatmentSequenceStep;
  /** All steps for the sequence after a cascade operation */
  affected_steps?: TreatmentSequenceStep[];
  appointment_id?: string;
  sequence_completed?: boolean;
  error?: string;
};

export type AbandonedPlan = {
  sequence_id: number;
  patient_id: string;
  patient_name?: string;
  service_name: string;
  step_position: number;
  seq_step_id: number;
  missed_step_name: string;
  missed_days_ago: number;
};

export type AvailabilityResult = {
  step_id: string;
  status: 'available' | 'conflict';
  conflict_reason?: string | null;
  alternatives: string[];
};

export type AvailabilityRule = {
  id: string;
  user_id: string;
  user_name?: string;
  /** 'daily' (lunes a viernes) es legado: el script 139 lo pasó a weekly y la UI ya no lo crea. */
  recurrence: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** Días ISO para 'weekly' | 'biweekly' (1=lunes..7=domingo), ordenados. */
  days_of_week?: number[];
  /** Días del mes para 'monthly' (1-31), ordenados. */
  days_of_month?: number[];
  /** 'biweekly': la paridad se cuenta desde el lunes de esta semana. */
  biweekly_reference_date?: string;
  start_time: string;
  end_time: string;
  start_date: string;
  end_date?: string;
};

export type AvailabilityException = {
  id: string;
  user_id: string;
  user_name?: string;
  /** Primera de `dates` (orden y buscador). */
  exception_date: string;
  /** Fechas `yyyy-MM-dd` a las que aplica, ordenadas. */
  dates: string[];
  start_time: string;
  end_time: string;
  is_available: boolean;
};

export type CajaSesion = {
  id: string;
  usuarioId?: string;
  user_name?: string;
  puntoDeCajaId?: string;
  cash_point_name?: string;
  estado: 'OPEN' | 'CLOSE' | 'ABIERTA' | 'CERRADA';
  fechaApertura: string;
  fechaCierre?: string | null;
  closed_at?: string;
  montoApertura: number;
  opening_details?: object | string;
  closing_details?: object | string | null;
  notasCierre?: string | null;
  currencies_data?: Array<{
    currency: CurrencyCode;
    opening_amount: number;
    declared_cash: number;
    calculated_cash: number;
    cash_variance: number;
    calculated_card: number;
    calculated_transfer: number;
    calculated_other: number;
  }>;
  currency?: string;
  date_rate?: number;
  amounts?: Array<{
    currency: CurrencyCode;
    opening_amount: number;
    cash_on_hand?: number;
  }>;
};

export type CajaMovimiento = {
  id: string;
  cajaSesionId: string;
  tipo: 'INGRESO' | 'EGRESO';
  /** Normalized payment method code; custom methods keep their own code. */
  metodoPago: string;
  metodoPagoNombre?: string;
  /** Whether the method counts as physical cash (payment_methods.is_cash_equivalent). */
  esEquivalenteEfectivo: boolean;
  monto: number;
  descripcion: string;
  fecha: string;
  usuarioId: string;
  pagoId?: string;
  currency: CurrencyCode;
  isSales?: boolean;
  documentNumber?: string;
  registeredUserName?: string;
};

export type CajaSessionMovement = {
  movement_id: number;
  type: 'INFLOW' | 'OUTFLOW';
  amount: number;
  currency: string;
  description: string;
  created_at: string;
  payment_method_name: string;
  registered_by_user: string;
};

export type CajaSessionDetails = {
  id: number;
  status: 'OPEN' | 'CLOSE';
  opened_at: string;
  closed_at?: string | null;
  opening_details?: Record<string, any>;
  closing_details?: Record<string, any>;
  bank_deposit_details?: Record<string, any>;
  cash_point_id?: number;
  user_id?: string;
  cash_point_name?: string;
  user_name?: string;
  currencies_data?: Array<{
    currency: string;
    opening_amount: number;
    declared_cash: number;
    calculated_cash: number;
    cash_variance: number;
    calculated_card: number;
    calculated_transfer: number;
    calculated_other: number;
  }>;
  movements_data?: CajaSessionMovement[];
};

export type CashPoint = {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  sede_id?: string;
  sede_name?: string;
};

export type MiscellaneousCategory = {
  id: string;
  name: string;
  code: string;
  description: string;
  type: 'income' | 'expense';
  is_active: boolean;
  parent_category_id?: string;
  accounting_code?: string;
  created_at: string;
  updated_at: string;
};

export type MiscellaneousTransaction = {
  id: string;
  doc_no: string;
  transaction_date: string;
  amount: number;
  currency: string;
  exchange_rate: number;
  converted_amount: number;
  description: string;
  external_reference?: string;
  status: 'pending' | 'completed' | 'cancelled';
  category_id: string;
  category_code: string;
  category_name: string;
  category_type: 'income' | 'expense';
  beneficiary_id?: string;
  beneficiary_name?: string;
  beneficiary_type?: string;
  created_by: string;
  created_at: string;
  payment_method_id?: string;
  payment_method_name?: string;
  cash_session_id?: string;
  tags?: string[];
  is_recurring?: boolean;
  recurrence_pattern?: string;
  completed_at?: string;
};

export type MutualSociety = {
  id: string | number;
  name: string;
  description?: string;
  code: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type PatientGroup = {
  id: string | number;
  name: string;
  description?: string;
  is_active: boolean;
  is_doctor?: boolean;
  user_id?: string | null;
  external_id?: string | null;
  created_at?: string;
  updated_at?: string;
};


export type ProviderGroup = {
  id: string | number;
  name: string;
  description?: string;
  is_active: boolean;
  /** Es una categoría de laboratorio: sus proveedores son laboratorios (script 170). */
  is_lab_category?: boolean;
  external_id?: string | null;
  created_at?: string;
  updated_at?: string;
};


export type Credit = {
  source_id: string;
  available_balance: string;
  currency: CurrencyCode;
  type: 'credit_note' | 'prepaid';
};

export type AlertCategory = {
  id: string;
  code: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  sort_order?: number;
  is_active: boolean;
  rules_count?: number;
  internal_category_id?: string;
  internal_category_name?: string;
  notification_category_slug?: string;
};

export type AlertDisplayField = {
  label: string;
  source_column: string;
  type: 'text' | 'datetime' | 'number' | 'boolean';
};

export type AlertRule = {
  id: string;
  category_id: string;
  code: string;
  name: string;
  description?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  source_table: string;
  query_template: string;
  user_id_field?: string;
  /** condition_config.event_field: column holding the event date (one alert per event date),
   *  'none' (no event date) or empty (inferred by the scheduler from the conditions). */
  event_field?: string;
  days_before?: number;
  days_after?: number;
  recurrence_type?: 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  auto_send_email: boolean;
  auto_send_sms: boolean;
  email_template_id?: string;
  sms_template_id?: string;
  /** FK to a CommunicationTemplate with type='WHATSAPP' — its `code` is sent as-is as the YCloud template name */
  whatsapp_template_id?: string;
  is_active: boolean;
  display_config?: AlertDisplayField[];
  ui_display_config?: { fields: AlertDisplayField[] };
  /** Raw condition_config. `managed_by` marks a rule owned by another module (e.g. 'lab_stages'):
   *  the backend rejects edits and deletes, only activation can change. */
  condition_config?: { managed_by?: string; generator?: string; [key: string]: unknown };
};

export interface AlertSourceColumn {
  name: string;
  type: string;
  is_nullable: string;
}

/** Metadata of a selectable alert rule origin (GET /system/tables → `sources`). Views
 *  (`v_alert_*`) declare in their COMMENT the real table their alert instances point to,
 *  so `reference_table` is what ends up in alert_instances.reference_table. */
export interface AlertSourceMeta {
  kind: 'table' | 'view';
  reference_table: string;
  label?: string | null;
}

export type AlertInstance = {
  id: string;
  rule_id?: number;
  category_id?: string;
  reference_table: string;
  reference_id: string;
  patient_id?: string;
  patient_name?: string;
  alert_date: string;
  event_date?: string;
  title: string;
  summary?: string;
  status: 'PENDING' | 'ACTION_TAKEN' | 'COMPLETED' | 'IGNORED' | 'SNOOZED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  assigned_to?: string;
  assigned_to_name?: string;
  actions?: AlertAction[];
  details_json?: any;
  created_at?: string;
  updated_at?: string;
};

/** Business entity a WHATSAPP template's variables are resolved from — see docs/whatsapp-templates-alerts-design.md */
/** 'lab_order': avisos de etapas de laboratorio al equipo (script 150, flujo Lab Orders). */
export type WhatsAppTemplateEntityType = 'patient' | 'appointment' | 'invoice' | 'lab_order';

/** Maps each variable name as it appears in the Meta/YCloud template to a resolver field key (e.g. "patient.name", "invoice.due_date_formatted") */
export type WhatsAppVariablesSchema = Record<string, string>;

export type CommunicationTemplate = {
  id?: string;
  /** For type='WHATSAPP', this is the exact template name approved in Meta/YCloud — not a free internal code */
  code: string;
  name: string;
  type: 'EMAIL' | 'SMS' | 'DOCUMENT' | 'WHATSAPP';
  category_id?: number;
  subject?: string;
  body_html?: string;
  body_text?: string;
  variables_schema?: WhatsAppVariablesSchema | any;
  /** Only type='WHATSAPP'. Language of the template in Meta/YCloud, e.g. "es" */
  provider_language?: string;
  /** Only type='WHATSAPP'. See WhatsAppTemplateEntityType */
  entity_type?: WhatsAppTemplateEntityType;
  default_sender?: string;
  attachments_config?: any;
  is_active: boolean;
  version?: number;
  created_at?: string;
  updated_at?: string;
};

export type AlertAction = {
  id: number;
  alert_instance_id: number;
  action_type: string;
  action_data?: {
    data?: any;
    clinic?: {
      name: string;
      email: string;
      phone: string;
      address: string;
    };
    patient?: {
      email: string;
      phone: string;
      full_name: string;
      document_id: string;
    };
  };
  result_status: 'SUCCESS' | 'FAILED' | 'PENDING';
  result_message?: string;
  /** null for system-generated actions (e.g. alert auto-send); a user uuid when a person took the action. */
  performed_by: string | null;
  performed_at: string;
  title?: string;
  summary?: string;
  notes?: string;
};

export type CommunicationLog = {
  id: string;
  alert_instance_id?: string;
  template_id?: string;
  channel: 'EMAIL' | 'SMS' | 'WHATSAPP' | 'PRINT';
  recipient_address: string;
  title?: string;
  summary?: string;
  status: 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'BOUNCED';
  sent_at?: string;
  error_message?: string;
  notes?: string;
};

/** UI-only curated key for the patient-profile "send reminder" dialog — maps to a live CommunicationTemplate.code, see whatsapp-template-send-dialog.tsx */
export type WhatsAppTemplateCode = 'birthday' | 'appointment_reminder' | 'invoice_due';

export type WhatsAppTemplateSendPayload = {
  id: string; // patient id
  /** CommunicationTemplate.code (type='WHATSAPP') — the exact Meta/YCloud template name */
  template_code: string;
  /** Backwards-compat alias for reference_table='appointments' + reference_id — prefer reference_table/reference_id */
  appointment_id?: string;
  /** Business entity the template's variables resolve from, e.g. "appointments" | "invoices" */
  reference_table?: string;
  reference_id?: string;
  /** When sending from an alert: ties the send to alert_actions for audit trail. performed_by is then required. */
  alert_instance_id?: string;
  performed_by?: string;
};

/** Estado de entrega de un mensaje de WhatsApp (whatsapp_conversation_messages.status). */
export type WhatsAppMessageStatus =
  | 'received'
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'not_sent';

export type WhatsAppMessageDirection = 'inbound' | 'outbound';
export type WhatsAppMessageSender = 'patient' | 'bot' | 'human';

/** Un mensaje del historial de WhatsApp del paciente o de una orden (GET /patients/whatsapp-messages). */
export interface WhatsAppConversationMessage {
  id: number;
  phone: string;
  direction: WhatsAppMessageDirection;
  sender: WhatsAppMessageSender;
  message_text: string;
  message_type?: string | null;
  template_name?: string | null;
  status?: WhatsAppMessageStatus | string | null;
  status_updated_at?: string | null;
  error_code?: string | null;
  error_title?: string | null;
  error_message?: string | null;
  created_at: string;
  provider_timestamp?: string | null;
  wamid?: string | null;
  patient_id?: string | null;
  study_order_id?: string | null;
  whatsapp_order_intake_id?: string | null;
  retry_count?: number | null;
  next_retry_at?: string | null;
}

export type AlertScheduleRun = {
  id: number;
  run_date: string;
  started_at: string;
  completed_at: string;
  status: string;
  rules_processed: number;
  alerts_created: number;
  alerts_skipped: number;
  emails_queued: number;
  emails_sent: number;
  sms_sent: number;
  errors_count: number;
  error_details: any | null;
  execution_log: any | null;
  triggered_by: string;
};

export type UserAlertPreference = {
  id: string;
  user_id: string;
  category_id?: string;
  rule_id?: string;
  show_in_dashboard: boolean;
  email_notification: boolean;
};

export type Sequence = {
  id: number;
  name: string;
  document_type: 'invoice' | 'quote' | 'order' | 'payment' | 'credit_note' | 'purchase_order';
  pattern: string;
  current_counter: number;
  reset_period: 'never' | 'yearly' | 'monthly' | 'daily';
  is_active: boolean;
  preview_example?: string;
  created_at?: string;
  updated_at?: string;
};

export type SequenceVariable = {
  key: string;
  description: string;
  example: string;
};

export type SequencePatternValidation = {
  is_valid: boolean;
  errors: string[];
  preview: string;
};

export type NotificationPlatform = {
  platform_id: number;
  platform_name: string;
  is_active: boolean;
};

export type NotificationCategory = {
  slug: string;
  name: string;
  description?: string;
  is_critical: boolean;
  is_active?: boolean;
};

export type GlobalNotificationSetting = {
  channel_slug: string;
  category_slug: string;
  is_enabled: boolean;
};

export type DoctorAlertStyle = 'modal' | 'toast';

/** `unified` = single account ledger (Debe/Haber/Saldo). `tabs` = separate Quotes/Invoices/Payments tabs. */
export type PatientFinanceView = 'unified' | 'tabs';

/** Display order of the patient finance lists: most recent document at the top, or at the end (opened scrolled to it). */
export type FinanceSortOrder = 'newest-first' | 'newest-last';

/**
 * Where toasts appear on screen. Small screens always show them at the top
 * (safe-area aware), so this preference only takes effect from `sm:` upwards.
 */
export type ToastPosition = 'top-center' | 'top-right' | 'bottom-center' | 'bottom-right';

export type UserPreferences = {
  alert_style?: DoctorAlertStyle;
  finance_view?: PatientFinanceView;
  toast_position?: ToastPosition;
  /** Mostrar la mascota animada del asistente (por defecto true). */
  show_mascot?: boolean;
};

export type UserPreferencesResponse = {
  user_id: string;
  preferences: UserPreferences;
};

export type Cotizacion = {
  venta: number;
  codigo: string;
  compra: number;
  moneda: string;
};

export type ExchangeRateHistoryItem = {
  id: number;
  fecha: string;
  datos_completos: {
    usd_venta: number;
    usd_compra: number;
    cotizaciones: Cotizacion[];
  };
};

export type ExchangeRateHistoryMetadata = {
  total_registros: number;
  total_paginas: number;
  pagina_actual: number;
  registros_por_pagina: number;
};

export type ExchangeRateHistoryResponse = {
  metadata: ExchangeRateHistoryMetadata;
  data: ExchangeRateHistoryItem[];
};

export type UserCommunicationPreference = {
  id?: string;
  user_id: string;
  category_slug: string;
  channel_slug: string;
  is_enabled: boolean;
};

export type UserCommunicationPreferences = {
  user_id: string;
  preferences: UserCommunicationPreference[];
};

// ── TV Display ────────────────────────────────────────────────────────────────

export interface TVDisplaySettings {
  isEnabled: boolean;
  showPatientName: boolean;
  showDoctorName: boolean;
  showAppointmentTime: boolean;
  showNextPatient: boolean;
  autoAdvance: boolean;
  videoUrls: string[];
  videoColumnPosition: 'none' | 'left' | 'right' | 'top' | 'bottom';
  promoVideoUrls: string[];
  musicEnabled: boolean;
  musicUrl: string;
  displayTitle: string;
  theme: 'dark' | 'light' | 'branded';
  refreshIntervalMinutes: number;
  promoIntervalMinutes: number;
  selectedCalendarIds: string[];
  showClock: boolean;
  showDate: boolean;
  showClinicPhone: boolean;
  showClinicAddress: boolean;
  showClinicEmail: boolean;
  groupByCalendar: boolean;
}

export interface TVRoomState {
  calendarId: string;
  calendarName: string;
  calendarColor?: string;
  currentIndex: number;
  appointments: Appointment[];
}

export type QuoteClinicSession = {
  id: string;
  paciente_id: string;
  doctor_id: string;
  fecha_sesion: string;
  procedimiento_realizado: string;
  plan_proxima_cita: string | null;
  diagnostico: string | null;
  notas_clinicas: string;
  fecha_proxima_cita: string | null;
  quote_id: number;
  paciente_nombre: string;
  doctor_nombre: string | null;
};

// ──── Odontogram (interactive, session-based) ────

/**
 * All possible conditions that can be applied to a tooth or surface.
 * Ids are persisted inside `estado_odontograma`, so existing ids must never be renamed.
 */
export type OdontogramCondition =
  // Surface conditions (apply per face)
  | 'healthy' | 'caries' | 'filling' | 'pulp' | 'dyschromic' | 'worn'
  | 'caries-incipient' | 'amalgam' | 'resin' | 'restoration-required' | 'sealant'
  // Whole-tooth conditions
  | 'crown' | 'crown-tmp' | 'missing' | 'root-remnant' | 'prosthesis'
  | 'fixed-prosth' | 'implant' | 'edentulism' | 'endodontics'
  | 'crown-indicated' | 'bridge-in-progress' | 'bridge-defective'
  | 'endo-done' | 'endo-indicated' | 'implant-osseo' | 'implant-planned' | 'extraction-indicated'
  // Overlay conditions (stack on top)
  | 'fracture' | 'diastema' | 'rem-prost' | 'drifting' | 'rotation'
  | 'fusion' | 'eruption' | 'transposition' | 'supernumerary' | 'bolt'
  | 'fixed-ortho' | 'macrodontia' | 'microdontia' | 'impacted-semi'
  | 'intrusion' | 'ectopic' | 'impacted' | 'rem-orthodo' | 'extrusion' | 'post'
  | 'post-fiber' | 'root-post' | 'perio-pocket' | 'gingival-recession' | 'gingival-enlargement'
  | 'mobility-1' | 'mobility-2' | 'mobility-3' | 'furcation' | 'retained' | 'semi-erupted'
  | 'bracket' | 'fixed-retainer' | 'ortho-movement' | 'malposition' | 'ortho-fracture'
  | 'crown-fracture' | 'root-fracture' | 'periapical-lesion' | 'root-resorption'
  | 'abrasion' | 'abfraction' | 'erosion';

export type OdontogramProcedureCategory =
  | 'restorations' | 'fixed-prosthesis' | 'endodontics' | 'implants'
  | 'periodontics' | 'oral-surgery' | 'orthodontics' | 'pathologies';

/** Whether a procedure is painted on a surface, on the whole tooth, or on either */
export type OdontogramProcedureTarget = 'surface' | 'tooth' | 'both';

/** Catalog entry for a condition/procedure. Labels live in `DentalRecord.procedures.<id>` */
export interface OdontogramProcedure {
  id: OdontogramCondition;
  category: OdontogramProcedureCategory;
  code: string;
  color: string;
  appliesTo: OdontogramProcedureTarget;
  /** Tooth-level storage slot: `whole` holds a single primary condition, the rest go to `overlays` */
  slot: 'whole' | 'overlay';
  /** Read-only: still rendered on old sessions, but not offered in the palette */
  legacy?: boolean;
}

/** 5 surfaces of a tooth */
export type OdontogramSurface = 'center' | 'top' | 'bottom' | 'left' | 'right';

export type OdontogramToothState = {
  /** Oclusal / Incisal surface */
  center?: OdontogramCondition;
  /** Vestibular surface */
  top?: OdontogramCondition;
  /** Lingual / Palatino surface */
  bottom?: OdontogramCondition;
  /** Mesial surface */
  left?: OdontogramCondition;
  /** Distal surface */
  right?: OdontogramCondition;
  /** Condition affecting the whole tooth (corona, ausente, etc.) */
  whole?: OdontogramCondition;
  /** Stacked overlays (fractura, ortodoncia, etc.) */
  overlays?: OdontogramCondition[];
  /** Free-text clinical notes for this tooth */
  notes?: string;
  /**
   * Optional details of each mark, keyed by surface (`top`…`center`) or by `t:<condition>` for
   * tooth-level marks. Older sessions have none: their status comes from the condition id.
   */
  meta?: Record<string, OdontogramMarkMeta>;
  /** Marks inherited from an earlier session that were voided in this one (kept for the audit trail) */
  voided?: OdontogramVoidedMark[];
};

/** Hallazgo / indicado · existente · realizado hoy */
export type OdontogramMarkStatus = 'indicated' | 'existing' | 'done';

/** Where a mark came from: the chart, dictation in the odontogram, or the doctor agent */
export type OdontogramMarkSource = 'manual' | 'voice' | 'agent';

export type OdontogramMarkMeta = {
  st?: OdontogramMarkStatus;
  /** ISO datetime the mark was recorded */
  at?: string;
  /** User id that recorded it */
  by?: string;
  src?: OdontogramMarkSource;
  /** Groups the teeth of one bridge */
  range?: string;
};

export type OdontogramVoidedMark = {
  /** Surface or `t:<condition>`, same as the `meta` key */
  slot: string;
  condition: OdontogramCondition;
  reason: string;
  at: string;
  by?: string;
};

/** Keyed by FDI tooth ID string (e.g. "16", "48") */
export type OdontogramState = {
  [toothId: string]: OdontogramToothState;
};

export type OdontogramAttachment = {
  diente_asociado: number | null;
  ruta: string;
  thumbnail?: string;
  tipo: string;
};

export type OdontogramSnapshot = {
  id?: string;
  appointmentId?: string;
  date: string;          // ISO date string (YYYY-MM-DD) for storage
  description: string;   // Session title
  state: OdontogramState;
  notes?: string;
  doctorId?: string;
  doctorName?: string;
  planProximaCita?: string;
  fechaProximaCita?: string;
  archivosAdjuntos?: OdontogramAttachment[];
};

// ──── Aesthetic record (face map) ────

/** Region of the body a map view belongs to */
export type AestheticMapRegion = 'face' | 'body';

/**
 * Template shown on the map. Face views keep their original ids (`front`, `left`, `right`);
 * profiles are named after the patient's visible side.
 */
export type AestheticMapView = 'front' | 'left' | 'right' | 'bodyFront' | 'bodyBack';

export type AestheticBodyFigure = 'female' | 'male';

/** Patient's side (not the viewer's) */
export type AestheticSide = 'left' | 'right';

/** Zones drawn on the face templates */
export type AestheticFaceZone =
  | 'forehead'
  | 'glabella'
  | 'temple'
  | 'crowsFeet'
  | 'tearTrough'
  | 'cheek'
  | 'nose'
  | 'nasolabial'
  | 'upperLip'
  | 'lowerLip'
  | 'marionette'
  | 'masseter'
  | 'jawline'
  | 'chin'
  | 'neck';

/** Muscle panels of the body map (Open Muscle Map `muscleId`s) */
export type AestheticBodyMuscle =
  | 'sternocleidomastoid'
  | 'trapezius'
  | 'anterior_deltoid'
  | 'lateral_deltoid'
  | 'posterior_deltoid'
  | 'pectoralis_major'
  | 'biceps_brachii'
  | 'brachialis'
  | 'serratus_anterior'
  | 'rectus_abdominis'
  | 'external_oblique'
  | 'forearm_flexors'
  | 'tensor_fasciae_latae'
  | 'iliopsoas'
  | 'hip_adductors'
  | 'sartorius'
  | 'rectus_femoris'
  | 'vastus_lateralis'
  | 'vastus_medialis'
  | 'patella_region'
  | 'tibialis_anterior'
  | 'gastrocnemius'
  | 'fibularis_group'
  | 'soleus'
  | 'posterior_rotator_cuff'
  | 'triceps_brachii'
  | 'latissimus_dorsi'
  | 'erector_spinae'
  | 'forearm_extensors'
  | 'gluteus_medius'
  | 'gluteus_maximus'
  | 'iliotibial_tract'
  | 'biceps_femoris'
  | 'medial_hamstrings'
  | 'popliteal_region'
  | 'achilles_tendon'
  | 'patellar_tendon_region';

export type AestheticZoneBase = AestheticFaceZone | AestheticBodyMuscle;

/** Midline zones are bare (`chin`); bilateral ones carry the patient's side (`crowsFeet.left`) */
export type AestheticZoneId = AestheticZoneBase | `${AestheticZoneBase}.${AestheticSide}`;

export type AestheticDepth = 'intradermal' | 'subcutaneous' | 'supraperiosteal' | 'intramuscular';

export type AestheticTechnique = 'bolus' | 'linearRetrograde' | 'fanning' | 'microdroplets' | 'cannula';

/** `point`: one click; `area`: a polygon drawn over the template; `line`: two ends (threads), snapped to vertical/horizontal */
export type AestheticMarkKind = 'point' | 'area' | 'line';

/** Dose unit of the catalog (`measurement_units`) */
export interface MeasurementUnit {
  id: string;
  code: string;
  name: string;
  symbol: string;
  /** Step of the quantity field (1 for whole units, 0.05 for ml…) */
  step: number;
  isActive: boolean;
  sortOrder: number;
  /** Used by a service or a session: it can only be deactivated */
  inUse: boolean;
}

/** How a service is marked on the aesthetic record */
export interface ServiceAestheticConfig {
  serviceId: string;
  serviceName: string;
  serviceColor: string | null;
  isActive: boolean;
  unitId: string;
  unitSymbol: string;
  unitStep: number;
  markingTool: AestheticMarkKind;
  /** Quantity a new mark starts with */
  defaultQuantity: number | null;
  defaultDepth?: AestheticDepth;
  defaultTechnique?: AestheticTechnique;
  /** List price of the service, for the suggested charge at closing */
  price: number | null;
  /** Most that should be applied in one session; going over warns, it doesn't block */
  maxPerSession: number | null;
  /** Days that should pass between two applications on the same zone */
  minIntervalDays: number | null;
  /** Follow-up visit proposed at closing, `followUpDays` after the session */
  followUpDays: number | null;
  followUpLabel: string | null;
  /** Aftercare instructions sent to the patient at closing */
  aftercare: string | null;
}

/** Set once on the layer for all its marks; a mark that sets one overrides the layer's */
export interface AestheticSharedAttributes {
  lot?: string;
  /** yyyy-MM-dd */
  lotExpiry?: string;
  depth?: AestheticDepth;
  technique?: AestheticTechnique;
  notes?: string;
}

export interface AestheticMark extends AestheticSharedAttributes {
  id: string;
  /** Product used on this mark; empty: the layer's */
  productName?: string;
  kind: AestheticMarkKind;
  view: AestheticMapView;
  /** Point: its position. Area/line: where its number sits (centroid/midpoint). Relative to the template (0..1), so it survives any render size */
  x: number;
  y: number;
  /** Area outline or the line's two ends, `[x, y]` pairs relative to the template */
  polygon?: [number, number][];
  /** Zone under the mark; null when it was placed outside every zone */
  zone: AestheticZoneId | null;
  /** In an area, the total applied over it */
  quantity: number | null;
  /** When and by whom it was placed (activity log) */
  createdAt?: string;
  createdBy?: string;
}

/** One service applied in the session, with the marks where it went */
export interface AestheticLayer extends AestheticSharedAttributes {
  id: string;
  serviceId?: string;
  serviceName: string;
  /** Color of the service in the catalog */
  color?: string | null;
  /** Brand or product, free text */
  productName: string;
  /** Copied from the service when the layer is created, so later config changes don't rewrite old sessions */
  unitId?: string;
  unitSymbol: string;
  unitStep: number;
  markingTool: AestheticMarkKind;
  marks: AestheticMark[];
}

export type AestheticPhotoKind = 'before' | 'after';

/** How a photo got into the session */
export type AestheticPhotoSource = 'camera' | 'upload' | 'qr';

/** Placement of a photo under the map template of its view */
export interface AestheticPhotoAlignment {
  /** Photo centre, as a fraction (0–1) of the template width and height */
  x: number;
  y: number;
  /** Size relative to the photo fitted inside the template (1 = fully contained) */
  scale: number;
  /** Degrees, clockwise */
  rotation: number;
  /** Flipped horizontally (front cameras mirror the picture) */
  mirrored: boolean;
}

export interface AestheticPhoto {
  id: string;
  kind: AestheticPhotoKind;
  view: AestheticMapView;
  fileName: string;
  mimeType: string;
  createdAt: string;
  source?: AestheticPhotoSource;
  takenAt?: string;
  /** Set once the photo was aligned to be shown behind the map */
  alignment?: AestheticPhotoAlignment;
}

/** Consent text of a service; its `{{variables}}` are filled in when the patient signs */
export interface ServiceConsentTemplate {
  serviceId: string;
  title: string;
  body: string;
  updatedAt: string;
}

/** Drawn on the pad, or a previous signature of the same patient used again */
export type AestheticSignatureSource = 'drawn' | 'reused';

/** Signed consent of one service of the session */
export interface AestheticServiceConsent {
  serviceId: string;
  serviceName: string;
  title: string;
  /** Rendered consent text, frozen at signing time */
  text: string;
  /** Version of the service's template it was rendered from; absent for the generic text */
  templateUpdatedAt?: string;
  /** One signature can cover several services of the session */
  signatureId: string;
  signatureFileId: string;
  signatureSource: AestheticSignatureSource;
  /** For a reused signature, the drawn one it comes from */
  reusedFromSignatureId?: string;
  signerName: string;
  signedAt: string;
  allowsClinicalPhotos: boolean;
  allowsMarketingPhotos: boolean;
  /** SHA-256 of the title and text as signed */
  contentSha256?: string;
}

/** Photo permissions of the session: those given with its last signature */
export interface AestheticPhotoConsent {
  allowsClinicalPhotos: boolean;
  allowsMarketingPhotos: boolean;
  signerName: string;
  signedAt: string;
}

/**
 * Computed on the server from what the session holds, never picked:
 * draft → consented → in_treatment → ready_to_close → closed (or void before closing)
 */
// ──── Periodontograma (database/scripts/163) ────

/** v: vestibular · i: palatino/lingual */
export type PerioSide = 'v' | 'i';
export type PerioToothStatus = 'present' | 'missing' | 'pontic' | 'implant';
export type PerioExamType = 'initial' | 'reevaluation' | 'maintenance' | 'screening' | 'implants';
/** PSR/BPE code of a sextant; X: excluded (fewer than two teeth) */
export type PerioPsrCode = '0' | '1' | '2' | '3' | '4' | 'X';
export type PerioSextant = '1' | '2' | '3' | '4' | '5' | '6';

export interface PerioScreening {
  codes: Partial<Record<PerioSextant, PerioPsrCode>>;
  /** Sextants with * (furcation, mobility, mucogingival problem or recession ≥ 3.5 mm) */
  star?: PerioSextant[];
}
export type PerioImplantStatus = 'health' | 'mucositis' | 'periimplantitis';
/** Calculated by the database: probing → probed → closed (void: cancelled) */
export type PerioExamStatus = 'probing' | 'probed' | 'diagnosed' | 'closed' | 'void';
/** manual · same: "igual que antes" (guide exam value) · dictation */
export type PerioSiteSource = 'manual' | 'same' | 'dictation';
/** Furcation entries: v vestibular, mp mesiopalatine, dp distopalatine (upper), l lingual (lower) */
export type PerioFurcationEntry = 'v' | 'mp' | 'dp' | 'l';

export interface PerioSite {
  /** Probing depth (mm) */
  pd: number | null;
  /** Gingival margin (mm): recession positive, enlargement negative */
  gm: number | null;
  bop: boolean;
  sup: boolean;
  plaque: boolean;
  source: PerioSiteSource;
}

export interface PerioTooth {
  tooth: number;
  status: PerioToothStatus;
  mobility: number | null;
  furcation: Partial<Record<PerioFurcationEntry, number>>;
  note: string;
  /** Three sites per side, in anatomical order: distal, center, mesial */
  sites: Record<PerioSide, PerioSite[]>;
}

/** Indices of the natural teeth, calculated by perio_exam_recompute() */
export interface PerioStats {
  sites: number;
  bopPct: number;
  plaquePct: number;
  meanPd: number | null;
  meanCal: number | null;
  n4: number;
  n5: number;
  n6: number;
  b4: number;
  b5: number;
  teeth5: number;
  maxInterproximalCal: number | null;
}

export interface PerioExam {
  id: string;
  patientId: string;
  doctorId?: string;
  doctorName?: string;
  appointmentId?: string;
  date: string;
  examType: PerioExamType;
  guideExamId?: string;
  title: string;
  notes: string;
  status: PerioExamStatus;
  completeness: number;
  stats: PerioStats | null;
  closedAt?: string;
  closedByName?: string;
  createdAt: string;
  updatedAt?: string;
  teeth: PerioTooth[];
  /** Confirmed (or in progress) diagnosis and plan; null until the Diagnosis step is opened */
  diagnosis: PerioDiagnosis | null;
  /** Patient's date of birth (YYYY-MM-DD), for the grade (bone loss / age) */
  patientBirthday?: string;
  /** Patient's phone and email, for the report */
  patientPhone?: string;
  patientEmail?: string;
  /** Sales invoice of the exam (same shape as the aesthetic session's) */
  invoice: AestheticSessionInvoice | null;
  closing: PerioClosing | null;
  /** Amendments added after closing, oldest first */
  amendments: PerioAmendment[];
  /** PSR/BPE screening (screening exams) */
  screening: PerioScreening | null;
}

/** What the closing step resolves before signing */
export interface PerioClosing {
  /** Nothing is charged today (resolves the billing without an invoice) */
  noCharge?: boolean;
  nextVisit?: {
    /** booked: appointment made · later: "agendar después" */
    mode: 'booked' | 'later';
    /** Suggested or booked date (YYYY-MM-DD) */
    date?: string;
    /** Booked time (HH:mm) */
    time?: string;
    /** What it is for: maintenance or reinstrumentation */
    kind?: 'maintenance' | 'reinstrumentation' | 'other';
    appointmentId?: string;
  };
  reportSentAt?: string;
}

export interface PerioAmendment {
  id: string;
  body: string;
  createdAt: string;
  createdByName?: string;
}

export type PerioStability = 'stable' | 'gingivitis' | 'unstable';
export type PerioStage = 'I' | 'II' | 'III' | 'IV';
export type PerioGrade = 'A' | 'B' | 'C';
export type PerioExtent = 'localized' | 'generalized' | 'molarIncisor';
export type PerioRisk = 'low' | 'moderate' | 'high';
export type PerioDiabetes = 'no' | 'controlled' | 'uncontrolled';
export type PerioPlanKind = 'hygiene' | 'scaling' | 'fullChart' | 'reinstrumentation' | 'surgery' | 'implantRx' | 'periImplant' | 'maintenance';

/** One step of the EFP plan, built from today's probing */
export interface PerioPlanItem {
  id: string;
  kind: PerioPlanKind;
  tooth?: number;
  /** Sites that justify it, e.g. "V distal 6 mm con sangrado" (already written for the record) */
  detail?: string;
  include: boolean;
  /** Done today (to the bill) or later (pending plan) */
  today: boolean;
}

/**
 * Diagnosis of the exam (AAP/EFP 2017 and Lang & Tonetti risk). Inputs that do not come from the
 * probing are typed by the professional; the classification starts as the suggestion and is what
 * the professional confirms.
 */
export interface PerioDiagnosis {
  teethLost: number | null;
  boneLossPct: number | null;
  age: number | null;
  cigarettes: number;
  diabetes: PerioDiabetes;
  isCase: boolean;
  stability: PerioStability;
  stage: PerioStage | null;
  extent: PerioExtent | null;
  grade: PerioGrade | null;
  risk: PerioRisk;
  maintenanceMonths: number;
  plan: PerioPlanItem[];
  /** Screening: highest PSR/BPE code (the classification does not apply) */
  psrMax?: number | null;
  /** Implants-only exam: status of each implant */
  implants?: { tooth: number; status: PerioImplantStatus }[];
  /** Values the professional changed by hand; the rest follow the suggestion until confirmed */
  manual?: Partial<Record<'isCase' | 'stability' | 'stage' | 'extent' | 'grade' | 'risk' | 'maintenanceMonths' | 'implants', boolean>>;
  confirmedAt: string | null;
}

export type AestheticSessionStatus = 'draft' | 'consented' | 'in_treatment' | 'ready_to_close' | 'closed' | 'void';

/** Timestamped note of the session; once closed only amendments are added, nothing is erased */
export interface AestheticSessionNote {
  id: string;
  body: string;
  kind: 'note' | 'amendment';
  createdAt: string;
  createdByName?: string;
}

export type AestheticSessionEventType =
  | 'created'
  | 'consent_signed'
  | 'photo_added'
  | 'photo_removed'
  | 'note_added'
  | 'amendment_added'
  | 'closed'
  | 'voided';

/** Activity log entry */
export interface AestheticSessionEvent {
  id: string;
  type: AestheticSessionEventType;
  payload: Record<string, unknown>;
  at: string;
  actorName?: string;
}

export interface AestheticSessionInvoice {
  id: string;
  docNo: string;
  total: number;
  paidAmount: number;
  currency: string;
  status: string;
  /** unpaid | partially_paid | paid */
  paymentState: string;
  createdAt: string;
  /** Services it bills, to warn about the ones added afterwards */
  serviceIds: string[];
}

export interface AestheticSession {
  id: string;
  patientId: string;
  /** yyyy-MM-dd */
  date: string;
  title: string;
  doctorId?: string;
  doctorName?: string;
  appointmentId?: string;
  notes: string;
  layers: AestheticLayer[];
  photos: AestheticPhoto[];
  /** One per service of the session that was signed */
  consents: AestheticServiceConsent[];
  photoConsent: AestheticPhotoConsent | null;
  /** Body figure the body points were placed on (their coordinates depend on it) */
  bodyFigure?: AestheticBodyFigure;
  status: AestheticSessionStatus;
  /** 0–100, a quarter per completed step */
  completeness: number;
  /** 1: recorded before the guided flow (no consent-first rule) */
  flowVersion: number;
  closedAt?: string;
  closedByName?: string;
  voidedAt?: string;
  voidReason?: string;
  /** Its sales invoice, with the amounts as they are now. At most one per session */
  invoice?: AestheticSessionInvoice | null;
  sessionNotes: AestheticSessionNote[];
  events: AestheticSessionEvent[];
  createdAt: string;
  updatedAt: string;
}

export type StickyNoteColor = 'yellow' | 'pink' | 'blue' | 'green' | 'purple' | 'orange';

export type StickyNote = {
  id: string;
  text: string;
  color: StickyNoteColor;
  created_by: string;
  created_at: string;
  updated_at?: string;
  status: 'active' | 'deleted';
  actions?: string[];
  redirects?: string[];
};

// ===== Reports =====

export interface ReportFiltersBase {
  date_from: string;
  date_to: string;
  currency?: CurrencyCode;
}

// R-01: Cierre de Caja
export interface ReportCierreCajaSummary {
  total_ingresos: number;
  total_egresos: number;
  resultado: number;
  num_sesiones: number;
}
export interface ReportCierreCajaByMethod {
  payment_method: string;
  currency: string;
  total_ingresos: number;
  total_egresos: number;
}
export interface ReportCierreCajaRow {
  session_id: number;
  cashier_name: string;
  cash_point_name: string;
  opened_at: string;
  closed_at: string | null;
  status: string;
  payment_method: string;
  currency: string;
  total_ingresos: number;
  total_egresos: number;
  num_movimientos: number;
}
export interface ReportCierreCajaResponse {
  summary: ReportCierreCajaSummary;
  by_method: ReportCierreCajaByMethod[];
  rows: ReportCierreCajaRow[];
}

// R-02: Cobros del Día
export interface ReportCobrosSummary {
  total_cobrado: number;
  num_cobros: number;
  promedio: number;
  mayor_cobro: number;
}
export interface ReportCobrosByMethod {
  payment_method: string;
  total: number;
  count: number;
}
export interface ReportCobrosRow {
  id: number;
  doc_no: string;
  created_at: string;
  patient_name: string;
  phone_number: string;
  payment_method: string;
  amount: number;
  currency: string;
  exchange_rate: number;
  transaction_type: string;
  status: string;
  notes: string | null;
}
export interface ReportCobrosResponse {
  summary: ReportCobrosSummary;
  by_method: ReportCobrosByMethod[];
  rows: ReportCobrosRow[];
}

// R-03: Cuentas Corrientes (Balance sheet)
export interface ReportCuentasCorrientesSummary {
  total_facturado: number;
  total_cobrado: number;
  saldo_neto: number;
  num_pacientes: number;
  num_con_deuda: number;
}
export interface ReportCuentasCorrientesRow {
  id: string;
  patient_name: string;
  phone_number: string;
  email: string;
  total_invoiced: number;
  total_paid: number;
  saldo: number;
}
export interface ReportCuentasCorrientesResponse {
  summary: ReportCuentasCorrientesSummary;
  rows: ReportCuentasCorrientesRow[];
}

// R-16: Deudores (Aging)
export interface ReportAgingSummary {
  total_deuda: number;
  num_deudores: number;
  bucket_0_30: number;
  bucket_31_60: number;
  bucket_61_90: number;
  bucket_90_plus: number;
}
export interface ReportAgingRow {
  id: string;
  patient_name: string;
  phone_number: string;
  email: string;
  total_debt: number;
  bucket_0_30: number;
  bucket_31_60: number;
  bucket_61_90: number;
  bucket_90_plus: number;
}
export interface ReportAgingResponse {
  summary: ReportAgingSummary;
  rows: ReportAgingRow[];
}

// R-04: Presupuestos Pendientes
export interface ReportPresupuestosSummary {
  num_presupuestos: number;
  total_potencial: number;
  dias_promedio: number;
  tasa_conversion: number;
}
export interface ReportPresupuestosRow {
  id: number;
  doc_no: string;
  created_at: string;
  patient_name: string;
  phone_number: string;
  total: number;
  currency: string;
  status: string;
  billing_status: string;
  days_pending: number;
}
export interface ReportPresupuestosResponse {
  summary: ReportPresupuestosSummary;
  rows: ReportPresupuestosRow[];
}

// R-05: Producción por Doctor
export interface ReportProduccionSummary {
  total_facturado: number;
  total_cobrado: number;
  num_doctores: number;
  ticket_promedio: number;
}
export interface ReportProduccionRow {
  doctor_id: string;
  doctor_name: string;
  currency: string;
  num_pacientes: number;
  num_facturas: number;
  total_facturado: number;
  total_cobrado: number;
  ticket_promedio: number;
}
export interface ReportProduccionResponse {
  summary: ReportProduccionSummary;
  rows: ReportProduccionRow[];
}

// R-06: Tratamientos Realizados
export interface ReportTratamientosSummary {
  total_tratamientos: number;
  total_facturado: number;
  precio_promedio: number;
  num_categorias: number;
}
export interface ReportTratamientosRow {
  service_name: string;
  category: string;
  cantidad: number;
  total_facturado: number;
  precio_promedio: number;
  pct_total?: number;
}
export interface ReportTratamientosResponse {
  summary: ReportTratamientosSummary;
  rows: ReportTratamientosRow[];
}

// R-07: Comparativo de Producción
export interface ReportComparativoRow {
  mes: string;
  mes_num: number;
  doctor_name: string;
  currency: string;
  total_facturado: number;
  total_cobrado: number;
  num_pacientes: number;
}
export interface ReportComparativoResponse {
  rows: ReportComparativoRow[];
}

// R-08: Honorarios
export interface ReportHonorariosSummary {
  total_base: number;
  total_honorarios: number;
  num_doctores: number;
  porcentaje_promedio: number;
}
export interface ReportHonorariosRow {
  doctor_id: string;
  doctor_name: string;
  currency: string;
  base_calculo: number;
  porcentaje: number;
  honorario_calculado: number;
}
export interface ReportHonorariosResponse {
  summary: ReportHonorariosSummary;
  rows: ReportHonorariosRow[];
}

// R-09: Nuevos Pacientes
export interface ReportNuevosPxSummary {
  num_nuevos: number;
  con_cita: number;
  sin_cita: number;
  tasa_conversion: number;
}
export interface ReportNuevosPxRow {
  id: string;
  name: string;
  email: string;
  phone_number: string;
  registration_date: string;
  first_appointment: string | null;
  total_appointments: number;
}
export interface ReportNuevosPxResponse {
  summary: ReportNuevosPxSummary;
  rows: ReportNuevosPxRow[];
}

// R-10: Pacientes Inactivos
export interface ReportPacientesInactivosSummary {
  total_inactivos: number;
  alta_medica: number;
  inactividad: number;
  con_deuda: number;
}
export interface ReportPacientesInactivosRow {
  id: string;
  patient_name: string;
  phone_number: string;
  email: string;
  alta_medica_date: string | null;
  last_activity_date: string | null;
  days_inactive: number | null;
  inactivity_reason: 'alta_medica' | 'inactividad';
  debt_uyu: number;
  debt_usd: number;
}
export interface ReportPacientesInactivosResponse {
  summary: ReportPacientesInactivosSummary;
  rows: ReportPacientesInactivosRow[];
}

// R-11: Tratamientos en Curso
export interface ReportTratamientosCursoSummary {
  total: number;
  en_curso: number;
  completados: number;
  tasa_completado: number;
  steps_done: number;
  steps_pending: number;
  steps_waiting: number;
  steps_alert: number;
}
export interface TratamientoStep {
  step_position: number;
  step_name: string;
  milestone_status: string;
}
export interface ReportTratamientosCursoRow {
  id: string;
  patient_name: string;
  phone_number: string;
  service_name: string;
  category: string;
  doctor_name: string;
  started_at: string | null;
  status: string;
  total_steps: number;
  done_steps: number;
  pending_steps: number;
  waiting_steps: number;
  alert_steps: number;
  days_active: number | null;
  days_since_last_step: number | null;
  steps_detail: TratamientoStep[];
}
export interface ReportTratamientosCursoResponse {
  summary: ReportTratamientosCursoSummary;
  rows: ReportTratamientosCursoRow[];
}

// R-12: Análisis de Citas (Ocupación de Agenda)
export interface ReportOcupacionSummary {
  total_citas: number;
  completadas: number;
  confirmadas: number;
  canceladas: number;
  no_shows: number;
  con_presupuesto: number;
  con_sesion: number;
  sin_atender: number;
  tasa_completadas: number;
  tasa_canceladas: number;
  tasa_con_presupuesto: number;
  duracion_promedio_min: number;
  /** Citas atendidas (completed, attended_late, arrived_late): la base de `tasa_sin_turno`.
   *  Los campos de "sin turno" faltan contra un workflow anterior al script 182. */
  atendidas?: number;
  /** Atendidas de pacientes que vinieron sin turno (`appointments.is_walk_in`). */
  sin_turno?: number;
  /** Todas las citas sin turno del período, en cualquier estado. */
  sin_turno_total?: number;
  /** `sin_turno / atendidas`, en %. */
  tasa_sin_turno?: number;
}
export interface ReportOcupacionByStatus {
  status: string;
  count: number;
  pct: number;
}
export interface ReportOcupacionByDoctor {
  doctor_name: string;
  total: number;
  completed: number;
  arrived: number;
  in_progress: number;
  confirmed: number;
  scheduled: number;
  no_show: number;
  cancelled: number;
  tasa_completadas: number;
}
export interface ReportOcupacionByPeriod {
  periodo: string;
  total: number;
  completed: number;
  arrived: number;
  in_progress: number;
  confirmed: number;
  scheduled: number;
  no_show: number;
  cancelled: number;
}
export interface ReportOcupacionByCalendar {
  calendar_name: string;
  total: number;
  completed: number;
  arrived: number;
  in_progress: number;
  confirmed: number;
  scheduled: number;
  no_show: number;
  cancelled: number;
  tasa: number;
}
export interface ReportOcupacionRow {
  id: number;
  start_datetime: string;
  end_datetime: string;
  duration_min: number;
  patient_name: string;
  patient_phone: string;
  doctor_name: string;
  calendar_name: string;
  service_name: string | null;
  status: string;
  cancellation_reason: string | null;
  has_quote: boolean;
  has_session: boolean;
  /** El paciente vino sin turno (`appointments.is_walk_in`). Falta contra un workflow anterior. */
  is_walk_in?: boolean;
  periodo: string;
}
export interface ReportOcupacionResponse {
  summary: ReportOcupacionSummary;
  by_status: ReportOcupacionByStatus[];
  by_doctor: ReportOcupacionByDoctor[];
  by_period: ReportOcupacionByPeriod[];
  by_calendar: ReportOcupacionByCalendar[];
  rows: ReportOcupacionRow[];
}

// R-13: Cancelaciones
export interface ReportCancelacionesSummary {
  total: number;
  top_reason: string;
  top_reason_label: string;
  top_doctor: string;
  top_patient: string;
  top_service: string;
}
export interface ReportCancelacionesByReason {
  reason: string;
  label: string;
  count: number;
  pct: number;
}
export interface ReportCancelacionesByDoctor {
  doctor_name: string;
  count: number;
  pct: number;
}
export interface ReportCancelacionesByPatient {
  patient_name: string;
  phone_number: string;
  count: number;
}
export interface ReportCancelacionesByService {
  service_name: string;
  count: number;
  pct: number;
}
export interface ReportCancelacionesByCalendar {
  calendar_name: string;
  count: number;
  pct: number;
}
export interface ReportCancelacionesByPeriod {
  periodo: string;
  count: number;
}
export interface ReportCancelacionesRow {
  id: number;
  start_datetime: string;
  patient_name: string;
  phone_number: string;
  doctor_name: string;
  calendar_name: string;
  service_name: string | null;
  cancellation_reason: string | null;
}
export interface ReportCancelacionesResponse {
  summary: ReportCancelacionesSummary;
  by_reason: ReportCancelacionesByReason[];
  by_doctor: ReportCancelacionesByDoctor[];
  by_patient: ReportCancelacionesByPatient[];
  by_service: ReportCancelacionesByService[];
  by_calendar: ReportCancelacionesByCalendar[];
  by_period: ReportCancelacionesByPeriod[];
  rows: ReportCancelacionesRow[];
}

// R-14: Ingresos por Período
export interface ReportIngresosSummary {
  total_cobrado: number;
  num_cobros: number;
  num_transacciones: number;
  promedio_periodo: number;
  mejor_periodo: string;
}
export interface ReportIngresosRow {
  periodo: string;
  currency: string;
  total_cobrado: number;
  num_cobros: number;
  promedio: number;
}
export interface ReportIngresosResponse {
  summary: ReportIngresosSummary;
  rows: ReportIngresosRow[];
}

// R-15: Facturación vs Cobranza
export interface ReportFactCobranzaSummary {
  total_facturado: number;
  total_cobrado: number;
  pendiente: number;
  pct_cobrado: number;
}
export interface ReportFactCobranzaRow {
  mes: string;
  currency: string;
  total_facturado: number;
  total_cobrado: number;
  pendiente: number;
  pct_cobrado: number;
}
export interface ReportFactCobranzaResponse {
  summary: ReportFactCobranzaSummary;
  rows: ReportFactCobranzaRow[];
}

// R-17: Ingresos por Tratamiento
export interface ReportServiciosSummary {
  total_servicios: number;
  total_facturado: number;
  total_sesiones: number;
  precio_promedio: number;
  servicio_top: string;
}
export interface ReportServiciosRow {
  id: string;
  service_name: string;
  category: string;
  is_flow: boolean;
  num_facturas: number;
  total_facturado: number;
  precio_promedio: number;
  num_presupuestos: number;
  num_sesiones: number;
  num_tratamientos: number;
  pct_total: number;
}
export interface ReportServiciosResponse {
  summary: ReportServiciosSummary;
  rows: ReportServiciosRow[];
}

// R-18: Gastos Operativos
export interface ReportGastosSummary {
  total_misc: number;
  total_facturado: number;
  total_pagado: number;
  total_deuda: number;
  num_misc: number;
  num_invoices: number;
  top_category: string;
  top_supplier: string;
  top_debtor: string;
}
export interface ReportGastosByCategory {
  category: string;
  amount: number;
  pct: number;
}
export interface ReportGastosBySupplier {
  supplier_id: string;
  supplier_name: string;
  rut: string | null;
  total: number;
  paid: number;
  pending: number;
  invoices: number;
}
export interface ReportGastosByPeriod {
  periodo: string;
  misc: number;
  facturas: number;
  total: number;
}
export interface ReportGastosByService {
  service: string;
  amount: number;
}
export interface ReportGastosByPaymentState {
  state: string;
  count: number;
  total: number;
}
export interface ReportGastosMiscRow {
  id: number;
  doc_no: string;
  date: string;
  category_name: string;
  category_id: number;
  entity_name: string;
  amount: number;
  currency: string;
  status: string;
  payment_method: string;
  notes: string | null;
}
export interface ReportGastosInvoiceRow {
  id: number;
  doc_no: string;
  date: string;
  supplier_id: string;
  supplier_name: string;
  supplier_rut: string | null;
  total: number;
  paid_amount: number;
  pending_amount: number;
  currency: string;
  payment_state: string;
  invoice_status: string;
  due_date: string | null;
  notes: string | null;
  top_service: string | null;
}
export interface ReportGastosResponse {
  summary: ReportGastosSummary;
  by_category: ReportGastosByCategory[];
  by_supplier: ReportGastosBySupplier[];
  by_supplier_debt: ReportGastosBySupplier[];
  by_period: ReportGastosByPeriod[];
  by_service: ReportGastosByService[];
  by_payment_state: ReportGastosByPaymentState[];
  misc_rows: ReportGastosMiscRow[];
  invoice_rows: ReportGastosInvoiceRow[];
}

// R-19: Estado de Resultados
export interface ReportEstadoResultadoLinea {
  concepto: string;
  total: number;
  pct_total: number;
}
export interface ReportEstadoResultadoResponse {
  ingresos: { total: number; lineas: ReportEstadoResultadoLinea[] };
  gastos: { total: number; lineas: ReportEstadoResultadoLinea[] };
  resultado: { neto: number; margen: number };
}

// R-20: KPIs Clínica
export interface ReportKPIsResponse {
  total_cobrado: number;
  nuevos_pacientes: number;
  tasa_retencion: number;
  tasa_ocupacion: number;
  ticket_promedio: number;
  total_gastos: number;
}

// R-21: Balance Mensual (Producido / Cobrado / Pendiente por médico)
export interface ReportBalanceMensualPatientGroup {
  id: string;
  name: string;
}
export interface ReportBalanceMensualProducidoRow {
  fecha: string;
  doctor_id: string;
  doctor_name: string;
  patient_name: string;
  service_name: string;
  invoice_doc_no: string;
  currency: string;
  importe: number;
  // Only populated when the request filtered by patient group — the group(s)
  // (among those requested) that this row's patient belongs to
  patient_groups?: ReportBalanceMensualPatientGroup[];
}
export interface ReportBalanceMensualCobradoRow {
  fecha: string;
  doctor_id: string;
  doctor_name: string;
  patient_name: string;
  invoice_doc_no: string;
  payment_method: string;
  currency: string;
  importe: number;
  patient_groups?: ReportBalanceMensualPatientGroup[];
}
export interface ReportBalanceMensualPendienteRow {
  doctor_id: string;
  doctor_name: string;
  currency: string;
  total_facturado: number;
  total_cobrado: number;
  saldo: number;
}
// Same shape as ReportBalanceMensualPendienteRow, broken down further by
// patient group — only present when the request filtered by patient group
export interface ReportBalanceMensualPendienteGrupoRow extends ReportBalanceMensualPendienteRow {
  group_id: string;
  group_name: string;
}
// Totales por moneda — nunca se suman importes de monedas distintas
export interface ReportBalanceMensualSummaryCurrencyRow {
  currency: string;
  total_producido: number;
  total_cobrado: number;
  total_pendiente: number;
}
export interface ReportBalanceMensualSummary {
  by_currency: ReportBalanceMensualSummaryCurrencyRow[];
  num_doctores: number;
}
// ── Resumen (pestaña Resumen + 1ra hoja de exportación) ──────────────────────
// Totales precalculados por el workflow. Los grupos salen del servicio
// facturado (group_services), no del paciente; "atribución completa": una
// línea/pago cuya factura toca varios grupos suma a cada uno, y lo que no
// pertenece a ningún grupo cae en "Sin grupo" (group_id: null).
export interface ReportBalanceMensualResumenDoctorRow {
  doctor_id: string | null;
  doctor_name: string;
  currency: string;
  total: number;
}
export interface ReportBalanceMensualResumenCurrencyRow {
  currency: string;
  total: number;
}
export interface ReportBalanceMensualResumenGrupoRow {
  group_id: string | null;
  group_name: string;
  currency: string;
  total: number;
}
export interface ReportBalanceMensualResumen {
  producido_por_doctor: ReportBalanceMensualResumenDoctorRow[];
  cobrado_total: ReportBalanceMensualResumenCurrencyRow[];
  cobrado_por_grupo: ReportBalanceMensualResumenGrupoRow[];
  producido_por_grupo: ReportBalanceMensualResumenGrupoRow[];
}
export interface ReportBalanceMensualResponse {
  summary: ReportBalanceMensualSummary;
  producido: ReportBalanceMensualProducidoRow[];
  cobrado: ReportBalanceMensualCobradoRow[];
  pendiente: ReportBalanceMensualPendienteRow[];
  pendiente_por_grupo?: ReportBalanceMensualPendienteGrupoRow[];
  // Optional: puede faltar si el workflow aún no fue desplegado — el frontend
  // reconstruye el resumen client-side en ese caso
  resumen?: ReportBalanceMensualResumen;
}

// ── Licensing ────────────────────────────────────────────────────────────────

export type AiAccessLevel = 'full' | 'doctors_only' | 'none';
export type SubscriptionType = 'monthly' | 'annual' | 'custom';

export interface LicensePayload {
  licenseId: string;
  version: number;
  subscriptionType: SubscriptionType;
  startDate: string;
  endDate: string;
  maxDoctors: number;
  maxReceptionists: number;
  maxAdmins: number;
  maxSuperAdmins: number;
  maxMonthlyNewPatients: number;
  aiAccess: AiAccessLevel;
  issuedAt: string;
  notes?: string;
}

export type MedicalInstructionTemplate = {
  id?: string;
  name: string;
  description?: string;
  content_html: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type PatientMedicalInstruction = {
  id?: string;
  patient_id: string;
  fecha: string;
  numero_diente?: number | null;
  doctor_id: string | null;
  doctor_name?: string;
  template_id?: string;
  template_name?: string;
  content_html: string;
  created_at?: string;
  updated_at?: string;
};

export type PrescriptionTemplate = {
  id?: string;
  name: string;
  description?: string;
  content_html: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type PrescriptionItem = {
  id?: string;
  orden?: number;
  /** FK a catalogo_medicamentos. Null si el fármaco se escribió libre. */
  medicamento_id?: string | null;
  /** Nombre denormalizado — la receta sobrevive al borrado del catálogo. */
  medicamento_texto: string;
  presentacion?: string;
  dosis?: string;
  via_administracion?: string;
  frecuencia?: string;
  duracion_dias?: number | null;
  cantidad?: string;
  fecha_inicio?: string;
  fecha_fin?: string | null;
  indicaciones?: string;
  /** True ⇒ la línea se refleja en los medicamentos de la anamnesis, con su período. */
  registrar_en_anamnesis: boolean;
};

export type PatientPrescription = {
  id?: string;
  patient_id: string;
  fecha: string;
  doctor_id: string | null;
  doctor_name?: string;
  template_id?: string;
  template_name?: string;
  diagnostico?: string;
  notas?: string;
  items: PrescriptionItem[];
  /** HTML final ya interpolado — fuente de verdad al reimprimir. */
  content_html: string;
  created_at?: string;
  updated_at?: string;
};

export type CreateLicenseInput = Omit<LicensePayload, 'licenseId' | 'version' | 'issuedAt'>;

export interface Subscription {
  id: string;
  licenseId: string;
  subscriptionType: SubscriptionType;
  startDate: string;
  endDate: string;
  maxDoctors: number;
  maxReceptionists: number;
  maxAdmins: number;
  maxSuperAdmins: number;
  maxMonthlyNewPatients: number;
  aiAccess: AiAccessLevel;
  issuedAt: string;
  notes?: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Portal del paciente (/my-profile) — ver docs/patient-portal.md
// ---------------------------------------------------------------------------

/**
 * Datos públicos de la clínica que alimentan la landing /patient-login.
 * Los sirve un endpoint sin autenticación — nunca debe incluir datos sensibles.
 */
export type PublicClinicInfo = {
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  /**
   * Logo de la clínica: data URI si el endpoint lo devuelve así, o la URL del
   * webhook binario `/clinic/logo` (el mismo que usan los reportes). La landing
   * sólo cae al isotipo de Invoke IA si la imagen **falla al cargar**.
   */
  logo_url: string | null;
  /** Video de bienvenida. `null` ⇒ el genérico de Invoke IA. */
  welcome_video_url: string | null;
  /** Texto del hero. `null` ⇒ copy por defecto traducido. */
  welcome_message: string | null;
  /** `false` ⇒ la clínica no habilitó el portal; la landing muestra el aviso. */
  patient_portal_enabled: boolean;
  /** `false` ⇒ el paciente puede consultar pero no reservar. */
  online_booking_enabled: boolean;
  /**
   * `true` ⇒ el portal es exclusivamente para reservar: se pide el identificador
   * y se pasa a la agenda, sin OTP ni acceso al perfil.
   */
  appointments_only: boolean;
  /**
   * `true` ⇒ el paciente elige servicios en un paso previo a la fecha y hora.
   * `false` ⇒ toda reserva se crea con `default_service`.
   */
  service_selection_enabled: boolean;
  /**
   * `true` ⇒ el portal muestra precios y duraciones. Es sólo presentación: la
   * duración de los servicios dimensiona el hueco de la agenda en cualquier caso.
   */
  show_pricing: boolean;
  /**
   * Servicio con el que se crea la reserva cuando el paciente no elige ninguno.
   * `null` ⇒ la cita se crea sin servicio y con la duración genérica.
   */
  default_service: BookableService | null;
  /** Unidad de la ventana de reserva. Ver `getBookingLimitDate`. */
  booking_window_unit: PatientBookingWindowUnit;
  /** Tamaño de la ventana de reserva, en `booking_window_unit`. */
  booking_window_value: number;
  /**
   * `true` ⇒ al terminar una reserva nueva se muestra el aviso de seña
   * (`deposit_notice_html`). Ver `src/lib/patient-deposit-notice.ts`.
   */
  deposit_notice_enabled: boolean;
  /** Horas para abonar la seña desde la reserva. Sólo informativo. */
  deposit_hours: number;
  /** HTML del aviso, con variables `{{...}}` sin reemplazar. */
  deposit_notice_html: string | null;
  /** Horarios de atención de la clínica, si no están cargados por sede. */
  schedules?: PublicClinicSchedule[];
};

/**
 * Servicio tal como lo ve un paciente al reservar. Es una proyección mínima del
 * catálogo: sólo lo que hace falta para elegir y para dimensionar la cita.
 *
 * `price` y `currency` son opcionales porque el backend los omite cuando la
 * clínica eligió no mostrar precios — si no se muestran, tampoco se exponen en
 * un endpoint sin token.
 */
export type BookableService = {
  id: string;
  name: string;
  description?: string | null;
  duration_minutes: number;
  price?: number | null;
  currency?: CurrencyCode | null;
  /**
   * El servicio tiene imagen cargada. Lo resuelve el backend contra
   * `image_drive_file_id`, que es la fuente de verdad. Ausente ⇒ no se sabe, y
   * entonces se pide la imagen igual: mejor un 204 de más que esconder una
   * imagen que sí existe.
   */
  has_image?: boolean;
  /** Cache-buster de la imagen: cambia cada vez que se reemplaza. */
  image_updated_at?: string | null;
};

/**
 * Sede tal como la ve un visitante del portal, desde `/sedes_noauth`.
 * Los horarios se piden aparte, a `/schedules_noauth?sede_id=`.
 */
export type PublicSede = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  schedules: PublicClinicSchedule[];
};

export type PublicClinicSchedule = {
  /** 0 = domingo … 6 = sábado */
  day_of_week: number;
  start_time: string;
  end_time: string;
};

/** Respuesta de POST /api/auth/patient/identify. Nunca trae datos del paciente. */
export type PatientIdentifyResponse = {
  found: boolean;
  /**
   * Sólo cuando `found`. Decide si se le pide OTP para entrar al portal o si se
   * lo manda directo a reservar (ver docs/patient-portal.md §3).
   */
  has_upcoming_appointments?: boolean;
  /** users.id — necesario para reservar sin sesión. Sólo cuando `found`. */
  user_id?: string | null;
  /** Nombre del paciente, para saludarlo antes de pedirle el código. */
  name?: string | null;
  /** El paciente existe pero no tiene email cargado: hay que pedírselo antes de enviar el código. */
  needs_email: boolean;
  /** Email enmascarado (j***z@gmail.com) para que el usuario confirme el destino. */
  masked_email: string | null;
};

/** Respuesta de POST /api/auth/patient/send-code. */
export type PatientSendCodeResponse = {
  sent: boolean;
  masked_email: string | null;
  /** Vigencia del código en segundos (600 = 10 min). */
  expires_in?: number;
  /**
   * `true` cuando el backend rechazó el reenvío por rate-limit: ya hay un
   * código vigente en la casilla del paciente. No es un error — hay que dejarlo
   * escribir el que recibió.
   */
  already_sent?: boolean;
  /** Segundos que faltan para poder pedir otro código. */
  retry_after?: number;
};

/** Respuesta de POST /api/auth/patient/verify-code. El token es el mismo JWT que emite /api/auth/login. */
export type PatientVerifyCodeResponse = {
  token: string;
  user: Pick<User, 'id' | 'name' | 'email'>;
  /** true cuando el paciente se acaba de registrar: el portal le abre la reserva de cita. */
  is_new?: boolean;
};

/** Cuerpo de POST /api/auth/patient/register. Sólo name y email son obligatorios. */
export type PatientRegisterPayload = {
  name: string;
  email: string;
  /** Opcional: sirve para que la clínica pueda contactarlo, pero no bloquea el registro. */
  phone?: string;
  identity_document?: string;
  birth_date?: string;
  address?: string;
};

export type PatientRegisterResponse = PatientSendCodeResponse & {
  created: boolean;
  user_id: string;
  name?: string;
  email?: string;
};

/**
 * Ajustes de Configuración → Preferencias de Clínica (tabla `clinic_preferences`).
 * Se cargan una única vez tras el login y se leen desde el store; no se piden
 * en cada pantalla de venta.
 */
export type ClinicPreferences = {
  /** FALSE ⇒ ninguna pantalla de venta muestra campo de descuento. */
  discounts_enabled: boolean;
  /** Dónde se aplica el descuento. Excluyente: o por servicio, o sobre el documento. */
  discount_scope: DiscountScope;
  /** Porcentaje precargado en el campo. 0 ⇒ el campo arranca vacío. */
  default_discount_pct: number;
  /** Tope que el formulario deja guardar, en % sobre la base. 100 ⇒ sin tope. */
  max_discount_pct: number;
  /** TRUE ⇒ el formulario de pacientes exige un documento de identidad no vacío. */
  identity_document_required: boolean;
  /**
   * Estados de cita que exigen que el paciente tenga documento de identidad:
   * sin él, `update_status` rechaza el cambio (`identity_document_missing`).
   * Vacío ⇒ sin restricción. Nunca incluye `cancelled`. Independiente de
   * `identity_document_required`.
   */
  identity_document_warn_statuses: AppointmentStatus[];
  /**
   * TRUE ⇒ un paciente puede compartir teléfono con otro: el alta solo
   * advierte de quién lo tiene y pide confirmación. FALSE ⇒ se bloquea. El
   * correo siempre es único.
   */
  allow_duplicate_phone: boolean;
};

/** Ficha que ya usa el correo/teléfono que se intenta guardar (respuesta de `/users/upsert`). */
export interface DuplicateContactOwner {
  id: string;
  name: string;
  is_active: boolean;
  /** Documento de identidad (o RUT) para distinguir homónimos y familiares. */
  document?: string | null;
  birth_date?: string | null;
  phone_number?: string | null;
  is_dependent?: boolean;
  /** Tutor, si la ficha es de un dependiente. */
  responsible_name?: string | null;
  /** Tiene el rol paciente: solo esas fichas se pueden elegir para una cita. `undefined` = el backend no lo informó. */
  is_patient?: boolean;
  /**
   * Puede pasar a depender de quien se está guardando, cediéndole este contacto: es paciente,
   * no es dependiente ni tiene dependientes y no entra al portal. `undefined` = el backend no lo informó.
   */
  adoptable?: boolean;
}

/** Campo por el que una ficha existente coincide con el alta en curso. */
export type PatientMatchField = 'identity_document' | 'phone' | 'email';

/** Dueños del contacto repetido, por campo. */
export type DuplicateContactOwners = Partial<Record<PatientMatchField, DuplicateContactOwner[]>>;

/** `unique_conflict` de `/users/upsert`: campos que no se pueden repetir y, si se sabe, quién los tiene. */
export interface UniqueConflict {
  conflictedFields: string[];
  owners: DuplicateContactOwners;
}

/** `days`: desde hoy. `months`: meses calendario, el actual cuenta como el primero. */
export type PatientBookingWindowUnit = 'days' | 'months';

/** Ajustes de Configuración → Portal del Paciente. */
export type PatientPortalConfig = {
  patient_portal_enabled: boolean;
  online_booking_enabled: boolean;
  appointments_only: boolean;
  /** El paciente elige los servicios de su reserva. */
  service_selection_enabled: boolean;
  /**
   * Servicio con el que se crea la reserva cuando el paciente no elige.
   * Cadena vacía ⇒ sin servicio por defecto.
   */
  default_service_id: string;
  /** Muestra precios y duraciones en el portal. Sólo presentación. */
  show_pricing: boolean;
  /** Hasta qué fecha puede reservar el paciente. Ver `getBookingLimitDate`. */
  booking_window_unit: PatientBookingWindowUnit;
  booking_window_value: number;
  welcome_video_url: string;
  welcome_message: string;
  /** Aviso de seña al terminar una reserva nueva. Apagado por defecto. */
  deposit_notice_enabled: boolean;
  /** Horas para abonar la seña (1-72). */
  deposit_hours: number;
  /** HTML del aviso (plantilla `PORTAL_DEPOSIT_NOTICE`). */
  deposit_notice_html: string;
};

export type PatientAiActionType = 'open_booking' | 'open_tab' | 'none';

export type PatientAiAction = {
  type: PatientAiActionType;
  payload?: { tab?: string; appointment_id?: string } | null;
};

/** Respuesta de POST /ai/patient/query — misma forma que DoctorAiQueryResponse. */
export type PatientAiQueryResponse = {
  answer?: string;
  output?: string;
  speak_text?: string;
  suggestions?: string[];
  action?: PatientAiAction | null;
};

// ─── Órdenes de estudio ──────────────────────────────────────────────────────

/**
 * Los nueve estados de la orden (migración 179). De `scheduled` a `completed` los mueven las citas;
 * el resto, una persona. Ver `src/constants/study-order-status.ts`.
 */
export type StudyOrderStatus =
  | 'draft'
  | 'confirmed'
  | 'pending_scheduling'
  | 'scheduled'
  | 'patient_present'
  | 'in_execution'
  | 'completed'
  | 'delivered'
  | 'cancelled';

/** El estado con el que se agrupa la bandeja: hoy es el mismo que el guardado. */
export type StudyOrderBoardStatus = StudyOrderStatus;

/** Tipo de opción del formulario, tal como vive en `study_order_options`. */
export type StudyOrderOptionKind = 'modifier' | 'text' | 'region_group' | 'delivery';

export type StudyOrderOptionInput = 'checkbox' | 'radio' | 'text' | 'textarea' | 'date';

export interface StudyOrderOption {
  id: string;
  option_kind: StudyOrderOptionKind;
  code: string;
  label: string;
  /** Ámbito sección: `miscellaneous_categories.code`. */
  section_code?: string | null;
  /** Ámbito línea: sólo aplica a este servicio. */
  service_id?: string | null;
  /** Agrupa opciones afines: tecnica, arcada, espesor, borde, indicacion_clinica. */
  group_code?: string | null;
  input_type: StudyOrderOptionInput;
  sort_order: number;
}

/** Sección del formulario = categoría del catálogo. */
export interface StudyOrderSection {
  code: string;
  name: string;
  color?: string | null;
  sort_order: number;
  services: StudyOrderCatalogService[];
}

export interface StudyOrderCatalogService {
  id: string;
  name: string;
  section_code: string;
  duration_minutes?: number | null;
  description?: string | null;
}

/** Respuesta de GET /study-orders/options — todo lo que el formulario necesita. */
export interface StudyOrderFormOptions {
  sections: StudyOrderSection[];
  modifiers: StudyOrderOption[];
  texts: StudyOrderOption[];
  region_groups: StudyOrderOption[];
  delivery: StudyOrderOption[];
}

export interface StudyOrderItem {
  id: string;
  study_order_id: string;
  service_id: string;
  service_name: string;
  section_code: string;
  sort_order: number;
  quantity: number;
  /** `{"tecnica":["frankfort"],"arcada":["escaneo-superior"]}` */
  modifiers: Record<string, string[]>;
  notes?: string | null;
  is_cancelled: boolean;
  /** Derivado: la línea ya tiene una cita viva que la cubre. */
  is_scheduled?: boolean;
  /** Derivado: la cita que la cubre ya fue atendida. */
  is_completed?: boolean;
}

/** Cita asociada a una orden, en la forma reducida que muestra el detalle. */
export interface StudyOrderAppointment {
  id: string;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  calendar_source_id?: string | null;
  calendar_name?: string | null;
  sede_name?: string | null;
  /** El derivador. En Clínica Imagen la cita va a nombre de quien derivó. */
  doctor_id?: string | null;
  doctor_name?: string | null;
  summary?: string | null;
  notes?: string | null;
  color?: string | null;
  cancellation_reason?: string | null;
  cancellation_note?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  imported_from_google?: boolean;
  /** Necesario para propagar a Google un cambio de estado hecho desde la orden. */
  google_event_id?: string | null;
  quote_id?: string | null;
  service_ids: string[];
  services?: Array<{ id: string; name: string; duration_minutes?: number | null }>;
  /** Sesión clínica que cerró la cita, si ya se registró. */
  session?: {
    id: string;
    doctor_id?: string | null;
    doctor_name?: string | null;
    fecha_sesion?: string | null;
    procedimiento_realizado?: string | null;
    diagnostico?: string | null;
  } | null;
}

/**
 * Ficha del paciente que acompaña al detalle de la orden. Sólo datos básicos:
 * la pestaña sirve para saber a quién se atiende, no cuánto debe.
 */
/** Odontólogo derivador con cuenta en Invoke. */
export interface StudyOrderDoctor {
  id: string;
  name: string;
  email?: string | null;
  phone_number?: string | null;
  alternative_phone?: string | null;
  identity_document?: string | null;
  rut?: string | null;
  address?: string | null;
  is_active?: boolean;
}

export interface StudyOrderPatient {
  id: string;
  name: string;
  identity_document?: string | null;
  internal_id?: string | null;
  email?: string | null;
  phone_number?: string | null;
  alternative_phone?: string | null;
  address?: string | null;
  birthday?: string | null;
  sex?: string | null;
  is_active?: boolean;
  mutual_society_name?: string | null;
  assigned_doctor_name?: string | null;
}

/** Un renglón de la bitácora: qué pasó, quién lo hizo y cuándo. */
export type StudyOrderEventType =
  | 'created' | 'updated' | 'submitted' | 'acknowledged'
  | 'scheduled' | 'rescheduled' | 'appointment_updated' | 'appointment_cancelled'
  | 'session_saved' | 'completed' | 'reopened' | 'cancelled'
  | 'link_created' | 'patient_booked' | 'review_updated' | 'lab_request_failed'
  | 'assigned' | 'unassigned'
  /** Cambio de estado: `metadata.from` → `metadata.to`. */
  | 'status_changed';

/** En calidad de qué actuó quien generó el evento. */
export type StudyOrderActorRole = 'clinic' | 'doctor' | 'patient' | 'assistant' | 'system';

/** Por dónde entró la orden: la creó un usuario en el portal o el agente de WhatsApp a partir de una foto o PDF. */
export type StudyOrderSource = 'portal' | 'whatsapp';

/** Canal por el que llegó el pedido. `portal` no se elige: lo pone la base si la cargó el propio odontólogo. */
export type StudyOrderChannel = 'phone' | 'in_person' | 'whatsapp' | 'email' | 'portal';
/** Filtro de la bandeja: un canal, o `none` para las órdenes sin canal registrado. */
export type StudyOrderChannelFilter = StudyOrderChannel | 'none';

/** Un original (foto o PDF) que el usuario mandó por WhatsApp. El archivo se pide aparte, con sesión. */
export interface WhatsappIntakeFile {
  id: string;
  file_name: string;
  mime_type?: string | null;
  web_view_link?: string | null;
  thumbnail_link?: string | null;
  created_at?: string | null;
}

export interface WhatsappIntakeWarning {
  code: string;
  detail?: string | null;
}

/** Lo que recepción necesita para auditar una orden que llegó por WhatsApp. */
export interface StudyOrderWhatsappInfo {
  intake_id: string;
  /** `import`: la orden la subió recepción desde Invoke (sin teléfono). */
  channel?: StudyOrderIntakeChannel;
  /** Quién importó la orden (solo `channel = import`). */
  imported_by_name?: string | null;
  phone?: string | null;
  received_at: string;
  warnings: WhatsappIntakeWarning[];
  extraction_meta?: Record<string, unknown> | null;
  /** Borrador de una derivación: al enviarlo reemplaza a esta orden del agente (la anula y le pasa sus citas). */
  replaces_order_number?: string | null;
  files: WhatsappIntakeFile[];
}

/** Tipo de punto a revisar que dejó el asistente al leer la orden (WhatsApp o importada). */
export type StudyOrderReviewCode =
  | 'handoff_reason' | 'low_confidence' | 'not_in_catalog' | 'unreadable'
  | 'unplaced' | 'possibly_incomplete' | 'no_signature' | 'old_order'
  | 'read_failed' | 'invalid_document' | 'patient_match' | 'duplicate';

/** De dónde llegaron los originales de la orden. */
export type StudyOrderIntakeChannel = 'whatsapp' | 'import';

/**
 * Carga asistida ("Importar orden"): lo que se leyó de la foto de la orden, listo para el
 * formulario. No se guarda nada: el formulario se abre con estos datos y la persona decide.
 */
/** `ok`: leído con confianza (solo informa); `warn`: dudoso; `error`: ilegible o muy dudoso. */
export type StudyOrderReadLevel = 'ok' | 'warn' | 'error';

/** Una marca sobre un dato leído: verde (`ok`), amarilla (`warn`, dudoso) o roja (`error`, ilegible). */
export interface StudyOrderReadMark {
  id: string;
  code: StudyOrderReviewCode | string;
  field: string;
  label: string;
  level: StudyOrderReadLevel;
  value_read?: string | null;
  confidence?: number | null;
  detail?: string | null;
  section_code?: string | null;
  /** `attachment_id` es 'front' o 'back'. */
  source?: StudyOrderReviewSource | null;
}

export interface StudyOrderReadPrefill {
  patient: { id: string | null; name: string; document: string; phone: string; email: string };
  /** El doctor de la clínica que coincide con el nombre de la orden; null si no hay uno solo. */
  doctor?: { id: string; name: string } | null;
  /** Siempre vacío en la carga asistida: el doctor se elige de la lista (queda por compatibilidad). */
  referring_doctor_name: string;
  items: Array<{ service_id: string; notes: string }>;
  /** Por id de servicio y grupo. */
  item_modifiers: Record<string, Record<string, string[]>>;
  section_modifiers: Record<string, Record<string, string[]>>;
  regions: Record<string, string[]>;
  texts: Record<string, string>;
  delivery_methods: string[];
}

export interface StudyOrderRead {
  prefill: StudyOrderReadPrefill;
  marks: StudyOrderReadMark[];
  summary: { items_total: number; warn: number; error: number; patient_found: boolean };
}

export type StudyOrderReviewStatus = 'pending' | 'confirmed' | 'corrected' | 'dismissed';

/** Recuadro sobre una imagen o página, de 0 a 1000 en cada eje (0,0 arriba a la izquierda). */
export interface NormalizedBox {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

/**
 * Dónde leyó el asistente un dato en los originales de la orden (lecturas desde so-extraction-v4).
 * `box` es aproximado y puede faltar; `zone` y `quote` ayudan a encontrarlo igual.
 */
export interface StudyOrderReviewSource {
  /** Id del original (attachments.id), el mismo de `WhatsappIntakeFile.id`. */
  attachment_id?: string | null;
  /** Página dentro del archivo, desde 1. */
  page?: number | null;
  box?: NormalizedBox | null;
  /** Parte del formulario donde está ("Datos del paciente", "Intraorales"...). */
  zone?: string | null;
  /** Lo que dice ahí, tal cual. */
  quote?: string | null;
}

/**
 * Algo que el agente no tuvo claro al leer la orden y que una persona revisa contra el original.
 * `blocking`: borrador creado al derivar, no se puede enviar con alguno pendiente.
 */
export interface StudyOrderReviewItem {
  id: string;
  code: StudyOrderReviewCode | string;
  field: string;
  /** Qué dato es, tal como lo describe el agente (en español). */
  label: string;
  value_read?: string | null;
  /** Entre 0 y 1. Postgres la devuelve como número o texto. */
  confidence?: number | string | null;
  detail?: string | null;
  /** Sección del formulario donde está el dato (estudios, opciones, piezas, textos). Nulo en el resto. */
  section_code?: string | null;
  /** Dónde está el dato en los originales. Nulo en puntos generales y en lecturas anteriores a v4. */
  source?: StudyOrderReviewSource | null;
  blocking: boolean;
  status: StudyOrderReviewStatus;
  /** Solo en la carga asistida: amarillo (dudoso) o rojo (ilegible). Sin él, la marca ámbar de siempre. */
  level?: StudyOrderReadLevel;
  resolution_note?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

/** Resultado de marcar puntos a revisar: los que cambiaron y cuántos bloqueantes quedan. */
export interface StudyOrderReviewUpdateResult {
  order_id: string;
  status: StudyOrderReviewStatus;
  item_ids: string[];
  updated: number;
  pending_blocking: number;
}

export interface StudyOrderEvent {
  id: string;
  event_type: StudyOrderEventType;
  /** Nulo cuando no hay persona: el paciente por el link, o el cron. */
  actor_id?: string | null;
  actor_kind: 'user' | 'patient' | 'system';
  actor_name?: string | null;
  actor_role?: StudyOrderActorRole | null;
  appointment_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

export type StudyOrderImageSide = 'front' | 'back';

/** Frente o dorso de una orden cargada a mano (public.attachments). */
export interface StudyOrderImage {
  id: string;
  side: StudyOrderImageSide;
  file_name: string;
  mime_type?: string | null;
}

export interface StudyOrder {
  id: string;
  order_number: string;
  /** Opcional: las órdenes de WhatsApp no se vinculan a ningún doctor. */
  doctor_id?: string | null;
  doctor_name?: string | null;
  source?: StudyOrderSource;
  channel?: StudyOrderChannel | null;
  /** La orden en papel no tiene dorso (o ya está en el archivo del frente). */
  has_no_back?: boolean | null;
  /** Doctor tal como figura en el papel (órdenes de WhatsApp). Sólo referencia. */
  referring_doctor_name?: string | null;
  source_intake_id?: string | null;
  /** Originales y lectura del asistente, sólo en órdenes de WhatsApp. */
  whatsapp?: StudyOrderWhatsappInfo | null;
  /** Puede faltar mientras la clínica no haya vinculado la ficha del paciente. */
  patient_id?: string | null;
  patient_name: string;
  patient_document?: string | null;
  patient_email?: string | null;
  patient_phone?: string | null;
  status: StudyOrderStatus;
  /** Piezas por sección: `{"RX-INTRA":["16","17"]}`. El formulario tiene un odontograma por sección. */
  regions: Record<string, string[]>;
  /** `{"CONEBEAM":{"indicacion_clinica":["est-tipo-implante"]}}` */
  section_modifiers: Record<string, Record<string, string[]>>;
  /** Los 14 campos libres del formulario, indexados por `code`. */
  texts: Record<string, string>;
  delivery_methods: string[];
  clinical_notes?: string | null;
  preferred_sede_id?: string | null;
  preferred_sede_name?: string | null;
  submitted_at?: string | null;
  acknowledged_at?: string | null;
  acknowledged_by?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  delivered_at?: string | null;
  cancellation_reason?: string | null;
  created_at: string;
  updated_at?: string | null;
  items: StudyOrderItem[];
  /** La cargó el odontólogo para sí mismo: sin los requisitos de la orden que carga la clínica. */
  created_by_doctor?: boolean | null;
  /** Frente y dorso, si se adjuntaron. */
  images?: StudyOrderImage[];
  appointments?: StudyOrderAppointment[];
  /** Ficha del paciente, cuando la orden ya está vinculada a una. */
  patient?: StudyOrderPatient | null;
  /** Odontólogo derivador, cuando está vinculado. */
  doctor?: StudyOrderDoctor | null;
  /** Línea de tiempo, del evento más viejo al más nuevo. */
  events?: StudyOrderEvent[];
  /** Lo que el agente de WhatsApp no tuvo claro al leer la orden, con su revisión. */
  review_items?: StudyOrderReviewItem[];
  /** Responsable en la clínica (para revisarla y llevarla adelante). Nulo = sin asignar. */
  assigned_to?: string | null;
  assigned_to_name?: string | null;
  assigned_at?: string | null;
  assigned_by_name?: string | null;
}

/** Fila de la bandeja. Los contadores y `board_status` vienen de la vista. */
export interface StudyOrderListItem {
  id: string;
  order_number: string;
  doctor_id?: string | null;
  doctor_name?: string | null;
  source?: StudyOrderSource;
  channel?: StudyOrderChannel | null;
  referring_doctor_name?: string | null;
  /** Lectura de originales de la que salió (WhatsApp o importada); nulo si se cargó a mano. */
  source_intake_id?: string | null;
  patient_id?: string | null;
  patient_name: string;
  patient_document?: string | null;
  patient_phone?: string | null;
  status: StudyOrderStatus;
  board_status: StudyOrderBoardStatus;
  items_total: number;
  items_scheduled: number;
  items_completed: number;
  /** Resumen para la columna: "Panorámica (OPT) +3". */
  items_summary?: string | null;
  /** Atrasada: hay una cita vencida sin atender, o superó el SLA sin agendarse. */
  is_overdue: boolean;
  hours_since_submitted?: number | null;
  preferred_sede_id?: string | null;
  preferred_sede_name?: string | null;
  /** Inicio de la cita vigente de la orden (es una sola) y su sede; nulo si no tiene. */
  appointment_start?: string | null;
  appointment_sede_name?: string | null;
  submitted_at?: string | null;
  acknowledged_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  /** Puntos que dejó el agente de WhatsApp sin revisar todavía. Postgres lo devuelve como texto. */
  review_pending?: number | string | null;
  /** Responsable en la clínica. Nulo = sin asignar. */
  assigned_to?: string | null;
  assigned_to_name?: string | null;
  assigned_at?: string | null;
}

/** Columna del tablero por estados (GET /study-orders/board). Postgres manda `total` como texto. */
export interface StudyOrderBoardColumn {
  status: StudyOrderBoardStatus;
  total: number | string;
  items: StudyOrderListItem[];
}

/**
 * Orden de las tarjetas dentro de cada columna del tablero. `priority` (por defecto): primero las
 * atrasadas, después las más recientes. Misma lista blanca que el flujo de /study-orders/board.
 */
export type StudyOrderBoardSort =
  | 'priority'
  | 'submitted_at:desc'
  | 'submitted_at:asc'
  | 'patient_name:asc'
  | 'patient_name:desc'
  | 'doctor_name:asc'
  | 'doctor_name:desc'
  | 'sede_name:asc'
  | 'order_number:desc'
  | 'order_number:asc';

/** Filtro por responsable: asignadas a mí, sin asignar, o todas. */
export type StudyOrderAssignedFilter = 'all' | 'me' | 'none';

/** Usuario al que se puede asignar una orden (GET /study-orders/assignees). */
export interface StudyOrderAssignee {
  id: string;
  name: string;
  email?: string | null;
}

/** Respuesta de POST /study-orders/assign. */
export interface StudyOrderAssignResult {
  id: string;
  order_number: string;
  assigned_to: string | null;
  assigned_to_name: string | null;
  assigned_at: string | null;
}

/**
 * Tipo de entrada del chatter de la orden. `message` lo ven todos los que pueden abrir la orden y
 * avisa a los seguidores; `note` es interna de la clínica (STUDY_ORDERS_VIEW_ALL) y no avisa.
 */
export type StudyOrderMessageKind = 'message' | 'note';

/** Foto o PDF adjunto a un mensaje del chatter (public.attachments, source_name = 'study_order_message'). */
export interface StudyOrderMessageAttachment {
  id: string;
  file_name: string;
  mime_type: string | null;
}

export interface StudyOrderMessage {
  id: string;
  kind: StudyOrderMessageKind;
  /** Puede venir vacío si el mensaje solo trae adjuntos. */
  body: string;
  author_id: string | null;
  author_name: string | null;
  created_at: string;
  attachments?: StudyOrderMessageAttachment[];
}

/** Respuesta de publicar: el mensaje y cuántos archivos no se pudieron guardar (el mensaje queda igual). */
export interface StudyOrderMessagePostResult extends StudyOrderMessage {
  failed_attachments?: number;
}

export interface StudyOrderFollower {
  id: string;
  name: string;
  email?: string | null;
}

/** GET /study-orders/chatter: el panel lateral de la orden, del más nuevo al más viejo. */
export interface StudyOrderChatter {
  order_id: string;
  is_following: boolean;
  can_post_message: boolean;
  can_post_note: boolean;
  can_manage_followers: boolean;
  followers: StudyOrderFollower[];
  messages: StudyOrderMessage[];
  events: StudyOrderEvent[];
}

/** follow/unfollow = uno mismo; add/remove = a otro (solo la clínica). */
export type StudyOrderFollowerAction = 'follow' | 'unfollow' | 'add' | 'remove';

export interface StudyOrderFollowersResult {
  followers: StudyOrderFollower[];
  is_following: boolean;
}

/** Campo que cambió al editar la orden, en la metadata del evento `updated`. */
export interface StudyOrderFieldChange {
  field: string;
  old: string | null;
  new: string | null;
}

/** Payload de POST /study-orders/upsert. */
/** Respuesta de POST /study-orders/submit. */
export interface StudyOrderSubmitResult {
  id: string;
  order_number: string;
  /** La orden salía de una derivación de WhatsApp y enviarla la dejó resuelta. */
  resolved_handoff?: boolean;
  /** Orden anterior de esa derivación que esta reemplazó (quedó anulada). */
  replaced_order_number?: string | null;
  /** Citas vigentes de la orden reemplazada que pasaron a esta. Postgres lo devuelve como texto. */
  moved_appointments?: number | string | null;
}

export interface StudyOrderUpsertPayload {
  id?: string;
  /** Sólo lo acepta el backend con STUDY_ORDERS_CREATE_FOR_DOCTOR; si no, se ignora. */
  doctor_id?: string;
  /** La orden queda sin doctor derivador. Mismo permiso que `doctor_id`. */
  without_doctor?: boolean;
  /** Los tres siguientes los honra el backend sólo con STUDY_ORDERS_CREATE_FOR_DOCTOR. */
  source?: StudyOrderSource;
  /** Doctor tal como figura en el papel: texto de referencia, sin vincular a un usuario. */
  referring_doctor_name?: string;
  /** Derivación de WhatsApp de la que sale la orden: al enviarla, la derivación queda resuelta. */
  source_intake_id?: string;
  patient_id?: string | null;
  patient_name: string;
  patient_document?: string;
  patient_email?: string;
  patient_phone?: string;
  regions: Record<string, string[]>;
  section_modifiers: Record<string, Record<string, string[]>>;
  texts: Record<string, string>;
  delivery_methods: string[];
  clinical_notes?: string;
  preferred_sede_id?: string | null;
  /** Vacío = sin elegir. Si no viaja, el backend deja el que tenía. */
  channel?: Exclude<StudyOrderChannel, 'portal'> | '';
  has_no_back?: boolean;
  items: Array<{
    service_id: string;
    service_name: string;
    section_code: string;
    sort_order: number;
    quantity?: number;
    modifiers?: Record<string, string[]>;
    notes?: string;
  }>;
}

/** Link de auto-agendamiento. El token en claro se devuelve una sola vez. */
export interface StudyOrderBookingLink {
  /**
   * Token en claro. El backend lo devuelve UNA sola vez, al generarlo: en la
   * base vive sólo su sha256. Si se pierde, hay que generar otro link.
   */
  token: string;
  expires_at: string;
  max_uses: number;
}

/**
 * Lo que ve el paciente al abrir el link de auto-agendamiento, sin cuenta.
 *
 * Deliberadamente magro: cualquiera con el link ve esto. Alcanza para
 * reconocer la orden como propia y saber qué estudios faltan, y nada más —
 * sin documento, teléfono, mail ni las notas clínicas del derivador.
 */
export interface PublicStudyOrder {
  id: string;
  order_number: string;
  patient_first_name: string;
  doctor_name?: string | null;
  preferred_sede_id?: number | null;
  preferred_sede_name?: string | null;
  pending_services: Array<{ id: string; name: string; duration_minutes?: number | null }>;
}

/**
 * Orden de estudio tal como la ve el paciente en "Mis órdenes" del portal.
 *
 * Sin notas clínicas, bitácora ni puntos de revisión: es trabajo interno de la
 * clínica. Alcanza para saber qué le indicaron, qué falta agendar y cuándo va.
 */
export interface PatientStudyOrder {
  id: string;
  order_number: string;
  status: StudyOrderStatus;
  board_status: StudyOrderBoardStatus;
  items_total: number;
  items_scheduled: number;
  items_completed: number;
  /** Quién la derivó: doctor del sistema o el nombre que traía la orden de WhatsApp. */
  doctor_name?: string | null;
  preferred_sede_name?: string | null;
  submitted_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  items: Array<{
    id: string;
    service_name: string;
    quantity?: number | null;
    is_scheduled: boolean;
    is_completed: boolean;
  }>;
  appointments: Array<{
    id: string;
    start_datetime: string;
    end_datetime?: string | null;
    status: string;
    sede_name?: string | null;
    calendar_name?: string | null;
  }>;
}

// ─── Asistente guiado / base de conocimiento ────────────────────────────────
// Catálogo generado por scripts/knowledge/build-catalog.mjs en
// src/generated/help-catalog.json. Ver docs/onboarding-asistente.md.

/** Tipo de elemento indexado. Es el segundo segmento del help id: `<scope>.<kind>.<name>`. */
export type HelpElementKind = 'field' | 'btn' | 'tab' | 'filter' | 'nav' | 'section';

export interface HelpCatalogElement {
  /** Help id estable (`config.sedes.field.name`). Lo usan el asistente, los tests y la documentación. */
  id: string;
  kind: HelpElementKind;
  /** Etiqueta visible (resuelta desde es.json cuando el extractor la encuentra). */
  label?: string;
  description?: string;
  /** Archivo donde el extractor lo encontró. */
  source?: string;
}

export interface HelpCatalogScreen {
  /** Scope de la pantalla, derivado de la ruta (`/config/sedes` → `config.sedes`). */
  id: string;
  route: string;
  title: string;
  module?: string;
  permissions: string[];
  summary?: string;
  purpose?: string;
  prerequisites?: string[];
  tips?: string[];
  useCases?: string[];
  /** `draft` = generado/redactado por IA; `validated` = revisado por soporte/QA. */
  status: 'auto' | 'draft' | 'validated';
  inMenu: boolean;
  elements: HelpCatalogElement[];
}

/**
 * Paso de una guía. El motor (src/lib/help/guide-engine.ts) nunca hace clic
 * solo en un paso `confirm`: lo resalta y espera a que la persona lo pulse.
 */
export type HelpGuideStepAction =
  | 'navigate'
  | 'click'
  | 'highlight'
  | 'fill'
  | 'confirm'
  | 'wait';

/** Dato dictado que completa un campo (los días de la semana van como lista). */
export type HelpValue = string | number | boolean | Array<string | number>;

export interface HelpGuideStep {
  id: string;
  action: HelpGuideStepAction;
  title: string;
  description?: string;
  /** Help id del elemento (todas las acciones menos `navigate`). */
  target?: string;
  /** Ruta sin locale (`/config/sedes`) para `navigate`. */
  route?: string;
  /** Valor para `fill`. Admite `{{values.campo}}`, que se resuelve con los datos dictados. */
  value?: string | number | boolean;
  /** Si el paso es opcional, sin valor para `fill` se salta en vez de esperar. */
  optional?: boolean;
  /**
   * Lo que se ve junto a la manito: para qué sirve, qué cambia según lo que se
   * elija. Si la guía no lo trae, el extractor copia la descripción del
   * elemento desde su ficha.
   */
  details?: string;
  /** Recorridos de pantalla: si el elemento no está a la vista, el paso se salta. */
  skipIfMissing?: boolean;
  /**
   * `highlight`: el paso se da por hecho cuando aparece alguno de estos help ids
   * (p. ej. la persona hizo clic derecho en el turno y se abrió su menú). Sirve para
   * gestos que la guía no puede hacer por la persona: clic derecho, arrastrar.
   */
  until?: string | string[];
  /**
   * `highlight` sobre una opción de menú: el paso se da por hecho cuando el elemento
   * desaparece (la persona eligió una opción y el menú se cerró), aunque haya
   * elegido otra opción distinta de la señalada.
   */
  doneOnClose?: boolean;
  /**
   * La persona tiene que hacerlo (elegir un registro real, abrir su menú…): "Siguiente",
   * "Saltar" e "Ir al final" quedan deshabilitados hasta que lo haga. Los pasos con
   * `until` lo son siempre.
   */
  blocking?: boolean;
  /**
   * `fill` opcional que igual se muestra sin dato dictado (preferencias: se explica cada
   * opción y la persona decide si la cambia). Sin `ask`, un opcional sin dato se salta.
   */
  ask?: boolean;
  /**
   * `highlight` con `until`: si la guía corre con datos dictados (pruebas, videos demo),
   * la guía pulsa el elemento sola; con una persona, espera a que lo haga.
   */
  autoClick?: boolean;
  /**
   * El paso sólo corre si se cumple (si no, se salta). Un estado que registra la app
   * (`cash-session-open`, `cash-session-closed`) o un help id que tiene que estar en pantalla.
   * Con `@start`, el estado de cuando arrancó la guía. Así una guía cubre los dos casos:
   * "abrir la caja" con la caja ya abierta empieza por cerrarla.
   */
  onlyIf?: string;
  /** Lo contrario de `onlyIf`: el paso se salta si se cumple. */
  unless?: string;
}

export interface HelpUseCase {
  id: string;
  title: string;
  summary?: string;
  module?: string;
  /** Pantallas involucradas (scopes). */
  screens: string[];
  /** Agrupa las guías de una pantalla con muchas funciones (p. ej. la pestaña de la ficha). */
  group?: string;
  /** Datos que la guía puede completar con lo dictado: nombre → descripción. */
  inputs?: Record<string, string>;
  steps: HelpGuideStep[];
  /** Fase 3: id del video demo generado desde el test E2E de este caso. */
  videoId?: string;
  keywords?: string[];
}

export interface HelpJourneyStep {
  id: string;
  title: string;
  description: string;
  route: string;
  useCaseId?: string;
  required: boolean;
}

export interface HelpPermissionDoc {
  code: string;
  constant: string;
  description?: string;
}

export interface HelpCatalog {
  /** Hash del contenido: cambia sólo cuando cambia el catálogo. */
  version: string;
  screens: HelpCatalogScreen[];
  useCases: HelpUseCase[];
  journey: HelpJourneyStep[];
  permissions: HelpPermissionDoc[];
}

export type OnboardingStepStatus = 'done' | 'pending' | 'skipped';

export interface OnboardingStepState {
  step_id: string;
  status: OnboardingStepStatus;
  /** Cuántos registros encontró el chequeo (sedes, consultorios…). */
  count?: number;
  completed_at?: string | null;
  notes?: string | null;
}

/** Respuesta de GET /help/onboarding/status. Qué pasos son obligatorios lo dice el journey del catálogo. */
export interface OnboardingStatusResponse {
  steps: OnboardingStepState[];
}

/** Elemento visible en pantalla que el frontend le manda al asistente como contexto. */
export interface HelpVisibleTarget {
  id: string;
  kind: HelpElementKind;
  label?: string;
}

export interface HelpAssistantLink {
  route: string;
  label: string;
}

/** Respuesta de POST /help/assistant/chat (ya validada por el workflow contra el catálogo). */
/**
 * Video grabado de una guía (help_videos). `useCaseId` es el id de la guía, o
 * `tour.<pantalla>` para "Guiarme por esta pantalla". `url`: el mp4 publicado o el
 * archivo en Google Drive (ver src/lib/help/video-source.ts).
 */
export interface HelpVideo {
  useCaseId: string;
  url: string;
  title: string;
  durationSeconds?: number | null;
  locale?: string;
}

export interface HelpAssistantReply {
  answer: string;
  confidence?: number;
  links?: HelpAssistantLink[];
  /** La guía del catálogo más parecida al pedido (la primera de `useCaseIds`). */
  useCaseId?: string | null;
  /** Hasta 3 guías predefinidas, de la más parecida a la menos. Nunca se arman guías al vuelo. */
  useCaseIds?: string[];
  /** Valores extraídos de lo dictado para `{{values.x}}`. */
  values?: Record<string, HelpValue>;
  /** true cuando la persona pidió "guiame": la guía arranca sola. */
  autoStart?: boolean;
  /** Video de `useCaseId` (compatibilidad: `videos` trae los de todas las guías propuestas). */
  videoUrl?: string | null;
  /** Videos publicados (help_videos) de las guías propuestas y de la pantalla actual. */
  videos?: HelpVideo[];
  questionId?: string | null;
  escalated?: boolean;
  /** Ticket de soporte abierto al escalar. */
  ticketId?: string | null;
}

export interface HelpInsightsTotals {
  total: number;
  resolved: number;
  escalated: number;
  positive: number;
  negative: number;
  avg_confidence: number | null;
  /** Escaladas en fin de semana (la meta es sólo incidentes críticos). */
  weekend_human: number;
}

export interface HelpInsightsOpenQuestion {
  id: string;
  question: string;
  answer: string | null;
  confidence: number | null;
  rating: number | null;
  route: string | null;
  screen_id: string | null;
  created_at: string;
  user_name: string | null;
}

export type HelpTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface HelpInsightsTicket {
  id: number;
  subject: string;
  route: string | null;
  status: HelpTicketStatus;
  priority: 'low' | 'normal' | 'high' | 'critical';
  channel: string;
  created_at: string;
  user_name: string | null;
}

/** Respuesta de GET /help/insights. */
export interface HelpInsights {
  totals: HelpInsightsTotals;
  by_week: { week: string; total: number; escalated: number }[];
  by_screen: { screen_id: string; total: number; unresolved: number }[];
  open_questions: HelpInsightsOpenQuestion[];
  tickets: HelpInsightsTicket[];
  onboarding: { step_id: string; status: OnboardingStepStatus; completed_at: string | null }[];
  videos: { ready: number; stale: number; requests_open: number; requests_failed: number } | null;
  catalog: { version: string | null; synced_at: string | null; screens: number; validated: number; tables: number } | null;
}

// ── Comandos de voz ─────────────────────────────────────────────────────────────

/** En qué está la sesión de voz: escucha, piensa, habla, espera una respuesta o ejecuta. */
export type VoicePhase = 'idle' | 'listening' | 'thinking' | 'speaking' | 'waiting' | 'running';

export interface VoiceCardRow {
  label: string;
  value: string;
  tone?: 'default' | 'warning' | 'danger';
}

export interface VoiceChoice {
  label: string;
  detail?: string;
}

/** Tarjeta que acompaña al comando: qué entendió, qué va a hacer y qué pregunta. */
export interface VoiceCard {
  title: string;
  subtitle?: string;
  rows?: VoiceCardRow[];
  /** Lo que el asistente pregunta o informa (lo mismo que dice en voz alta). */
  message?: string;
  /** confirm: espera "sí/no"; danger: lo mismo pero cancela o retrocede; success/error: resultado. */
  tone?: 'info' | 'confirm' | 'danger' | 'success' | 'error';
  /** Opciones para elegir diciendo "el dos" o el nombre (o tocándolas). */
  choices?: VoiceChoice[];
  link?: { label: string; href: string };
}

/** Lo que un comando de voz puede hacer mientras corre. Todo se corta con `signal` (Escape, otro comando). */
export interface VoiceCommandContext {
  locale: string;
  signal: AbortSignal;
  /** Traductor desde la raíz de los mensajes ('VoiceCommands.x', 'LabOrdersPage.errors.y'). */
  t: (key: string, values?: Record<string, string | number>) => string;
  hasPermission: (code: string) => boolean;
  /** Ruta sin locale (p. ej. '/lab-orders?order=45'). */
  navigate: (route: string) => void;
  /** Muestra la tarjeta mientras trabaja (buscando la orden…). */
  show: (card: VoiceCard) => void;
  /**
   * Cambia el contenido de la tarjeta sin tocar lo que espera (la pregunta sigue abierta): por
   * ejemplo, el resumen de una orden que se editó a mano mientras se preguntaba.
   */
  update: (card: VoiceCard) => void;
  /**
   * Pregunta en voz alta y espera la respuesta dicha (el micrófono se abre solo). Con
   * `awaiting: 'confirm'` la tarjeta muestra Sí/No pero devuelve el texto tal cual (para
   * aceptar también otra respuesta, como una corrección).
   */
  ask: (card: VoiceCard, speech: string, awaiting?: 'answer' | 'confirm') => Promise<string>;
  /** Pregunta entre opciones; devuelve el índice elegido. */
  choose: (card: VoiceCard, speech: string) => Promise<number>;
  /** "¿Confirmo?": true con "sí", false con "no". */
  confirm: (card: VoiceCard, speech: string) => Promise<boolean>;
  /** Resultado final (éxito, aviso o error) en la tarjeta y en voz alta. */
  finish: (card: VoiceCard, speech: string) => Promise<void>;
}

/**
 * Un módulo de voz (órdenes de laboratorio, periodontograma…): agrupa sus comandos y sabe cómo
 * preguntarle a la IA. Cada pantalla monta el host con los módulos que tiene activos, así los
 * comandos y el contexto que va a la IA son solo los de esa pantalla.
 */
export interface VoiceDomain<R = unknown> {
  /** Id que viaja a POST voice/interpret ('lab_orders'): el servidor elige su prompt con esto. */
  id: string;
  /**
   * Cuando el intérprete local no entiende la frase se le pregunta a la IA. `context` arma lo que
   * la IA necesita saber (nunca datos de pacientes; sin él, lo pasa quien pregunta, como el dictado
   * del periodontograma con la posición de la sonda) y `sanitize` revalida la respuesta contra ese
   * mismo contexto: lo que no cierra queda en null.
   */
  ai?: {
    context?: (ctx: VoiceCommandContext) => Promise<Record<string, unknown>>;
    sanitize: (raw: unknown, context: Record<string, unknown>) => R;
  };
}

/** Respuesta de POST voice/interpret, ya revalidada por el módulo. */
export interface VoiceInterpretation<R = unknown> {
  domain: string;
  /** 0–1: qué tan segura está la IA. Por debajo del mínimo de la sesión se dice que no se entendió. */
  confidence: number;
  result: R;
}

/** Un comando de voz: reconoce su frase sin IA y la ejecuta conversando con la persona. */
export interface VoiceCommand<P = unknown, R = any> {
  id: string;
  /** Módulo al que pertenece (VoiceDomain.id): solo corre en las pantallas que lo activan. */
  domain: string;
  /** Más alto se prueba antes (default 0): los comandos específicos le ganan a los generales. */
  priority?: number;
  /** Lo entendido de la frase (normalizada con normalizeSpeech), o null si no es para este comando. */
  match: (normalized: string, raw: string) => P | null;
  run: (parsed: P, ctx: VoiceCommandContext) => Promise<void>;
  /** Convierte lo que interpretó la IA (el `result` de su módulo) en lo que espera `run`. */
  ai?: {
    from: (result: R, raw: string) => P | null;
  };
}

/** Contexto del módulo lab_orders para la IA (POST voice/interpret). */
export interface VoiceAiContext {
  stages: Array<{ id: number; name: string; kind: string }>;
  laboratories: Array<{ id: string; name: string }>;
  /**
   * Orden abierta en el asistente por voz (alta o edición): la frase es una corrección.
   * Sin el paciente: solo trabajos, laboratorio, entrega y envío.
   */
  draft?: VoiceAiDraftContext;
}

export interface VoiceAiDraftContext {
  /** 'create': orden nueva (sin número); 'edit': la orden `order_id`, que ya existe. Sin el campo, alta. */
  mode?: 'create' | 'edit';
  order_id?: number | null;
  /** Edición: etapa en la que está (la entrega solo se cambia si ya se envió). */
  stage?: string | null;
  items: VoiceAiItem[];
  /** Piezas de la orden cuando no hay trabajos del catálogo. */
  teeth: number[];
  work_description: string | null;
  laboratory: string | null;
  send: boolean;
  due_date: string | null;
  is_urgent: boolean;
  notes: string | null;
}

/** lab_order.draft_edit: qué cambiar de la orden en creación. Lo que no se pidió, en null o vacío. */
export interface VoiceAiDraftEdit {
  /** Otro paciente (el nombre tal como se dijo). */
  patient: string | null;
  add_items: VoiceAiItem[];
  /** Trabajos a quitar, como se nombraron. */
  remove_items: string[];
  /** Cantidad o piezas de un trabajo ya cargado (service null: el único, o las piezas de la orden). */
  update_items: Array<{ service: string | null; quantity: number | null; teeth: number[] | null }>;
  work_description: string | null;
  laboratory_id: string | null;
  clear_laboratory: boolean;
  /** true: enviarla al crearla; false: no enviarla. En la edición no se usa (se envía moviéndola de etapa). */
  send: boolean | null;
  due_date: string | null;
  urgent: boolean | null;
  /** Texto a agregar a las notas. */
  note_add: string | null;
}

export type VoiceAiIntent =
  | 'lab_order.move' | 'lab_order.create' | 'lab_order.open'
  /** Cambiar entrega, urgente o agregar una nota a una orden existente. */
  | 'lab_order.update'
  /** "¿En qué etapa está la 45?": se responde, no se cambia nada. */
  | 'lab_order.status'
  /** "Mostrame las atrasadas": filtra la pantalla de órdenes. */
  | 'lab_order.list'
  /** Corrección a la orden abierta por voz, nueva o en edición ("que sea urgente", "agregá un perno"). */
  | 'lab_order.draft_edit'
  /**
   * Editar una orden existente (con número) en el asistente: "editá la 45", "a la 45 agregale un
   * perno", "la 45 es para María López". Lo que se pide cambiar viene en `draft_edit`.
   */
  | 'lab_order.edit'
  | 'unknown';

/** Filtros pedidos con lab_order.list. */
export interface VoiceAiListFilter {
  overdue: boolean;
  urgent: boolean;
  due_today: boolean;
  view: 'list' | 'board' | null;
  /** Quitar los filtros que había. */
  clear: boolean;
  /** Se preguntó "¿cuántas…?": además de mostrarlas se dice el número. */
  count: boolean;
}

export interface VoiceAiItem {
  /** Cómo se nombró el trabajo ("corona de zirconio"): se busca en los servicios de laboratorio. */
  service: string;
  quantity: number;
  teeth: number[];
}

/** `result` de voice/interpret para el módulo lab_orders, validado (todo lo que no cierra viene en null). */
export interface VoiceAiResult {
  intent: VoiceAiIntent;
  order_id: number | null;
  stage_id: number | null;
  move_kind: 'send' | 'received' | 'complete' | 'cancel' | 'next' | null;
  /** Cuándo pasó ('YYYY-MM-DD'): "se envió ayer". */
  effective_date: string | null;
  due_date: string | null;
  laboratory_id: string | null;
  /** Nombre del paciente tal como se dijo. */
  patient: string | null;
  items: VoiceAiItem[];
  work_description: string | null;
  teeth: number[];
  is_urgent: boolean;
  send: boolean;
  notes: string | null;
  /** lab_order.update: true = marcar urgente, false = quitarlo, null = no se habló de eso. */
  urgent_change: boolean | null;
  /** lab_order.update: nota a agregar. */
  note_add: string | null;
  /** lab_order.list. Paciente y laboratorio van en `patient` y `laboratory_id`. */
  filter: VoiceAiListFilter | null;
  /** lab_order.draft_edit y lab_order.edit (en este, vacío si solo se pidió abrirla para editar). */
  draft_edit: VoiceAiDraftEdit | null;
  confidence: number;
}

// ---------------------------------------------------------------------------
// Imagen Lab: catálogo de productos y solicitudes de pedido (scripts 194, 196 y 209)
// ---------------------------------------------------------------------------

/** Condición de una regla del catálogo; `{}` = siempre. Ver lab_condition_matches (194). */
export interface LabCondition {
  all?: LabCondition[];
  any?: LabCondition[];
  attr?: string;
  field?: string;
  eq?: string | number;
  in?: (string | number)[];
  between?: [number, number];
  present?: boolean;
}

export type LabSpecValue = string | number | string[];
export type LabSpecifications = Record<string, LabSpecValue>;

export interface LabCatalogOption {
  id: number;
  code: string;
  label: string;
  is_active: boolean;
}

export type LabAttributeInputType = 'select' | 'multiselect' | 'number' | 'text' | 'date';

export interface LabCatalogAttribute {
  id: number;
  code: string;
  label: string;
  input_type: LabAttributeInputType;
  unit: string | null;
  min_value: number | null;
  max_value: number | null;
  is_active: boolean;
  /** Versión: se devuelve tal cual al guardar. */
  updated_at: string;
  options: LabCatalogOption[];
}

/** Una especificación dentro de un producto. */
export interface LabProductAttribute {
  id: number;
  attribute_id: number;
  code: string;
  is_required: boolean;
  /** Sus opciones son los subproductos (`LabProduct.subproducts`); las demás se eligen en cada pedido. */
  is_subproduct: boolean;
  allowed_option_codes: string[] | null;
  visible_when: LabCondition;
  option_rules: { when: LabCondition; allowed: string[] }[];
  help_text: string | null;
}

export type LabFileKind = 'stl' | 'photo' | 'pdf' | 'dicom' | 'link';

/** Etapa del taller; con `parent_id`, subetapa. No confundir con `LabStage` (laboratorios externos). */
export interface LabProductionStage {
  id: number;
  parent_id: number | null;
  code: string;
  name: string;
  is_active: boolean;
  updated_at: string;
}

/** Etapa que lleva un producto y su tiempo estándar por trabajo; `null` = sin definir. */
export interface LabProductStage {
  stage_id: number;
  standard_minutes: number | null;
}

/** Especificación que un subproducto pide distinto que su producto. null = lo del producto. */
export interface LabSubproductAttribute {
  attribute_id: number;
  /** Este subproducto no la pide. */
  is_hidden: boolean;
  is_required: boolean | null;
  allowed_option_codes: string[] | null;
}

/** Subproducto de un producto maestro (DOE superior). Lo que no define lo hereda del producto. */
export interface LabSubproduct {
  id: number;
  /** Opción de la especificación `is_subproduct` del producto. */
  option_code: string;
  name: string;
  /** null = el plazo del producto. */
  standard_turnaround_hours: number | null;
  is_active: boolean;
  /** Solo las especificaciones que cambian. */
  attributes: LabSubproductAttribute[];
  /** Solo los tiempos distintos a los del producto. */
  stages: LabProductStage[];
}

/** Por qué se multiplica la cantidad del artículo: nada, piezas, piezas desde la segunda o una especificación numérica. */
export type LabQuantityBy = 'unit' | 'teeth' | 'teeth_after_first' | 'attribute';

/** Regla «se factura como»: con qué artículo de FacturApp se factura un producto (lab_product_articles, scripts 194 y 212). */
export interface LabProductArticle {
  /** null = cuando se cumple la condición, el trabajo no se factura. */
  service_id: number | null;
  code: string | null;
  name: string | null;
  price: number | null;
  currency: string | null;
  /** false = FacturApp lo dio de baja. */
  service_is_active: boolean;
  role: 'main' | 'extra';
  condition: LabCondition;
  priority: number;
  extra_mode: 'suggested' | 'optional' | 'required' | null;
  choice_group: string | null;
  default_quantity: number;
  quantity_by: LabQuantityBy;
  quantity_attribute_id: number | null;
  notes: string | null;
}

export interface LabProduct {
  id: number;
  code: string;
  name: string;
  description: string | null;
  standard_turnaround_hours: number | null;
  turnaround_business_hours: boolean;
  file_requirements: { kind: LabFileKind; required: boolean; label?: string }[];
  allows_teeth: boolean;
  teeth_required: boolean;
  is_active: boolean;
  updated_at: string;
  attributes: LabProductAttribute[];
  subproducts: LabSubproduct[];
  stages: LabProductStage[];
  articles: LabProductArticle[];
}

export interface LabProductFamily {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  updated_at: string;
  products: LabProduct[];
}

export interface LabAgreement {
  id: number;
  code: string;
  name: string;
}

export interface LabCatalog {
  families: LabProductFamily[];
  attributes: LabCatalogAttribute[];
  agreements: LabAgreement[];
  production_stages: LabProductionStage[];
}

/** Lo que se manda a guardar (lab_catalog_save, script 209). Sin `id` = alta. */
export interface LabFamilySavePayload {
  id?: number;
  updated_at?: string;
  name: string;
  is_active: boolean;
}

export interface LabAttributeSavePayload {
  id?: number;
  updated_at?: string;
  label: string;
  /** Sólo vale al crear. */
  input_type: LabAttributeInputType;
  unit: string | null;
  min_value: number | null;
  max_value: number | null;
  is_active: boolean;
  options: { id?: number; label: string; is_active: boolean }[];
}

export interface LabProductSavePayload {
  id?: number;
  updated_at?: string;
  family_id: number;
  name: string;
  description: string | null;
  standard_turnaround_hours: number | null;
  turnaround_business_hours: boolean;
  allows_teeth: boolean;
  teeth_required: boolean;
  file_requirements: LabProduct['file_requirements'];
  is_active: boolean;
  attributes: Pick<LabProductAttribute, 'attribute_id' | 'is_required' | 'is_subproduct' | 'allowed_option_codes' | 'help_text'>[];
  subproducts: Omit<LabSubproduct, 'id'>[];
  stages: LabProductStage[];
  /** La lista completa: las reglas que no van se borran. */
  articles: Omit<LabProductArticle, 'code' | 'name' | 'price' | 'currency' | 'service_is_active'>[];
}

export interface LabStageSaveNode {
  id?: number;
  updated_at?: string;
  name: string;
  is_active: boolean;
}

export interface LabStagesSavePayload {
  stages: (LabStageSaveNode & { children: LabStageSaveNode[] })[];
}

/** Artículo de FacturApp que propone una regla del catálogo. */
export interface LabProposedArticle {
  rule_id: number;
  service_id: number;
  code: string;
  name: string;
  priority: number;
  extra_mode: 'suggested' | 'optional' | 'required' | null;
  choice_group: string | null;
  /** Por unidad del trabajo, con las piezas o la especificación ya contadas. */
  default_quantity: number;
  /** Falta el dato del que sale la cantidad (piezas o especificación). */
  quantity_missing?: boolean;
}

export interface LabArticleProposal {
  main: LabProposedArticle | null;
  /** No se factura: lo dice una regla, o es una repetición sin regla propia. */
  no_charge: boolean;
  /** Los que corresponderían, pero FacturApp los dio de baja. */
  inactive: LabProposedArticle[];
  ambiguous: boolean;
  candidates: LabProposedArticle[];
  extras: LabProposedArticle[];
}

/** Artículo del catálogo de FacturApp, para elegirlo a mano. */
export interface LabArticleOption {
  id: number;
  code: string;
  name: string;
  price: number;
  currency: string;
  is_lab: boolean;
}

export interface LabRequestArticle {
  service_id: number;
  code: string;
  name: string;
  role: 'main' | 'extra';
  quantity: number;
}

/** `pipeline`: la clínica confirmó la orden y todavía falta el escaneo. */
export type LabRequestStatus = 'pipeline' | 'received' | 'clarification' | 'validated' | 'assigned' | 'cancelled';
export type LabRequestChannel = 'whatsapp' | 'phone' | 'email' | 'in_person' | 'ci_referral';
export type LabRequestOrigin = 'new' | 'repeat' | 'reprint';
export type LabClarificationReason = 'missing_scan' | 'missing_indications' | 'missing_data' | 'missing_payer' | 'other';
export type LabCustomerSegment = 'vip' | 'preferred_high' | 'preferred' | 'active' | 'occasional';
export type LabRequestSort = 'received_desc' | 'received_asc' | 'due_asc';

/** Algo que falta para validar una solicitud (lab_request_missing). */
export interface LabRequestMissing {
  /** `product` (un trabajo sin producto) solo lo detecta el formulario: así no se puede guardar. */
  code: 'doctor' | 'patient' | 'patient_document' | 'sede' | 'channel' | 'items' | 'product' | 'specification' | 'teeth' | 'file' | 'indications';
  item_id?: string;
  product?: string;
  label?: string;
  kind?: LabFileKind;
  problem?: 'missing' | 'invalid' | 'unknown';
}

export interface LabRequestAttachment {
  id: number;
  file_name: string;
  mime_type: string | null;
  /** ISO UTC. */
  created_at: string;
}

export interface LabRequestLink {
  url: string;
  label?: string;
  item_id?: string;
}

/** Orden de trabajo del laboratorio: una por trabajo de la solicitud (lab_work_orders). */
export interface LabWorkOrder {
  id: string;
  number: string;
  status: 'assigned';
  responsible_id: string;
  responsible_name: string;
  /** ISO UTC. */
  assigned_at: string;
  assigned_by_name: string | null;
}

/** `week` incluye hoy (filtro de la lista); `next` y `later` son columnas del tablero. */
export type LabWorkOrderDue = 'overdue' | 'today' | 'week' | 'next' | 'later' | 'none';
export type LabWorkOrderSort = 'due_asc' | 'assigned_desc';

export interface LabWorkOrderFilters {
  search?: string;
  responsible_id?: string;
  due?: LabWorkOrderDue;
  sort?: LabWorkOrderSort;
  page?: number;
  limit?: number;
}

/** Fila de la lista de órdenes de trabajo (lab_work_order_search). */
export interface LabWorkOrderListItem {
  id: string;
  work_order_number: string;
  status: 'assigned';
  responsible_id: string;
  responsible_name: string;
  /** ISO UTC. */
  assigned_at: string;
  product_name: string;
  specifications_text: string | null;
  quantity: number;
  origin: LabRequestOrigin;
  due_date: string | null;
  is_overdue: boolean;
  request_id: string;
  request_number: string;
  doctor_name: string;
  customer_segment: LabCustomerSegment | null;
  patient_name: string | null;
  patient_document: string | null;
}

export interface LabWorkOrderSearchResult {
  total: number;
  /** Quiénes tienen órdenes; `count` respeta los demás filtros. */
  responsibles: { id: string; name: string; count: number }[];
  items: LabWorkOrderListItem[];
}

/** Lo que hace falta para producirla (lab_work_order_detail). */
export interface LabWorkOrderDetail extends LabWorkOrderListItem {
  assigned_by_name: string | null;
  study_order_number: string | null;
  received_at_lab: boolean;
  sede_name: string | null;
  internal_notes: string | null;
  family_name: string;
  teeth: string[];
  indications: string | null;
  external_links: LabRequestLink[];
  attachments: LabRequestAttachment[];
}

/** A quién se le puede asignar una orden de trabajo. */
export interface LabWorkOrderResponsible {
  id: string;
  name: string;
}

export interface LabRequestItem {
  id: string;
  product_id: number;
  product_name: string;
  family_name: string;
  specifications: LabSpecifications;
  specifications_text: string | null;
  origin: LabRequestOrigin;
  quantity: number;
  teeth: string[];
  indications: string | null;
  due_date: string | null;
  due_date_manual: boolean;
  articles_manual: boolean;
  articles: LabRequestArticle[];
  /** Lo que propone hoy el catálogo. */
  proposal: LabArticleProposal;
  attachments: LabRequestAttachment[];
  /** Línea de la orden de Clínica Imagen de la que sale. */
  study_order_item_id: string | null;
  /** Null hasta que la solicitud se asigna a producción. */
  work_order: LabWorkOrder | null;
}

/** Orden de estudio y su derivación al laboratorio (lab_study_order_referral). */
export interface LabStudyOrderReferral {
  order: {
    id: string;
    order_number: string;
    doctor_id: string | null;
    doctor_name: string | null;
    doctor_segment: LabCustomerSegment | null;
    patient_id: string | null;
    patient_name: string | null;
    patient_document: string | null;
    sede_id: number | null;
  };
  /** La solicitud vigente, si ya se derivó. */
  request: { id: string; request_number: string; status: LabRequestStatus } | null;
  /** Confirmada, con trabajos de laboratorio y sin derivar. */
  can_refer: boolean;
  items: {
    study_order_item_id: string;
    service_name: string;
    product_id: number;
    product_name: string;
    specifications: LabSpecifications;
    quantity: number;
    indications: string | null;
  }[];
}

export interface LabRequestEvent {
  id: number;
  type: string;
  actor_name: string | null;
  metadata: Record<string, unknown>;
  /** ISO UTC. */
  created_at: string;
}

export interface LabRequestDetail {
  id: string;
  request_number: string;
  version: number;
  status: LabRequestStatus;
  /** Null si la orden de la clínica no tiene un odontólogo con ficha: se completa antes de validar. */
  doctor_id: string | null;
  /** Sin ficha, `name` es el que figura en la orden (o vacío). */
  doctor: { id: string | null; name: string; phone: string | null; email: string | null; segment: LabCustomerSegment | null };
  patient_id: string | null;
  patient_name: string | null;
  patient_document: string | null;
  patient: { id: string; name: string; document: string | null } | null;
  received_at_lab: boolean;
  sede_id: number | null;
  sede_name: string | null;
  channel: LabRequestChannel | null;
  study_order_id: string | null;
  study_order_number: string | null;
  study_order_status: string | null;
  /** En Pipeline: la cita de la orden, en hora de la clínica. */
  scan_at: string | null;
  agreement: LabAgreement | null;
  required_date: string | null;
  received_at: string;
  clarification_reason: LabClarificationReason | null;
  clarification_note: string | null;
  clarification_since: string | null;
  cancellation_reason: string | null;
  internal_notes: string | null;
  external_links: LabRequestLink[];
  items: LabRequestItem[];
  attachments: LabRequestAttachment[];
  events: LabRequestEvent[];
  missing: LabRequestMissing[];
}

/** Fila de la bandeja. */
export interface LabRequestListItem {
  id: string;
  request_number: string;
  status: LabRequestStatus;
  received_at: string;
  required_date: string | null;
  next_due_date: string | null;
  doctor_id: string | null;
  /** Sin ficha (`doctor_id` null), el que figura en la orden. */
  doctor_name: string | null;
  doctor_segment: LabCustomerSegment | null;
  patient_name: string | null;
  patient_document: string | null;
  received_at_lab: boolean;
  sede_name: string | null;
  channel: LabRequestChannel | null;
  clarification_reason: LabClarificationReason | null;
  clarification_days: number | null;
  /** En Pipeline: la cita de la orden, en hora de la clínica. */
  scan_at: string | null;
  /** La clínica anuló la orden de la que viene. */
  study_order_cancelled: boolean;
  items: { id: string; product: string; specifications: string | null; origin: LabRequestOrigin; quantity: number }[];
  attachments_count: number;
}

export interface LabRequestFilters {
  status?: LabRequestStatus[];
  channel?: LabRequestChannel[];
  sede_id?: number[];
  received_at_lab?: boolean;
  doctor_id?: string;
  from?: string;
  to?: string;
  search?: string;
  sort?: LabRequestSort;
  page?: number;
  limit?: number;
}

export interface LabRequestSearchResult {
  total: number;
  status_counts: Partial<Record<LabRequestStatus, number>>;
  items: LabRequestListItem[];
}

export interface LabRequestSavePayload {
  id: string;
  /** Sólo al editar: si otro la guardó mientras tanto, el servidor responde LAB_REQUEST_CONFLICT. */
  version?: number;
  doctor_id: string | null;
  patient_id: string | null;
  patient_name: string | null;
  patient_document: string | null;
  received_at_lab: boolean;
  sede_id: number | null;
  channel: LabRequestChannel | null;
  study_order_id: string | null;
  agreement_id: number | null;
  required_date: string | null;
  internal_notes: string | null;
  external_links: LabRequestLink[];
  items: {
    id: string;
    product_id: number;
    specifications: LabSpecifications;
    origin: LabRequestOrigin;
    quantity: number;
    teeth: string[];
    indications: string | null;
    due_date: string | null;
    study_order_item_id: string | null;
    /** null = los que propone el catálogo. */
    articles: { service_id: number; role: 'main' | 'extra'; quantity: number }[] | null;
  }[];
}
