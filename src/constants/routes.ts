
export const API_ROUTES = {
    CLINIC: '/clinic',
    CLINIC_LOGO: '/clinic/logo',
    USERS_APPOINTMENTS: '/users_appointments',
    USER_QUOTES: '/user_quotes',
    USER_QUOTES_INVOICES: '/user_quotes_invoices',
    USER_PAYMENTS: '/user_payments',
    USER_ORDERS: '/user_orders',
    USER_INVOICES: '/user_invoices',
    MESSAGES_LOGS: '/messages_logs',
    USER_LOGS: '/user_logs',
    FILTER_USERS: '/filter_users',
    USER_CREDIT: '/user_credit',
    USER_FINANCIAL_SUMMARY_PRINT: '/user/financial-summary/print',
    USER_FINANCIAL: '/user_financial',
    USER_CANCELLED_APPOINTMENTS_COUNT: '/user_cancelled_appointments_count',
    CALENDARS: '/calendars',
    CALENDARS_UPSERT: '/calendarios/upsert',
    CALENDARS_DELETE: '/calendarios/delete',
    CALENDAR_SETTINGS_SEARCH: '/calendar_settings/search',
    CALENDAR_SETTINGS_UPSERT: '/calendar_settings/upsert',
    /** Panel de tareas: las citas de un calendario. */
    APPOINTMENTS_TECHNICIAN_TASKS: '/appointments/technician-tasks',
    CALENDAR_USERS_SEARCH: '/calendar_users/search',
    CALENDAR_USERS_UPSERT: '/calendar_users/upsert',
    SERVICES: '/services',
    SERVICES_STEPS: '/services/steps',
    SERVICES_STEPS_UPSERT: '/services/steps/upsert',
    SERVICES_STEPS_DELETE: '/services/steps/delete',
    /**
     * GET binario de la imagen del servicio: ?service_id=… (mismo contrato que
     * /clinic/logo y /users/signature). Es público: lo consume la landing del
     * portal, donde el paciente todavía no tiene token.
     */
    /**
     * Prende o apaga `service_catalog.bookable_online`, y nada más. Es el único
     * escritor de esa columna: `/catalogoservicios/upsert` no la toca.
     */
    SERVICE_BOOKABLE_ONLINE: '/services/bookable-online',
    /** Único escritor de service_catalog.is_lab (trabajo de laboratorio, script 167). */
    SERVICE_LAB_WORK: '/services/lab-work',
    SERVICE_IMAGE: '/services/image',
    SERVICE_IMAGE_UPLOAD: '/services/image/upload',
    SERVICE_IMAGE_DELETE: '/services/image/delete',
    USER_SERVICES: '/services/user_services',
    USERS_SERVICES: '/users_services',
    USER_SERVICES_ASSIGN: '/services/assign',
    USERS: '/users',
    USERS_DOCTORS: '/users/doctors',
    USER_PREFERENCES: '/users/preferences',
    /** GET binario de la firma del doctor: ?user_id=… (mismo contrato que /clinic/logo). */
    USER_SIGNATURE: '/users/signature',
    USER_SIGNATURE_UPLOAD: '/users/signature/upload',
    USER_SIGNATURE_DELETE: '/users/signature/delete',
    APPOINTMENTS_AVAILABILITY: '/appointments_availability',
    APPOINTMENTS_UPSERT: '/appointments/upsert',
    APPOINTMENTS_UPDATE_COLOR: '/appointments/update_color',
    APPOINTMENTS_UPDATE_STATUS: '/appointments/update_status',
    APPOINTMENTS_RESCHEDULE: '/appointments/reschedule',
    APPOINTMENTS_DELETE: '/appointments/delete',
    APPOINTMENTS_LINK_INVOICE: '/appointments/link_invoice',
    APPOINTMENTS_FILTER_IDS: '/appointments/filter-ids',
    APPOINTMENTS_SEARCH: '/appointments/search',
    APPOINTMENTS_BULK_REASSIGN_DOCTOR: '/appointments/bulk-reassign-doctor',
    CLINIC_SESSIONS_LINK_INVOICE: '/sesiones_clinicas/link_invoice',
    SESSIONS_LINK_INVOICE: '/sesiones/link_invoice',
    REMINDERS: '/reminders',
    REMINDERS_UPSERT: '/reminders/upsert',
    REMINDERS_DELETE: '/reminders/delete',
    NOTIFICATIONS: '/notifications',
    NOTIFICATIONS_STATUS: '/notifications/status',
    ALERTS: '/alerts',
    APPOINTMENTS: '/appointments',
    PAYMENT_METHODS: '/metodospago/all',
    PAYMENTS_EDIT: '/payments/edit',
    CASHIER: {
        CASH_POINTS: '/cashier/cash-points',
        CASH_POINTS_SEARCH: '/cash_points/search',
        CASH_POINTS_UPSERT: '/cash_points/upsert',
        CASH_POINTS_DELETE: '/cash_points/delete',
        CASH_POINTS_STATUS: '/cash_points/status',
        MISCELLANEOUS_CATEGORIES: '/cashier/miscellaneous-categories',
        MISCELLANEOUS_CATEGORIES_GET: '/misc_categories',
        MISCELLANEOUS_CATEGORIES_UPSERT: '/misc_categories/upsert',
        MISCELLANEOUS_CATEGORIES_DELETE: '/misc_categories/delete',
        MISCELLANEOUS_TRANSACTIONS: '/cashier/miscellaneous-transactions',
        MISCELLANEOUS_TRANSACTIONS_GET: '/misc_transactions',
        MISCELLANEOUS_TRANSACTIONS_UPSERT: '/misc_transactions/upsert',
        MISCELLANEOUS_TRANSACTIONS_DELETE: '/misc_transactions/delete',
        PAYMENT_METHODS: '/metodospago/all',
        COTIZACIONES_HISTORY: '/cotizaciones-history',
        SESSIONS: '/cashier/sessions',
        SESSIONS_DETAILS: '/cash-session/details',
        SESSIONS_SEARCH: '/cash-session/search',
        SESSIONS_PRINT: '/cash-session/print',
        SESSIONS_ACTIVE: '/cash-session/active',
        SESSIONS_MOVEMENTS: '/cash-session/movements',
        SESSIONS_OPEN: '/cash-session/open',
        SESSIONS_OPEN_PRINT: '/cash-session/open/print',
        SESSIONS_CLOSE: '/cash-session/close',
        SESSIONS_CLOSE_PRINT: '/cash-session/close/print',
        SESSIONS_DECLARE: '/cash-session/declare',
        SESSIONS_PREFILL: '/cash-session/prefill',
        COTIZACIONES: '/cotizaciones',
    },
    CLINIC_CATALOG: {
        AILMENTS: '/catalogo_padecimientos',
        AILMENTS_UPSERT: '/padecimientos/upsert',
        AILMENTS_DELETE: '/padecimientos/delete',
        DENTAL_CONDITIONS: '/catalogo_condiciones_dentales',
        DENTAL_CONDITIONS_UPSERT: '/condicionesdentales/upsert',
        DENTAL_CONDITIONS_DELETE: '/condicionesdentales/delete',
        DENTAL_SURFACES: '/catalogo_superficies_dentales',
        DENTAL_SURFACES_UPSERT: '/superficiesdentales/upsert',
        DENTAL_SURFACES_DELETE: '/superficiesdentales/delete',
        MEDICATIONS: '/catalogo_medicamentos',
        MEDICATIONS_UPSERT: '/catalogo_medicamentos/upsert',
        MEDICATIONS_DELETE: '/catalogo_medicamentos/delete',
    },
    CLINIC_HISTORY: {
        BASE: '/clinic-history/:user_id',
        AILMENTS_CATALOG: '/catalogo_padecimientos',
        MEDICATIONS_CATALOG: '/catalogo_medicamentos',
        PERSONAL_HISTORY: '/antecedentes_personales',
        PERSONAL_HISTORY_UPSERT: '/antecedentes_personales/upsert',
        PERSONAL_HISTORY_DELETE: '/antecedentes_personales/delete',
        FAMILY_HISTORY: '/antecedentes_familiares',
        FAMILY_HISTORY_UPSERT: '/antecedentes_familiares/upsert',
        FAMILY_HISTORY_DELETE: '/antecedentes_familiares/delete',
        ALLERGIES: '/antecedentes_alergias',
        ALLERGIES_UPSERT: '/alergias/upsert',
        ALLERGIES_DELETE: '/alergias/delete',
        MEDICATIONS: '/antecedentes_medicamentos',
        MEDICATIONS_UPSERT: '/medicamentos/upsert',
        MEDICATIONS_DELETE: '/medicamentos/delete',
        PATIENT_HABITS: '/habitos_paciente',
        PATIENT_HABITS_UPSERT: '/habitos_paciente/upsert',
        PATIENT_SESSIONS: '/patient_sessions',
        SESSIONS_UPSERT: '/sesiones/upsert',
        SESSIONS_DELETE: '/sesiones/delete',
        SESSIONS_ATTACHMENT: '/sesiones/attachment',
        SESSIONS_ATTACHMENTS_BY_PATIENT: '/sesiones/attachments-by-patient',
        USERS_DOCUMENTS: '/api/users/documents',
        USERS_DOCUMENT: '/api/users/document',
        USERS_IMPORT: '/api/users/import',
    },
    ODONTOGRAM: {
        PATIENT_ODONTOGRAMS: '/patient_odontograms',
        CREATE_ODONTOGRAMS: '/create_odontograms',
        UPSERT_ODONTOGRAM: '/upsert_odontogram',
    },
    AI: {
        DOCTOR_QUERY: '/ai/doctor/query',
        ENHANCE_TEXT: '/ai/enhance-text',
        /** Genera tratamientos estructurados desde procedimiento y plan de próxima sesión */
        TREATMENTS: '/ai/treatments',
        /** Asistente virtual del portal del paciente. El patient_id efectivo sale del JWT, no del body. */
        PATIENT_QUERY: '/ai/patient/query',
    },
    PATIENT_DISCHARGE: '/patient/discharge',
    PATIENT_DISCHARGE_CANCEL: '/patient/discharge/cancel',
    /** Sends a YCloud WhatsApp template message (birthday, appointment_reminder, invoice_due) to a patient */
    PATIENTS_SEND_WHATSAPP_TEMPLATE: '/patients/send_whatsapp_template',
    /** History of WhatsApp messages (inbound/outbound with delivery status) by patient_id or study_order_id. */
    PATIENTS_WHATSAPP_MESSAGES: '/patients/whatsapp-messages',
    /** Batch-fetches current contact info (email, phone_number, alternative_phone) for one or more user ids */
    USER_CONTACT: '/user_contact',
    /** Lists WhatsApp templates as returned by YCloud (raw) — used to search/select a template's exact name + language when configuring a CommunicationTemplate */
    WHATSAPP_TEMPLATES: '/whatsapp-templates',
    /** Ambiente de prueba del agente de WhatsApp (workflow "WhatsApp Agent Sandbox"). */
    WHATSAPP_AGENT_SANDBOX: {
        /** POST { patient_id } | { phone }: abre una conversación de prueba */
        SESSIONS: '/whatsapp-agent/sandbox/sessions',
        /** GET ?session_id (vacío = la última del usuario): sesión + historial */
        SESSION: '/whatsapp-agent/sandbox/session',
        /** POST { session_id, text, config_override? }: el agente responde (síncrono) */
        MESSAGE: '/whatsapp-agent/sandbox/message',
        /** POST { session_id }: reanuda el agente después de un handoff */
        RESUME: '/whatsapp-agent/sandbox/resume',
    },
    CLINIC_UPDATE: '/clinic/update',
    AVAILABILITY_EXCEPTIONS_SEARCH: '/availability_exceptions/search',
    AVAILABILITY_EXCEPTIONS_UPSERT: '/availability_exceptions/upsert',
    AVAILABILITY_EXCEPTIONS_DELETE: '/availability_exceptions/delete',
    AVAILABILITY_RULES_SEARCH: '/availability_rules/search',
    AVAILABILITY_RULES_UPSERT: '/availability_rules/upsert',
    AVAILABILITY_RULES_DELETE: '/availability_rules/delete',
    COMMUNICATIONS: {
        BASE: '/communications',
        CHANNELS: '/communications/channels',
    },
    CONFIG: {
        AVAILABILITY_EXCEPTIONS: '/config/availability-exceptions',
        CALENDARS: '/config/calendars',
        SEDES: '/config/sedes',
        CLINICS: '/config/clinics',
        CURRENCIES: '/config/currencies',
        DOCTOR_AVAILABILITY: '/config/doctor-availability',
        DOCTORS: '/config/doctors',
        HOLIDAYS: '/config/holidays',
        SCHEDULES: '/config/schedules',
        SERVICES: '/config/services',
        SEQUENCES: '/config/sequences',
        SEQUENCES_UPSERT: '/config/sequences/upsert',
        SEQUENCES_DELETE: '/config/sequences/delete',
        SEQUENCES_PREVIEW: '/config/sequences/preview',
    },
    DASHBOARD: {
        SUMMARY: '/dashboard_summary',
        SALES_SUMMARY: '/dashboard_sales_summary',
        SALES_BY_SERVICE: '/dashboard_sales_by_service',
        INVOICE_STATUS: '/dashboard_invoice_status',
        NEW_VS_RECURRING_PATIENTS: '/dashboard_new_vs_recurring_patients',
        // Panel de Control Gerencial — n8n-workflows/dashboard-gerencial.json
        EXECUTIVE_SUMMARY:    '/dashboard/executive-summary',
        PRODUCCION_SUCURSAL:  '/dashboard/produccion-sucursal',
        PACIENTES_POR_DIA:    '/dashboard/pacientes-por-dia',
        VENTAS_POR_SERVICIO:  '/dashboard/ventas-por-servicio',
        EVOLUCION_MENSUAL:    '/dashboard/evolucion-mensual',
    },
    LOGIN: '/api/auth/login',
    LOGOUT: '/api/auth/logout',
    AUTH_ME: '/auth/me',
    USER_ACTIVE_SEDE: '/users/active-sede',
    /**
     * Portal del paciente — login sin password por código de un solo uso.
     * Los cuatro endpoints son públicos (noauth): el paciente todavía no tiene token.
     * VERIFY_CODE emite el mismo JWT que LOGIN. Contrato: docs/patient-portal.md
     */
    PATIENT_AUTH: {
        IDENTIFY: '/api/auth/patient/identify',
        SEND_CODE: '/api/auth/patient/send-code',
        VERIFY_CODE: '/api/auth/patient/verify-code',
        REGISTER: '/api/auth/patient/register',
        /** Datos públicos de la clínica para la landing /patient-login (sin token). */
        PUBLIC_CLINIC: '/api/public/clinic',
        /**
         * Reserva sin sesión, desde la landing. Variantes `_noauth` que ya existen
         * en el workflow de citas — el visitante todavía no tiene token.
         */
        PUBLIC_AVAILABILITY: '/appointments_availability_noauth',
        PUBLIC_APPOINTMENT_UPSERT: '/appointments/upsert_noauth',
        /** Sedes y consultorios visibles sin token: el visitante elige dónde atenderse. */
        PUBLIC_SEDES: '/sedes_noauth',
        PUBLIC_CALENDARS: '/calendars_noauth',
        /** Horarios de atención de una sede. Requiere `sede_id`. */
        PUBLIC_SCHEDULES: '/schedules_noauth',
        /**
         * Servicios que el paciente puede auto-agendar (`bookable_online`).
         * Devuelve sólo campos públicos, y omite los precios cuando la clínica
         * eligió no mostrarlos.
         */
        PUBLIC_SERVICES: '/services_noauth',
        /** Envía la confirmación de la cita al paciente y a la clínica. */
        APPOINTMENT_NOTIFY: '/api/public/appointment-notify',
    },
    /** Configuración → Portal del Paciente. Sólo actualiza; no crea clínicas. */
    PATIENT_PORTAL_CONFIG: '/clinic/patient-portal-config',
    /**
     * Configuración → Preferencias de Clínica. Tabla propia (`clinic_preferences`),
     * separada de los Datos de la Clínica: se carga una única vez tras el login.
     */
    CLINIC_PREFERENCES: {
        GET: '/clinic/preferences',
        UPSERT: '/clinic/preferences/upsert',
    },
    /**
     * Configuración → Colores de calendario. Matriz de color/modo/badge por
     * estado de cita, general (calendar_id null) u override por calendario.
     */
    CALENDAR_STATUS_DISPLAY: {
        SEARCH: '/calendar_status_display/search',
        UPSERT: '/calendar_status_display/upsert',
        DELETE: '/calendar_status_display/delete',
    },
    /**
     * Configuración → Colores de calendario → Origen del color. Qué niveles de la
     * cadena (servicio, doctor, calendario) cuentan al pintar una cita, general
     * (calendar_id null) u override por calendario.
     */
    CALENDAR_COLOR_SOURCE: {
        SEARCH: '/calendar_color_source/search',
        UPSERT: '/calendar_color_source/upsert',
        DELETE: '/calendar_color_source/delete',
    },
    /**
     * Configuración → Etapas de laboratorio. LIST trae todas (activas primero, con
     * orders_count / in_use); SAVE guarda la configuración completa en una
     * transacción (lab_stages_save, script 147).
     */
    /** Órdenes de laboratorio (flujo n8n "Lab Orders", script 148). */
    LAB_ORDERS: {
        SEARCH: '/lab-orders/search',
        BOARD: '/lab-orders/board',
        DETAIL: '/lab-orders/detail',
        SAVE: '/lab-orders/save',
        CHANGE_STAGE: '/lab-orders/change-stage',
        DELETE: '/lab-orders/delete',
        /** GET ?search=&category_id=&limit= — solo proveedores en una categoría de laboratorio. */
        LABORATORIES: '/lab-orders/laboratories',
        LAB_CATEGORIES: '/lab-orders/lab-categories',
        /** Adjuntos (script 173): POST multipart order_id + archivos → [{ attachments, order_id }]. */
        ATTACHMENTS_UPLOAD: '/lab-orders/attachments/upload',
        /** POST { order_id, attachment_id } → [{ attachments, order_id }]. */
        ATTACHMENTS_DELETE: '/lab-orders/attachments/delete',
        /** GET ?order_id=&id= → el archivo (binario). */
        ATTACHMENT: '/lab-orders/attachment',
    },
    /** Imagen Lab: catálogo de productos (flujo n8n "Lab Catalog", script 194). */
    LAB_CATALOG: {
        /** GET ?include_inactive=true */
        TREE: '/lab-catalog/tree',
        /** POST { product_id, line } → los artículos que se proponen. */
        RESOLVE: '/lab-catalog/resolve',
        /** GET ?search= */
        ARTICLES: '/lab-catalog/articles',
        /** POST { entity: family | product | attribute | stages, data } → { id } (script 209). */
        SAVE: '/lab-catalog/save',
    },
    /** Imagen Lab: solicitudes de pedido (flujo n8n "Lab Requests", script 196). */
    LAB_REQUESTS: {
        SEARCH: '/lab-requests/search',
        /** GET ?id= */
        DETAIL: '/lab-requests/detail',
        SAVE: '/lab-requests/save',
        /** POST { id, status, reason?, note? } */
        STATUS: '/lab-requests/status',
        /** GET → a quién se le puede asignar una orden de trabajo (script 198). */
        RESPONSIBLES: '/lab-requests/responsibles',
        /** POST { id, version, assignments: [{ item_id, responsible_id }] } → la solicitud con sus órdenes de trabajo. */
        ASSIGN: '/lab-requests/assign',
        /** POST multipart request_id, item_id? + archivos → la solicitud. */
        ATTACHMENTS_UPLOAD: '/lab-requests/attachments/upload',
        /** POST { request_id, id } → la solicitud. */
        ATTACHMENTS_DELETE: '/lab-requests/attachments/delete',
        /** GET ?request_id=&id= → el archivo (binario). */
        ATTACHMENT: '/lab-requests/attachment',
        /** GET ?study_order_id= → la derivación de una orden de estudio (script 197). */
        REFERRAL: '/lab-requests/referral',
        /** GET ?doctor_id= */
        DOCTOR_SEGMENT: '/lab-requests/doctor-segment',
        /** POST { doctor_id, segment | null } */
        DOCTOR_SEGMENT_SAVE: '/lab-requests/doctor-segment/save',
    },
    /** Imagen Lab: órdenes de trabajo (mismo flujo n8n "Lab Requests", script 199). */
    LAB_WORK_ORDERS: {
        SEARCH: '/lab-work-orders/search',
        /** GET ?id= */
        DETAIL: '/lab-work-orders/detail',
    },
    LAB_STAGES: {
        LIST: '/lab-stages',
        SAVE: '/lab-stages/save',
    },
    ORDERS: '/orders',
    PERMISSIONS: '/permissions',
    PERMISSION_USERS: '/permission_users',
    PERMISSIONS_UPSERT: '/permisos/upsert',
    PERMISSIONS_DELETE: '/permisos/delete',
    PROVIDERS: '/providers',
    PURCHASES: {
        INVOICES: '/purchases/invoices',
        INVOICES_ALL: '/all_invoices',
        INVOICE_ITEMS: '/invoice_items',
        INVOICE_PAYMENTS: '/invoice_payments',
        INVOICE_ALLOCATIONS: '/invoice_allocations',
        API_INVOICE_PRINT: '/api/invoice/print',
        API_INVOICE_IMPORT: '/api/invoice/import',
        INVOICES_ITEMS_UPSERT: '/invoices/items/upsert',
        INVOICES_ITEMS_DELETE: '/invoices/items/delete',
        INVOICES_CONFIRM: '/invoices/confirm',
        INVOICES_UPSERT: '/invoices/upsert',
        ORDERS: '/purchases/orders',
        ORDERS_ALL: '/all_orders',
        ORDER_ITEMS: '/order_items',
        ORDER_INVOICES: '/order_invoices',
        ORDER_PAYMENTS: '/order_payments',
        ORDER_INVOICE: '/order/invoice',
        ORDERS_UPSERT: '/orders/upsert',
        PAYMENTS: '/purchases/payments',
        PAYMENTS_ALL: '/all_payments',
        PAYMENT_ALLOCATIONS: '/payment_allocations',
        API_PAYMENT_PRINT: '/api/payment/print',
        INVOICE_PAYMENT: '/invoice/payment',
        QUOTES: '/purchases/quotes',
        QUOTES_ALL: '/quotes',
        QUOTES_ITEMS: '/quote_items',
        QUOTES_LINES_UPSERT: '/quote/lines/upsert',
        QUOTES_LINES_DELETE: '/quote/lines/delete',
        QUOTES_ORDERS: '/quote_orders',
        QUOTES_INVOICES: '/quote_invoices',
        QUOTES_PAYMENTS: '/quote_payments',
        QUOTES_UPSERT: '/quotes/upsert',
        QUOTES_PRINT: '/api/quote/print',
        QUOTES_LINES_SCHEDULE: '/quote/lines/schedule',
        QUOTE_DELETE: '/quote/delete',
        QUOTE_CONFIRM: '/quote/confirm',
        QUOTE_REJECT: '/quote/reject',
        SERVICES: '/purchases/services',
        SERVICES_ALL: '/services',
        SERVICES_UPSERT: '/catalogoservicios/upsert',
        SERVICES_DELETE: '/catalogoservicios/delete',
        MISC_CATEGORIES: '/misc_categories',
        USERS: '/users',
    },
    QUOTES: '/quotes',
    RESET_PASSWORD: '/reset-password',
    /** Ruta de frontend (no API) de la landing pública del portal del paciente. */
    PATIENT_LOGIN_PAGE: '/patient-login',
    ROLES: '/roles',
    ROLES_ASSIGN: '/roles/assign',
    ROLES_UPSERT: '/roles/upsert',
    ROLES_DELETE: '/roles/delete',
    SALES: {
        INVOICES: '/sales/invoices',
        INVOICES_ALL: '/all_invoices',
        INVOICE_ITEMS: '/invoice_items',
        INVOICE_PAYMENTS: '/invoice_payments',
        INVOICE_ALLOCATIONS: '/invoice_allocations',
        API_INVOICE_PRINT: '/api/invoice/print',
        API_INVOICE_IMPORT: '/api/invoice/import',
        INVOICES_ITEMS_UPSERT: '/invoices/items/upsert',
        INVOICES_ITEMS_DELETE: '/invoices/items/delete',
        INVOICES_CONFIRM: '/invoices/confirm',
        INVOICES_UPSERT: '/invoices/upsert',
        ORDERS: '/sales/orders',
        ORDERS_ALL: '/all_orders',
        ORDER_ITEMS: '/order_items',
        ORDER_INVOICES: '/order_invoices',
        ORDER_PAYMENTS: '/order_payments',
        ORDER_INVOICE: '/order/invoice',
        ORDERS_UPSERT: '/orders/upsert',
        PAYMENT_METHODS: '/sales/payment-methods',
        PAYMENT_METHODS_UPSERT: '/metodospago/upsert',
        PAYMENT_METHODS_DELETE: '/metodospago/delete',
        PAYMENTS: '/sales/payments',
        PAYMENTS_ALL: '/all_payments',
        PAYMENT_ALLOCATIONS: '/payment_allocations',
        API_PAYMENT_PRINT: '/api/payment/print',
        INVOICE_PAYMENT: '/invoice/payment',
        INVOICE_UNDO: '/invoice/undo',
        INVOICE_ITEMS_EDIT_WITH_REALLOCATION: '/invoice/items/edit-with-reallocation',
        INVOICE_PAYMENT_STATE_SET: '/invoice/payment-state/set',
        PAYMENT_UNDO: '/payment/undo',
        PAYMENT_EDIT_WITH_REALLOCATION: '/payment/edit-with-reallocation',
        CREDIT_NOTE_UNDO: '/credit_note/undo',
        QUOTES: '/sales/quotes',
        QUOTES_ITEMS: '/quote_items',
        QUOTES_LINES_UPSERT: '/quote/lines/upsert',
        QUOTES_LINES_DELETE: '/quote/lines/delete',
        QUOTES_LINES_SCHEDULE: '/quote/lines/schedule',
        QUOTES_ORDERS: '/quote_orders',
        QUOTES_INVOICES: '/quote_invoices',
        QUOTES_PAYMENTS: '/quote_payments',
        QUOTE_APPOINTMENTS: '/quote_appointments',
        QUOTE_CLINIC_SESSIONS: '/quote_clinic_sessions',
        QUOTES_UPSERT: '/quotes/upsert',
        QUOTE_DELETE: '/quote/delete',
        QUOTE_UNDO: '/quote/undo',
        QUOTE_CONFIRM: '/quote/confirm',
        QUOTE_REJECT: '/quote/reject',
        QUOTE_CONFIRM_URL: (id: string) => `/quote/confirm?id=${id}`,
        QUOTE_REJECT_URL: (id: string) => `/quote/reject?id=${id}`,
        QUOTE_PRINT: '/api/quote/print',
        QUOTE_PRINT_URL: (id: string) => `/api/quote/print?id=${id}`,
        SERVICES: '/sales/services',
        USERS: '/users',
    },
    SET_FIRST_PASSWORD: '/set-first-password',
    SHARED_STUDIES: '/shared-studies',
    STUDIES: '/studies',
    SYSTEM: {
        ACCESS: '/system/access',
        ACCESS_LOGS: '/access_logs',
        ALERT_ACTIONS: '/system/alert-actions',
        ALERT_CATEGORIES: '/alert_categories',
        ALERT_CATEGORY: '/alert_category',
        ALERT_CONFIG_WEBHOOK: '/system/alert-config',
        ALERT_EXECUTION_HISTORY: '/system/alert-execution-history',
        ALERT_SCHEDULER_RUN: '/system/alert-scheduler',
        ALERT_INSTANCES: '/system/alert-instances',
        ALERT_STATISTICS: '/system/alert-statistics',
        ALERT_INSTANCES_COMPLETE: '/system/alert-instances/complete',
        ALERT_INSTANCES_IGNORE: '/system/alert-instances/ignore',
        ALERT_INSTANCES_SEND_EMAIL: '/system/alert-instances/send-email',
        ALERT_INSTANCES_SEND_SMS: '/system/alert-instances/send-sms',
        ALERT_INSTANCES_SEND_WHATSAPP: '/system/alert-instances/send-whatsapp',
        ALERT_INSTANCES_SNOOZE: '/system/alert-instances/snooze',
        ALERT_INSTANCES_CALL_REGISTER: '/system/alert-instances/call-register',
        ALERT_INSTANCES_NOTES: '/system/alert-instances/notes',
        ALERT_RULES: '/system/alert-rules',
        ALERT_RULES_TEST: '/system/alert-rules/test',
        ALERTS_CONFIG: '/system/alerts-config',
        AUDIT: '/system/audit',
        AUDIT_LOGS: '/audit_logs',
        AUDIT_LOG_ENTITIES: '/audit_logs/entities',
        AUDIT_LOG_ENTITY_HISTORY: '/audit_logs/entity_history',
        COMMUNICATION_HISTORY: '/system/communication-history',
        COMMUNICATION_TEMPLATES: '/system/communication-templates',
        COMMUNICATION_TEMPLATE: '/system/communication-template',
        CONFIG: '/system/config',
        CONFIGS: '/configs',
        CONFIGS_UPSERT: '/configs/upsert',
        CONFIGS_DELETE: '/configs/delete',
        ERRORS: '/system/errors',
        ERROR_LOGS: '/error_logs',
        EXECUTION_HISTORY: '/system/execution-history',
        NOTIFICATION_PLATFORMS: '/notification-platforms',
        NOTIFICATION_CATEGORIES: '/notification-categories',
        NOTIFICATION_SETTINGS: '/global-notification-settings',
        NOTIFICATION_SETTINGS_UPSERT: '/global-notification-settings',
        NOTIFICATION_CHECK: '/notification-check',
        USER_COMMUNICATION_PREFERENCES: '/user-communication-preferences',
        USER_COMMUNICATION_PREFERENCES_BY_EMAIL: '/user-communication-preferences/by-email',
        USER_COMMUNICATION_PREFERENCES_BY_ID: '/user-communication-preferences/by-id',
        TABLES: '/system/tables',
        USERS: '/system/users',
        API_AUTH_CHECK_FIRST_PASSWORD: '/api/auth/check-requirements-first-password',
        API_AUTH_FIRST_TIME_PASSWORD_TOKEN: '/api/auth/first-time-password-token',
        RECOVER_EMAIL: '/api/auth/recover/email',
        RESET_PASSWORD_CHANGE: '/api/auth/recover/change',
        SET_FIRST_PASSWORD_API: '/api/auth/set-first-password',
        API_AUTH_PASSWORD_CHANGE: '/api/auth/password-change',
        DATA_IMPORT: '/system/data-import',
    },
    ORDER_INVOICE: '/order/invoice',
    USER_DEPENDANT: '/user_dependant',
    /** Pacientes a cargo de un tutor (`?user_id=` del tutor). */
    USERS_DEPENDENTS: '/users/dependents',
    /** Vincula/desvincula un dependiente: solo toca `is_dependant` y `responsible_contact_id`. */
    USERS_RESPONSIBLE: '/users/responsible',
    USERS_UPSERT: '/users/upsert',
    USER_NOTES: '/user/notes',
    USERS_ACTIVATE: '/users/activate',
    USERS_SEND_EMAIL: '/users/send_email',
    ROLES_USER_ROLES: '/roles/user_roles',
    ROLE_USERS: '/role_users',
    ROLE_USERS_UPSERT: '/role_users/upsert',
    ROLE_USERS_DELETE: '/role_users/delete',
    ROLE_PERMISSIONS: '/role_permissions',
    ROLE_PERMISSIONS_UPSERT: '/role_permisos/upsert',
    ROLE_PERMISSIONS_DELETE: '/role_permisos/delete',
    ROLE_PERMISSIONS_BULK_ASSIGN: '/role_permissions/bulk_assign',
    EXCEPTIONS: '/exceptions',
    HOLIDAYS_UPSERT: '/feriados/upsert',
    HOLIDAYS_DELETE: '/feriados/delete',
    CLINIC_SCHEDULES: '/schedules',
    CLINIC_SCHEDULES_UPSERT: '/clinicschedules/upsert',
    CLINIC_SCHEDULES_DELETE: '/clinicschedules/delete',
    SEDES: '/sedes',
    SEDE: '/sede',
    SEDE_UPSERT: '/sede',
    SEDE_DELETE: '/sede',
    SERVICES_UPSERT: '/catalogoservicios/upsert',
    SERVICES_DELETE: '/catalogoservicios/delete',
    TREATMENT_PLANS: {
        VALIDATE_AVAILABILITY: '/treatment-plans/validate-availability',
        CREATE: '/treatment-plans/create',
        GET: '/treatment-plans',
        GET_BY_PATIENT: '/treatment-plans/patient',
        SEQUENCE_UPSERT: '/treatment-plans/sequences/upsert',
        SEQUENCE_DELETE: '/treatment-plans/sequences/delete',
        SEQUENCE_STATUS: '/treatment-plans/sequences/status',
        SEQUENCE_SCHEDULE: '/treatment-plans/sequences/schedule',
        SEQUENCE_ABANDON_CHECK: '/treatment-plans/sequences/abandon-check',
        SEQUENCE_ADD_SESSION: '/treatment-plans/sequences/add-session',
    },
    MUTUAL_SOCIETIES: '/mutual-societies',
    MUTUAL_SOCIETIES_UPSERT: '/mutual-society',
    MUTUAL_SOCIETIES_DELETE: '/mutual-society',
    MUTUAL_SOCIETIES_ASSIGN_USER: '/mutual-society/user',
    PATIENT_GROUPS: '/grupos_paciente',
    PATIENT_GROUP: '/grupo_paciente',
    PATIENT_GROUP_UPSERT: '/grupo_paciente',
    PATIENT_GROUP_DELETE: '/grupo_paciente',
    PATIENT_GROUP_PATIENTS: '/grupo_paciente/pacientes',
    PATIENT_GROUP_ASSIGN: '/grupo_paciente/asignar',
    PATIENT_GROUP_REMOVE: '/grupo_paciente/quitar',
    PATIENT_GROUPS_BY_PATIENT: '/paciente/grupos',
    PATIENT_GROUP_SERVICES: '/grupo_paciente/servicios',
    PATIENT_GROUP_SERVICES_ASSIGN: '/grupo_paciente/servicios/asignar',
    PATIENT_GROUP_SERVICES_REMOVE: '/grupo_paciente/servicios/quitar',
    PROVIDER_GROUPS: '/grupos_proveedor',
    PROVIDER_GROUP: '/grupo_proveedor',
    PROVIDER_GROUP_UPSERT: '/grupo_proveedor',
    PROVIDER_GROUP_DELETE: '/grupo_proveedor',
    PROVIDER_GROUP_PROVIDERS: '/grupo_proveedor/proveedores',
    PROVIDER_GROUP_ASSIGN: '/grupo_proveedor/asignar',
    PROVIDER_GROUP_REMOVE: '/grupo_proveedor/quitar',
    PROVIDER_GROUPS_BY_PROVIDER: '/proveedor/grupos',
    PRINT_TEMPLATES:        '/print-templates',
    PRINT_TEMPLATES_UPSERT: '/print-templates/upsert',
    PRINT_TEMPLATES_DELETE: '/print-templates/delete',
    /** Emails a quote/invoice/credit note/payment with its PDF (rendered in the browser) attached. */
    DOCUMENTS_SEND:         '/api/documents/send',
    MEDICAL_INSTRUCTION_TEMPLATES:        '/medical-instruction-templates',
    MEDICAL_INSTRUCTION_TEMPLATES_UPSERT: '/medical-instruction-templates/upsert',
    MEDICAL_INSTRUCTION_TEMPLATES_DELETE: '/medical-instruction-templates/delete',
    PATIENT_MEDICAL_INSTRUCTIONS:        '/patient-medical-instructions',
    PATIENT_MEDICAL_INSTRUCTIONS_UPSERT: '/patient-medical-instructions/upsert',
    PATIENT_MEDICAL_INSTRUCTIONS_DELETE: '/patient-medical-instructions/delete',
    PRESCRIPTION_TEMPLATES:        '/prescription-templates',
    PRESCRIPTION_TEMPLATES_UPSERT: '/prescription-templates/upsert',
    PRESCRIPTION_TEMPLATES_DELETE: '/prescription-templates/delete',
    PATIENT_PRESCRIPTIONS:         '/patient-prescriptions',
    PATIENT_PRESCRIPTIONS_UPSERT:  '/patient-prescriptions/upsert',
    PATIENT_PRESCRIPTIONS_DELETE:  '/patient-prescriptions/delete',
    STICKY_NOTES: '/sticky-notes',
    STICKY_NOTES_UPSERT: '/sticky-notes/upsert',
    STICKY_NOTES_DELETE: '/sticky-notes/delete',
    REPORTS: {
        CIERRE_CAJA:          '/reports/cierre-caja',
        COBROS_DIA:           '/reports/cobros-dia',
        CUENTAS_CORRIENTES:   '/reports/cuentas-corrientes',
        PRESUPUESTOS:         '/reports/estado-presupuestos',
        PRODUCCION_DOCTOR:    '/reports/produccion-doctor',
        TRATAMIENTOS:         '/reports/tratamientos-realizados',
        COMPARATIVO_PROD:     '/reports/comparativo-produccion',
        HONORARIOS:           '/reports/honorarios',
        NUEVOS_PACIENTES:     '/reports/nuevos-pacientes',
        PACIENTES_INACTIVOS:  '/reports/pacientes-inactivos',
        TRATAMIENTOS_CURSO:   '/reports/tratamientos-en-curso',
        OCUPACION_AGENDA:     '/reports/ocupacion-agenda',
        CANCELACIONES:        '/reports/cancelaciones',
        INGRESOS_PERIODO:     '/reports/ingresos-periodo',
        FACTURACION_COBRANZA: '/reports/facturacion-cobranza',
        DEUDORES:             '/reports/deudores',
        SERVICIOS:            '/reports/servicios',
        GASTOS_OPERATIVOS:    '/reports/gastos-operativos',
        ESTADO_RESULTADOS:    '/reports/estado-resultados',
        KPIS:                 '/reports/kpis',
        USERS_BY_ROLE:        '/reports/users-by-role',
        BALANCE_MENSUAL:      '/reports/balance-mensual',
    },
    /**
     * Órdenes de estudio. Ojo: `ORDERS` (arriba) son las órdenes de compra/venta
     * que nacen al confirmar un presupuesto — cosa distinta.
     *
     * En `LIST` con `scope=mine` el doctor NO viaja en el query: el workflow lo
     * saca de `jwtPayload.userId`. Mandar `scope=clinic` sin el permiso
     * STUDY_ORDERS_VIEW_ALL devuelve igual sólo lo propio.
     */
    STUDY_ORDERS: {
        LIST:          '/study-orders',
        /** Tablero por estados: GET con los filtros de la lista + `limit` por columna (`column`/`offset` = cargar más). */
        BOARD:         '/study-orders/board',
        DETAIL:        '/study-orders/detail',
        UPSERT:        '/study-orders/upsert',
        SUBMIT:        '/study-orders/submit',
        CANCEL:        '/study-orders/cancel',
        ACKNOWLEDGE:   '/study-orders/acknowledge',
        /** Cambio de estado a mano: agenda pendiente y entregada. */
        STATUS:        '/study-orders/status',
        /** Asigna (o deja sin asignar) el responsable de la orden en la clínica. */
        ASSIGN:        '/study-orders/assign',
        /** Usuarios a los que se puede asignar una orden (con STUDY_ORDERS_VIEW_ALL). */
        ASSIGNEES:     '/study-orders/assignees',
        DELETE:        '/study-orders/delete',
        OPTIONS:       '/study-orders/options',
        LINK_PATIENT:  '/study-orders/link-patient',
        RECOMPUTE:     '/study-orders/recompute',
        RESCHEDULE:    '/study-orders/reschedule',
        LINK_APPOINTMENT: '/study-orders/link-appointment',
        BY_APPOINTMENT:   '/study-orders/by-appointment',
        BOOKING_TOKEN: '/study-orders/booking-token',
        /** Portal del paciente: sus órdenes. El paciente sale del token, no del query. */
        PATIENT:       '/study-orders/patient',
        /** Marca un punto a revisar (lo que el agente de WhatsApp no tuvo claro). */
        REVIEW_ITEM_UPDATE: '/study-orders/review-items/update',
        /** Chatter de la orden (GET ?id=): seguidores, mensajes y bitácora. */
        CHATTER:       '/study-orders/chatter',
        /** Escribe en el chatter (multipart): order_id, kind ('message' | 'note'), body y file0..fileN. */
        MESSAGE_POST:  '/study-orders/messages/post',
        /** Adjunto de un mensaje del chatter: GET ?message_id=&id= devuelve el archivo. */
        MESSAGE_FILE:  '/study-orders/messages/file',
        /** Seguir / dejar de seguir, sumar / quitar seguidores: { order_id, action, user_id? }. */
        FOLLOWERS:     '/study-orders/followers',
        /** GET ?id= : a quién se puede sumar como seguidor. */
        FOLLOWER_CANDIDATES: '/study-orders/followers/candidates',
        /** Original (foto o PDF) recibido por WhatsApp: GET ?intake_id=&id= devuelve el archivo. */
        WHATSAPP_INTAKE_FILE:    '/study-orders/whatsapp-intakes/file',
        /** Frente o dorso de un borrador (multipart): order_id, side ('front' | 'back') y file. Reemplaza al anterior. */
        IMAGE_UPLOAD:  '/study-orders/images/upload',
        /** { order_id, side } */
        IMAGE_DELETE:  '/study-orders/images/delete',
        /** GET ?order_id=&id= devuelve el archivo. */
        IMAGE_FILE:    '/study-orders/images/file',
        /** Carga asistida (multipart: front, back opcional): lee la orden y devuelve los datos para el formulario. No guarda nada. */
        EXTRACT:       '/study-orders/extract',
        /** Públicos: el paciente llega con el token del link, sin sesión. */
        PUBLIC_DETAIL: '/study-orders/public_noauth',
        PUBLIC_BOOK:   '/study-orders/public-book_noauth',
    },
    SERVICE: '/service',
    LICENSE: {
        GET:  '/license',
        SAVE: '/license',
    },
    SUBSCRIPTIONS: {
        LIST:   '/subscriptions',
        CREATE: '/subscriptions',
    },
    /** Comandos de voz (workflow "Voz - Interpretar", generado por scripts/n8n/generate-help-workflows.mjs). */
    VOICE: {
        /**
         * Frase que el intérprete local de un módulo no entendió: { domain, text, context } →
         * { domain, confidence, result } validado (OpenAI, no lee ni escribe la base).
         */
        INTERPRET: '/voice/interpret',
    },
    /**
     * Asistente guiado (workflows generados por scripts/n8n/generate-help-workflows.mjs).
     * Ver docs/onboarding-asistente.md.
     */
    HELP: {
        /** Estado de cada paso, derivado de los datos reales (`help_onboarding_status()`). */
        ONBOARDING_STATUS:   '/help/onboarding/status',
        /** Omitir / reactivar un paso o guardar una nota de implementador. */
        ONBOARDING_PROGRESS: '/help/onboarding/progress',
        /** RAG sobre el catálogo + OpenAI. Devuelve respuesta, links y guía validados. */
        ASSISTANT_CHAT:      '/help/assistant/chat',
        /** 👍/👎 de una respuesta: alimenta la cola de preguntas sin resolver. */
        ASSISTANT_FEEDBACK:  '/help/assistant/feedback',
        /** Versión del catálogo publicado en la BD del cliente. */
        CATALOG_VERSION:     '/help/catalog/version',
        /** Publica el catálogo que trae este frontend (requiere HELP_CATALOG_SYNC). */
        CATALOG_SYNC:        '/help/catalog/sync',
        /** Pide el video de un caso de uso (lo genera el worker de scripts/videos). */
        VIDEO_REQUEST:       '/help/videos/request',
        /** Videos publicados, uno por guía, en el idioma pedido (o el español). */
        VIDEOS:              '/help/videos',
        /** Panel de métricas del asistente (HELP_INSIGHTS_VIEW). */
        INSIGHTS:            '/help/insights',
        /** Resolver/ignorar una pregunta o cambiar el estado de un ticket. */
        SUPPORT_UPDATE:      '/help/support/update',
        /** Ajustes del asistente que fija la clínica (mascota visible). */
        SETTINGS:            '/help/settings',
    },
    // Periodontograma — flujo n8n "Perio Record" (database/scripts/163)
    PERIO_RECORD: {
        EXAMS:        '/perio/exams',
        EXAM_SAVE:    '/perio/exams/save',
        EXAM_CLOSE:   '/perio/exams/close',
        EXAM_DELETE:  '/perio/exams/delete',
        EXAM_LINK_INVOICE: '/perio/exams/link-invoice',
        EXAM_AMEND:   '/perio/exams/amend',
    },
    // Ficha estética — flujo n8n "Aesthetic Record" (database/scripts/151)
    AESTHETIC_RECORD: {
        SESSIONS:         '/aesthetic/sessions',
        SESSION_SAVE:     '/aesthetic/sessions/save',
        SESSION_DELETE:   '/aesthetic/sessions/delete',
        SESSION_CLOSE:    '/aesthetic/sessions/close',
        SESSION_VOID:     '/aesthetic/sessions/void',
        SESSION_LINK_INVOICE: '/aesthetic/sessions/link_invoice',
        NOTE_ADD:         '/aesthetic/notes/add',
        PHOTO_UPLOAD:     '/aesthetic/photos/upload',
        PHOTO_DELETE:     '/aesthetic/photos/delete',
        PHOTO_ALIGNMENT:  '/aesthetic/photos/alignment',
        CONSENTS_SIGN:    '/aesthetic/consents/sign',
        CONSENTS_REUSE:   '/aesthetic/consents/reuse',
        FILE:             '/aesthetic/file',
        SERVICE_CONFIGS:  '/services/aesthetic-config',
        SERVICE_CONFIG_SAVE: '/services/aesthetic-config/save',
        CONSENT_TEMPLATES:   '/services/consent-templates',
        CONSENT_TEMPLATE_SAVE: '/services/consent-templates/save',
    },
    MEASUREMENT_UNITS: {
        LIST:   '/measurement-units',
        SAVE:   '/measurement-units/save',
        DELETE: '/measurement-units/delete',
        /** Unit of each service (service_catalog.unit_id) */
        SERVICE_UNITS: '/services/units',
        SERVICE_UNIT_SAVE: '/services/unit/save',
    },
};
