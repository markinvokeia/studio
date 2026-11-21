'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Can } from '@/components/auth/Can';
import { useAlertNotifications, AlertNotificationsProvider } from '@/context/alert-notifications-context';
import { useAuth } from '@/context/AuthContext';
import { API_ROUTES } from '@/constants/routes';
import { ALERT_CENTER_PERMISSIONS, LAB_ORDERS_PERMISSIONS } from '@/constants/permissions';
import { toast } from '@/hooks/use-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { AlertInstance, AlertAction, AlertCategory, LabStage } from '@/lib/types';
import { api } from '@/services/api';
import { usePatientView } from '@/stores/patient-view-store';
import { BulkActionsFloatingBar } from '@/components/alerts/bulk-actions-floating-bar';
import { AlertEmailComposerDialog } from '@/components/alerts/alert-email-composer-dialog';
import { LabOrderDetailSheet } from '@/components/lab-orders/lab-order-detail-sheet';
import { fetchLabStages } from '@/services/lab-stages';
import { cn, formatDisplayDate } from '@/lib/utils';
import {
    AlertTriangle,
    Calendar,
    CheckCircle,
    ChevronDown,
    Clock,
    DollarSign,
    FileText,
    Filter,
    FlaskConical,
    Mail, MessageSquare,
    Phone, Printer,
    RefreshCw,
    Stethoscope,
    User,
    UserPlus,
    XCircle,
    MessageCircle,
    BellRing,
    Loader2
} from 'lucide-react';
import { ChevronLeftIcon, ChevronRightIcon, DoubleArrowLeftIcon, DoubleArrowRightIcon } from '@radix-ui/react-icons';
import { useTranslations } from 'next-intl';
import React from 'react';
import { useVoiceScreen } from '@/hooks/use-voice-screen';
import { useVoiceBridge } from '@/lib/voice/screen-bridge';
import type { AlertsVoiceBridge } from '@/lib/types';

type DisplayField = {
    label: string;
    source_column: string;
    type: 'text' | 'datetime' | 'number' | 'boolean';
};

const getFieldValue = (alert: AlertInstance, sourceColumn: string): any => {
    const dataSource = alert.details_json?.data;
    if (dataSource && sourceColumn in dataSource) {
        return dataSource[sourceColumn];
    }
    const parts = sourceColumn.split('.');
    let value: any = alert.details_json;
    for (const part of parts) {
        value = value?.[part];
    }
    return value;
};

type DisplayFieldHelpers = {
    yesLabel: string;
    noLabel: string;
    // Translates known enum-like column values (e.g. invoice payment_status) into the current
    // locale. Returns undefined when the column isn't a recognized enum, so the raw value falls
    // through untouched instead of showing a translation-missing artifact.
    translateStatus: (sourceColumn: string, raw: string) => string | undefined;
};

const formatFieldValue = (value: any, type: string, sourceColumn: string, helpers: DisplayFieldHelpers): string => {
    if (value === null || value === undefined) return '-';

    // Date-only strings (e.g. a birthday "1969-07-29") have no real time component, so
    // parsing them with `new Date()` treats them as UTC midnight and shifts them back a
    // day once converted to a negative-offset timezone (e.g. GMT-3). Format them from
    // their y/m/d parts instead of going through a Date/toLocaleString conversion.
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return formatDisplayDate(value);
    }

    if (type === 'datetime' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value))) {
        const date = value instanceof Date ? value : new Date(value);
        if (!isNaN(date.getTime())) {
            return date.toLocaleString('es-UY', { dateStyle: 'medium', timeStyle: 'short' });
        }
    }

    switch (type) {
        case 'number':
            if (typeof value === 'number') {
                return value.toLocaleString('es-UY');
            }
            return String(value);
        case 'boolean':
            return value ? helpers.yesLabel : helpers.noLabel;
        default: {
            if (typeof value === 'string') {
                const translated = helpers.translateStatus(sourceColumn, value);
                if (translated) return translated;
            }
            return String(value ?? '-');
        }
    }
};

const renderDisplayFields = (alert: AlertInstance, fields: DisplayField[], helpers: DisplayFieldHelpers) => {
    if (!fields || fields.length === 0) return null;

    return (
        <div className="mt-1 flex items-center gap-3 flex-wrap text-xs">
            {fields.map((field, idx) => {
                const value = getFieldValue(alert, field.source_column);
                const formattedValue = formatFieldValue(value, field.type, field.source_column, helpers);
                return (
                    <span key={idx} className="flex items-center gap-1">
                        <span className="text-muted-foreground">{field.label}:</span>
                        <span className="font-medium">{formattedValue}</span>
                    </span>
                );
            })}
        </div>
    );
};

const getPatientName = (alert: any): string | undefined => {
    const patientName = alert.details_json?.patient?.full_name;
    if (typeof patientName === 'string' && patientName.trim() !== '') {
        return patientName.trim();
    }

    return undefined;
};

const buildAlertTitle = (title: string, patientName?: string): string => {
    const normalizedTitle = typeof title === 'string' ? title.trim() : '';
    if (!patientName) {
        return normalizedTitle;
    }

    return normalizedTitle ? `${normalizedTitle} - ${patientName}` : patientName;
};

const getAlertPatientIdValue = (alert: any): string => {
    if (alert?.patient_id) return alert.patient_id;
    const id = alert?.details_json?.patient?.id ?? alert?.details_json?.patient_id;
    if (typeof id === 'string') return id;
    if (typeof id === 'number') return String(id);
    return '';
};

type PatientContact = { email: string; phone: string };

// Batch-fetches current contact info for the given patient ids. Called every time alerts are
// (re)loaded so Email/WhatsApp enablement always reflects the live patient record, not a cache
// that could go stale if a patient's phone/email changes between reloads.
const fetchPatientContacts = async (patientIds: string[]): Promise<Record<string, PatientContact>> => {
    if (patientIds.length === 0) return {};
    try {
        const response = await api.post(API_ROUTES.USER_CONTACT, { ids: patientIds });
        const contacts: any[] = Array.isArray(response) ? response : [];
        const map: Record<string, PatientContact> = {};
        contacts.forEach((c) => {
            if (!c?.id) return;
            // `effective_phone` is resolved server-side: for a dependent patient with no phone of
            // their own it holds the responsible contact's phone (so WhatsApp stays enabled and the
            // send endpoint delivers to the guardian). Falls back to the raw column for safety.
            // `alternative_phone` is the patient's landline: it can't receive WhatsApp, so it never counts.
            const phone = (typeof c.effective_phone === 'string' && c.effective_phone.trim())
                || (typeof c.phone_number === 'string' && c.phone_number.trim())
                || '';
            map[String(c.id)] = { email: typeof c.email === 'string' ? c.email.trim() : '', phone };
        });
        patientIds.forEach(id => { if (!(id in map)) map[id] = { email: '', phone: '' }; });
        return map;
    } catch (error) {
        console.error('Failed to fetch patient contact info:', error);
        return {};
    }
};

const fetchAlerts = async (status?: string, priority?: string, page: number = 1, limit: number = 50) => {
    try {
        const query: Record<string, string> = {};
        if (status !== undefined) query.status = status;
        if (priority !== undefined) query.priority = priority;
        query.page = page.toString();
        query.limit = limit.toString();
        const response = await api.get(API_ROUTES.SYSTEM.ALERT_INSTANCES, query);
        if (!response || (Array.isArray(response) && response.length === 1 && Object.keys(response[0]).length === 0)) {
            return { alerts: [], totalRecords: 0 };
        }
        const alerts: AlertInstance[] = response.map((alert: any) => {
            const patientName = getPatientName(alert);

            return {
                ...alert,
                title: buildAlertTitle(alert.title, patientName),
                rule_name: alert.rule_name || 'DEFAULT',
                patient_name: patientName || 'Unknown',
            };
        });
        const totalRecords = response[0]?.total_records || alerts.length;
        return { alerts, totalRecords };
    } catch (error) {
        console.error('Failed to fetch alerts:', error);
        return { alerts: [], totalRecords: 0 };
    }
};

const fetchAlertActions = async (page: number = 1, limit: number = 50): Promise<{ actions: AlertAction[], totalPages: number }> => {
    try {
        const query: Record<string, string> = {
            page: page.toString(),
            limit: limit.toString(),
        };
        const response = await api.get(API_ROUTES.SYSTEM.ALERT_ACTIONS, query);
        return response || { actions: [], totalPages: 1 };
    } catch (error) {
        console.error('Failed to fetch alert actions:', error);
        return { actions: [], totalPages: 1 };
    }
};

type AlertStatistics = {
    total_alertas_activas: string;
    alertas_criticas: string;
    alertas_alta_prioridad: string;
    alertas_media_prioridad: string;
};

const EMPTY_STATISTICS: AlertStatistics = { total_alertas_activas: '0', alertas_criticas: '0', alertas_alta_prioridad: '0', alertas_media_prioridad: '0' };

const fetchAlertStatistics = async (): Promise<AlertStatistics> => {
    try {
        const response = await api.get(API_ROUTES.SYSTEM.ALERT_STATISTICS);
        const data = Array.isArray(response) ? response[0] : response;
        return data || EMPTY_STATISTICS;
    } catch (error) {
        console.error('Failed to fetch alert statistics:', error);
        return EMPTY_STATISTICS;
    }
};

const fetchAlertCategories = async (): Promise<AlertCategory[]> => {
    try {
        const response = await api.get(API_ROUTES.SYSTEM.ALERT_CATEGORIES);
        // Handle null/empty responses
        return response || [];
    } catch (error) {
        console.error('Failed to fetch alert categories:', error);
        return [];
    }
};

const priorityConfig = {
    CRITICAL: { color: 'bg-red-500', text: 'text-red-500', label: 'Critical' },
    HIGH: { color: 'bg-orange-500', text: 'text-orange-500', label: 'High' },
    MEDIUM: { color: 'bg-yellow-500', text: 'text-yellow-500', label: 'Medium' },
    LOW: { color: 'bg-blue-500', text: 'text-blue-500', label: 'Low' },
};

const categoryIcons = {
    APPOINTMENTS: <Calendar className="h-5 w-5" />,
    BILLING: <DollarSign className="h-5 w-5" />,
    PATIENTS: <User className="h-5 w-5" />,
    FOLLOWUP: <Stethoscope className="h-5 w-5" />,
    LAB_ORDERS: <FlaskConical className="h-5 w-5" />,
    DEFAULT: <AlertTriangle className="h-5 w-5" />
};

const getCategoryFromRule = (ruleName: string) => {
    if (ruleName.startsWith('APPT')) return 'APPOINTMENTS';
    if (ruleName.startsWith('INV')) return 'BILLING';
    if (ruleName.startsWith('PATIENT')) return 'PATIENTS';
    return 'DEFAULT';
};

const SummaryCard = ({ title, count, accentColor }: { title: string, count: number, accentColor: string }) => (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="h-[3px] w-full" style={{ background: accentColor }} />
        <div className="px-3 py-3 flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-wide text-muted-foreground font-medium truncate">{title}</span>
            <span className="text-3xl font-bold tracking-tight text-foreground">{count}</span>
        </div>
    </div>
);

/** Publica el Centro de alertas para la voz, con los permisos de cada acción. */
function AlertsVoice({ value }: { value: AlertsVoiceBridge }) {
    const { hasPermission } = usePermissions();
    useVoiceScreen(['alerts']);
    useVoiceBridge<AlertsVoiceBridge>('alerts', {
        ...value,
        permissions: {
            complete: hasPermission(ALERT_CENTER_PERMISSIONS.COMPLETE),
            ignore: hasPermission(ALERT_CENTER_PERMISSIONS.IGNORE),
            snooze: hasPermission(ALERT_CENTER_PERMISSIONS.SNOOZE),
            call: hasPermission(ALERT_CENTER_PERMISSIONS.REGISTER_CALL),
            note: hasPermission(ALERT_CENTER_PERMISSIONS.ADD_NOTES),
            email: hasPermission(ALERT_CENTER_PERMISSIONS.SEND_EMAIL),
            whatsapp: hasPermission(ALERT_CENTER_PERMISSIONS.SEND_WHATSAPP),
        },
    });
    return null;
}

function AlertsCenterPageContent() {
    const t = useTranslations('AlertsCenterPage');
    // Invoice payment_status values (unpaid/paid/partial/partially_paid) shown in alert display
    // fields are the same enum as the Invoices page, so reuse its translations instead of
    // duplicating them here.
    const tPaymentStatus = useTranslations('InvoicesPage.status');
    const { hasPermission } = usePermissions();
    const { refreshAlerts } = useAlertNotifications();
    const { open: openPatient } = usePatientView();
    const [alerts, setAlerts] = React.useState<AlertInstance[]>([]);
    const [alertActions, setAlertActions] = React.useState<AlertAction[]>([]);
    const [alertCategories, setAlertCategories] = React.useState<AlertCategory[]>([]);
    const [openCategories, setOpenCategories] = React.useState<string[]>([]);
    const [openActionCollapsibles, setOpenActionCollapsibles] = React.useState<string[]>([]);
    const [selectedAlerts, setSelectedAlerts] = React.useState<string[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [statusFilter, setStatusFilter] = React.useState<string>('PENDING');
    const [priorityFilter, setPriorityFilter] = React.useState<string>('');
    const [ignoreDialogOpen, setIgnoreDialogOpen] = React.useState(false);
    const [ignoreReason, setIgnoreReason] = React.useState('');
    const [alertsToIgnore, setAlertsToIgnore] = React.useState<string[]>([]);
    const [snoozeDialogOpen, setSnoozeDialogOpen] = React.useState(false);
    const [snoozeReason, setSnoozeReason] = React.useState('');
    const [alertsToSnooze, setAlertsToSnooze] = React.useState<string[]>([]);
    const [snoozeDate, setSnoozeDate] = React.useState<string>('');
    const [page, setPage] = React.useState<number>(1);
    const [limit, setLimit] = React.useState<number>(50);
    const [bulkActionLoading, setBulkActionLoading] = React.useState<'complete' | 'email' | 'snooze' | 'whatsapp' | null>(null);
    const [totalPages, setTotalPages] = React.useState<number>(1);
    const [alertsPage, setAlertsPage] = React.useState<number>(1);
    const [alertsLimit, setAlertsLimit] = React.useState<number>(50);
    const [alertsTotalRecords, setAlertsTotalRecords] = React.useState<number>(0);
    const [registerCallDialogOpen, setRegisterCallDialogOpen] = React.useState(false);
    const [registerCallDate, setRegisterCallDate] = React.useState<string>('');
    const [registerCallNotes, setRegisterCallNotes] = React.useState<string>('');
    const [alertsToRegisterCall, setAlertsToRegisterCall] = React.useState<string[]>([]);
    const [addNoteDialogOpen, setAddNoteDialogOpen] = React.useState(false);
    const [noteContent, setNoteContent] = React.useState<string>('');
    const [alertsForNote, setAlertsForNote] = React.useState<string[]>([]);
    const [isAlertEmailDialogOpen, setIsAlertEmailDialogOpen] = React.useState(false);
    const [alertForEmailComposer, setAlertForEmailComposer] = React.useState<AlertInstance | null>(null);
    const [sendingWhatsAppAlertIds, setSendingWhatsAppAlertIds] = React.useState<Set<string>>(new Set());
    const [alertStatistics, setAlertStatistics] = React.useState<AlertStatistics>(EMPTY_STATISTICS);
    const { user } = useAuth();
    // rule_id -> { code, name } of the WhatsApp CommunicationTemplate configured on that AlertRule (see AlertRule.whatsapp_template_id)
    const [whatsappTemplateByRuleId, setWhatsappTemplateByRuleId] = React.useState<Record<string, { code: string; name: string }>>({});
    // patient_id -> current email/phone fetched live from the patient record.
    // `alert.details_json.patient` is a snapshot taken when the alert was generated, so it can go
    // stale if the patient's contact info changes afterwards — Email/WhatsApp enablement must reflect
    // the real record, not that snapshot.
    const [patientContactByPatientId, setPatientContactByPatientId] = React.useState<Record<string, { email: string; phone: string }>>({});

    React.useEffect(() => {
        const loadWhatsAppTemplateMap = async () => {
            try {
                const [rulesRes, templatesRes] = await Promise.all([
                    api.get(API_ROUTES.SYSTEM.ALERT_RULES, { search: '', page: '1', limit: '1000', is_active: 'true' }),
                    api.get(API_ROUTES.SYSTEM.COMMUNICATION_TEMPLATES, { search: '', page: '1', limit: '1000', is_active: 'true', type: 'whatsapp' }),
                ]);
                const rules: any[] = Array.isArray(rulesRes) ? rulesRes.filter(r => Object.keys(r).length > 0) : [];
                const templates: any[] = Array.isArray(templatesRes) ? templatesRes.filter(t => Object.keys(t).length > 0) : [];
                const templateById = new Map(templates.map(tpl => [String(tpl.id), tpl]));
                const map: Record<string, { code: string; name: string }> = {};
                rules.forEach(rule => {
                    if (!rule.whatsapp_template_id) return;
                    const tpl = templateById.get(String(rule.whatsapp_template_id));
                    if (tpl) map[String(rule.id)] = { code: tpl.code, name: tpl.name };
                });
                setWhatsappTemplateByRuleId(map);
            } catch (error) {
                console.error('Failed to load WhatsApp template map:', error);
            }
        };
        loadWhatsAppTemplateMap();
    }, []);

    const getAlertWhatsAppTemplate = React.useCallback((alert: AlertInstance): { code: string; name: string } | null => {
        if (alert.rule_id === undefined || alert.rule_id === null) return null;
        return whatsappTemplateByRuleId[String(alert.rule_id)] || null;
    }, [whatsappTemplateByRuleId]);


    const loadAlerts = React.useCallback(async () => {
        setLoading(true);
        try {
            const [alertsData, { actions: actionsData, totalPages: actionsTotalPages }, categoriesData, statisticsData] = await Promise.all([
                fetchAlerts(statusFilter || undefined, priorityFilter || undefined, alertsPage, alertsLimit),
                fetchAlertActions(page, limit),
                fetchAlertCategories(),
                fetchAlertStatistics(),
            ]);
            setAlerts(alertsData.alerts);
            setAlertsTotalRecords(alertsData.totalRecords);
            setAlertActions(actionsData);
            setTotalPages(actionsTotalPages);
            setAlertCategories(categoriesData);
            setAlertStatistics(statisticsData);

            const patientIds = Array.from(new Set(alertsData.alerts.map(getAlertPatientIdValue).filter(Boolean)));
            const contactMap = await fetchPatientContacts(patientIds);
            setPatientContactByPatientId(contactMap);
        } catch (error) {
            console.error('Failed to load alerts:', error);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, priorityFilter, alertsPage, alertsLimit, page, limit]);

    React.useEffect(() => {
        setAlertsPage(1);
    }, [statusFilter, priorityFilter]);

    React.useEffect(() => {
        loadAlerts();
    }, [alertsPage, alertsLimit]);

    React.useEffect(() => {
        loadAlerts();
    }, [statusFilter, priorityFilter]);

    React.useEffect(() => {
        const loadActions = async () => {
            const { actions, totalPages: actionsTotalPages } = await fetchAlertActions(page, limit);
            setAlertActions(actions);
            setTotalPages(actionsTotalPages);
        };
        loadActions();
    }, [page, limit]);

    // Auto-completes a single alert after a successful Email/WhatsApp send. Kept separate from
    // markAsCompleted (no bulk-loading state, no toast) so a completion failure never masks the
    // send success toast the user already saw.
    const completeAlertSilently = React.useCallback(async (alertId: string) => {
        try {
            await api.post(API_ROUTES.SYSTEM.ALERT_INSTANCES_COMPLETE, { ids: [alertId] });
            refreshAlerts();
            await loadAlerts();
        } catch (error) {
            console.error('Failed to auto-complete alert after communication was sent:', error);
        }
    }, [refreshAlerts, loadAlerts]);

    const markAsCompleted = React.useCallback(async (alertIds: string[]) => {
        setBulkActionLoading('complete');
        try {
            await api.post(API_ROUTES.SYSTEM.ALERT_INSTANCES_COMPLETE, { ids: alertIds });
            setSelectedAlerts([]);
            refreshAlerts();
            await loadAlerts();
            toast({ title: t('toast.alertsUpdated'), description: t('toast.alertsMarkedCompleted', { count: alertIds.length }) });
        } catch (error) {
            console.error('Failed to mark alerts as completed:', error);
            toast({ title: t('toast.markCompletedFailed'), description: t('toast.markCompletedFailedDescription'), variant: 'destructive' });
        } finally {
            setBulkActionLoading(null);
        }
    }, [loadAlerts]);

    const markAsIgnored = async (alertIds: string[], reason: string) => {
        try {
            await api.post(API_ROUTES.SYSTEM.ALERT_INSTANCES_IGNORE, { ids: alertIds, reason });
            setSelectedAlerts([]);
            refreshAlerts();
            await loadAlerts();
            toast({ title: t('toast.alertsUpdated'), description: t('toast.alertsMarkedIgnored', { count: alertIds.length }) });
        } catch (error) {
            console.error('Failed to mark alerts as ignored:', error);
            toast({ title: t('toast.markIgnoredFailed'), description: t('toast.markIgnoredFailedDescription'), variant: 'destructive' });
        }
    };

    const snoozeAlerts = async (alertIds: string[], snoozeUntil: string, reason: string) => {
        setBulkActionLoading('snooze');
        try {
            await api.post(API_ROUTES.SYSTEM.ALERT_INSTANCES_SNOOZE, { ids: alertIds, snooze_until: snoozeUntil, reason });
            setSelectedAlerts([]);
            refreshAlerts();
            await loadAlerts();
            toast({ title: t('toast.alertsUpdated'), description: t('toast.alertsSnoozed', { count: alertIds.length }) });
        } catch (error) {
            console.error('Failed to snooze alerts:', error);
            toast({ title: t('toast.snoozeFailed'), description: t('toast.snoozeFailedDescription'), variant: 'destructive' });
        } finally {
            setBulkActionLoading(null);
        }
    };

    const registerCall = async (alertIds: string[], scheduledAt: string, reason: string) => {
        try {
            await api.post(API_ROUTES.SYSTEM.ALERT_INSTANCES_CALL_REGISTER, {
                ids: alertIds,
                details_json: { scheduled_at: scheduledAt },
                reason
            });
            refreshAlerts();
            await loadAlerts();
            toast({ title: t('toast.callRegistered'), description: t('toast.callRegisteredDescription', { count: alertIds.length }) });
        } catch (error) {
            console.error('Failed to register call:', error);
            toast({ title: t('toast.callRegisterFailed'), description: t('toast.callRegisterFailedDescription'), variant: 'destructive' });
        }
    };

    const addNote = async (alertIds: string[], reason: string) => {
        try {
            await api.post(API_ROUTES.SYSTEM.ALERT_INSTANCES_NOTES, { ids: alertIds, reason });
            refreshAlerts();
            await loadAlerts();
            toast({ title: t('toast.noteAdded'), description: t('toast.noteAddedDescription', { count: alertIds.length }) });
        } catch (error) {
            console.error('Failed to add note:', error);
            toast({ title: t('toast.addNoteFailed'), description: t('toast.addNoteFailedDescription'), variant: 'destructive' });
        }
    };

    const getAlertPatientId = React.useCallback((alert: AlertInstance): string => getAlertPatientIdValue(alert), []);

    const getAlertEmail = React.useCallback((alert: AlertInstance): string => {
        const patientId = getAlertPatientId(alert);
        return patientContactByPatientId[patientId]?.email || '';
    }, [getAlertPatientId, patientContactByPatientId]);

    const getAlertPhone = React.useCallback((alert: AlertInstance): string => {
        const patientId = getAlertPatientId(alert);
        return patientContactByPatientId[patientId]?.phone || '';
    }, [getAlertPatientId, patientContactByPatientId]);

    const openPatientFromAlert = React.useCallback((alert: AlertInstance) => {
        if (!alert.patient_id) return;
        const patient = alert.details_json?.patient;
        const contact = patientContactByPatientId[getAlertPatientId(alert)];
        openPatient({
            userId: alert.patient_id,
            userName: patient?.full_name || alert.patient_name || '',
            userEmail: contact?.email || undefined,
            userPhone: contact?.phone || undefined,
        });
    }, [openPatient, patientContactByPatientId, getAlertPatientId]);

    // Alertas de órdenes de laboratorio: el título abre la orden (el mismo panel que la ficha del
    // paciente → Laboratorio); desde ahí sigue estando "Abrir ficha del paciente".
    const canViewLabOrders = hasPermission(LAB_ORDERS_PERMISSIONS.VIEW);
    const [labOrderId, setLabOrderId] = React.useState<number | null>(null);
    const [labStages, setLabStages] = React.useState<LabStage[] | null>(null);

    const getAlertLabOrderId = React.useCallback((alert: AlertInstance): number | null => {
        if (alert.reference_table !== 'lab_orders') return null;
        const id = Number(alert.reference_id);
        return Number.isInteger(id) && id > 0 ? id : null;
    }, []);

    const openLabOrderFromAlert = React.useCallback((orderId: number) => {
        setLabOrderId(orderId);
        if (labStages) return;
        fetchLabStages()
            .then((data) => setLabStages(data.filter((s) => s.is_active)))
            .catch(() => { /* sin etapas solo falta "Mover a…"; el detalle igual se muestra */ });
    }, [labStages]);

    const openAlertEmailComposer = React.useCallback((alert: AlertInstance) => {
        setAlertForEmailComposer(alert);
        setIsAlertEmailDialogOpen(true);
    }, []);

    const sendAlertWhatsApp = React.useCallback(async (alert: AlertInstance) => {
        const template = getAlertWhatsAppTemplate(alert);
        const phone = getAlertPhone(alert);
        const patientId = getAlertPatientId(alert);
        if (!template || !phone || !patientId || !user?.id) return;

        setSendingWhatsAppAlertIds(prev => new Set(prev).add(alert.id));
        try {
            await api.post(API_ROUTES.PATIENTS_SEND_WHATSAPP_TEMPLATE, {
                id: patientId,
                template_code: template.code,
                reference_table: alert.reference_table || undefined,
                reference_id: alert.reference_id || undefined,
                alert_instance_id: alert.id,
                performed_by: user.id,
            });
            toast({ title: t('toast.whatsappSent'), description: t('toast.whatsappSentDescription', { count: 1 }) });
            await completeAlertSilently(alert.id);
        } catch (error) {
            console.error('Failed to send WhatsApp message:', error);
            toast({
                title: t('toast.whatsappSendFailed'),
                description: error instanceof Error ? error.message : t('toast.whatsappSendFailedDescription'),
                variant: 'destructive',
            });
        } finally {
            setSendingWhatsAppAlertIds(prev => {
                const next = new Set(prev);
                next.delete(alert.id);
                return next;
            });
        }
    }, [getAlertWhatsAppTemplate, getAlertPhone, getAlertPatientId, user, completeAlertSilently, t]);

    // Bulk WhatsApp send, done entirely client-side: there is no bulk backend endpoint for
    // this (only Complete/Ignore/Snooze have one), so this loops the same per-patient
    // send endpoint the single-alert button already uses — sequentially, not in parallel,
    // since firing many WhatsApp template sends at once risks tripping YCloud/Meta rate
    // limits. One bad phone/template only skips that alert, it never aborts the rest.
    const sendBulkWhatsApp = React.useCallback(async (alertIds: string[]) => {
        if (!user?.id || alertIds.length === 0) return;
        setBulkActionLoading('whatsapp');
        try {
            const targets = alertIds
                .map(id => alerts.find(a => a.id === id))
                .filter((a): a is AlertInstance => !!a);

            let sent = 0;
            let skipped = 0;
            let failed = 0;
            const sentIds: string[] = [];

            for (const alert of targets) {
                const template = getAlertWhatsAppTemplate(alert);
                const phone = getAlertPhone(alert);
                const patientId = getAlertPatientId(alert);
                if (!template || !phone || !patientId) {
                    skipped += 1;
                    continue;
                }
                try {
                    await api.post(API_ROUTES.PATIENTS_SEND_WHATSAPP_TEMPLATE, {
                        id: patientId,
                        template_code: template.code,
                        reference_table: alert.reference_table || undefined,
                        reference_id: alert.reference_id || undefined,
                        alert_instance_id: alert.id,
                        performed_by: user.id,
                    });
                    sent += 1;
                    sentIds.push(alert.id);
                } catch (error) {
                    console.error(`Failed to send WhatsApp for alert ${alert.id}:`, error);
                    failed += 1;
                }
            }

            if (sentIds.length > 0) {
                await api.post(API_ROUTES.SYSTEM.ALERT_INSTANCES_COMPLETE, { ids: sentIds });
            }
            setSelectedAlerts(prev => prev.filter(id => !sentIds.includes(id)));
            refreshAlerts();
            await loadAlerts();

            toast({
                title: t('toast.whatsappSent'),
                description: t('toast.whatsappBulkResultDescription', { sent, skipped, failed }),
            });
        } catch (error) {
            console.error('Failed to send bulk WhatsApp messages:', error);
            toast({
                title: t('toast.whatsappSendFailed'),
                description: error instanceof Error ? error.message : t('toast.whatsappSendFailedDescription'),
                variant: 'destructive',
            });
        } finally {
            setBulkActionLoading(null);
        }
    }, [user, alerts, getAlertWhatsAppTemplate, getAlertPhone, getAlertPatientId, refreshAlerts, loadAlerts, t]);

    const selectedWhatsAppEligibleCount = React.useMemo(() => {
        return alerts.filter(a =>
            selectedAlerts.includes(a.id) && Boolean(getAlertPhone(a)) && Boolean(getAlertWhatsAppTemplate(a))
        ).length;
    }, [alerts, selectedAlerts, getAlertPhone, getAlertWhatsAppTemplate]);

    const handleSelectAlert = (alertId: string, checked: boolean) => {
        setSelectedAlerts(prev =>
            checked ? [...prev, alertId] : prev.filter(id => id !== alertId)
        );
    };

    const handleSelectCategory = (categoryAlerts: AlertInstance[], checked: boolean) => {
        const alertIds = categoryAlerts.map(a => a.id);
        if (checked) {
            setSelectedAlerts(prev => [...new Set([...prev, ...alertIds])]);
        } else {
            setSelectedAlerts(prev => prev.filter(id => !alertIds.includes(id)));
        };
    }

    const getCategoryName = (categoryId: string | undefined): string => {
        if (!categoryId) return 'DEFAULT';
        const category = alertCategories.find(cat => cat.id === categoryId);
        return category ? category.code : 'DEFAULT';
    };

    // Categorías del sistema: traducidas por su código. Las que crea la clínica (o una
    // nueva sin traducción) muestran su nombre en vez de romper la pantalla.
    const categoryLabel = (code: string): string => {
        const key = `categories.${code.toLowerCase()}`;
        if (t.has(key as any)) return t(key as any);
        return alertCategories.find((cat) => cat.code === code)?.name || t('categories.default');
    };

    const groupedAlerts = React.useMemo(() => {
        return alerts.reduce((acc, alert) => {
            const category = getCategoryName(alert.category_id);
            if (!acc[category]) {
                acc[category] = [];
            }
            acc[category].push(alert);
            return acc;
        }, {} as Record<string, AlertInstance[]>);
    }, [alerts, alertCategories]);

    React.useEffect(() => {
        setOpenCategories(Object.keys(groupedAlerts));
    }, [alerts]);

    const toggleCategory = (category: string) => {
        setOpenCategories(prev =>
            prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]
        );
    };

    const translateFieldStatus = React.useCallback((sourceColumn: string, raw: string): string | undefined => {
        const column = sourceColumn.split('.').pop() || sourceColumn;
        // `payment_status` is the frontend's field name for this enum; some alert rules are
        // configured against the DB's `payment_state` column (e.g. invoices.payment_state) instead.
        if (column !== 'payment_status' && column !== 'payment_state') return undefined;
        try {
            return tPaymentStatus(raw.toLowerCase() as any);
        } catch {
            return undefined;
        }
    }, [tPaymentStatus]);

    const displayFieldHelpers = React.useMemo(() => ({
        yesLabel: t('fieldValues.yes'),
        noLabel: t('fieldValues.no'),
        translateStatus: translateFieldStatus,
    }), [t, translateFieldStatus]);

    const summaryCounts = {
        total: Number(alertStatistics.total_alertas_activas),
        critical: Number(alertStatistics.alertas_criticas),
        high: Number(alertStatistics.alertas_alta_prioridad),
        medium: Number(alertStatistics.alertas_media_prioridad),
    };

    // Voz: «¿qué alertas críticas hay?», «completá la de Juan», «posponé las de cumpleaños hasta
    // mañana», «mandale un WhatsApp a la primera». Ver src/lib/voice/commands/alerts.ts.
    const voiceBridge: AlertsVoiceBridge = {
        loading,
        alerts: alerts.map((a) => ({
            id: a.id, title: a.title, summary: a.summary ?? '', patient: a.patient_name ?? '', category: categoryLabel(getCategoryName(a.category_id)),
            priority: a.priority, status: a.status, date: a.alert_date,
            canEmail: !!getAlertEmail(a), canWhatsApp: !!getAlertWhatsAppTemplate(a) && !!getAlertPhone(a), hasPatient: !!getAlertPatientId(a),
        })),
        counts: summaryCounts,
        statusFilter,
        priorityFilter,
        setStatusFilter: (v) => setStatusFilter(v),
        setPriorityFilter: (v) => setPriorityFilter(v),
        refresh: () => { void loadAlerts(); },
        selected: selectedAlerts,
        setSelected: (ids) => setSelectedAlerts(ids),
        permissions: { complete: true, ignore: true, snooze: true, call: true, note: true, email: true, whatsapp: true },
        complete: (ids) => markAsCompleted(ids),
        ignore: (ids, reason) => markAsIgnored(ids, reason),
        snooze: (ids, until, reason) => snoozeAlerts(ids, until, reason),
        registerCall: (ids, at, notes) => registerCall(ids, at, notes),
        addNote: (ids, text) => addNote(ids, text),
        email: (id) => { const a = alerts.find((x) => x.id === id); if (a) openAlertEmailComposer(a); },
        whatsapp: async (ids) => {
            if (ids.length === 1) { const a = alerts.find((x) => x.id === ids[0]); if (a) await sendAlertWhatsApp(a); return; }
            await sendBulkWhatsApp(ids);
        },
        openPatient: (id) => { const a = alerts.find((x) => x.id === id); if (a) openPatientFromAlert(a); },
    };

    return (
        <div className="flex-1 overflow-y-auto pr-2 space-y-4 pb-24 min-h-0">
            <AlertsVoice value={voiceBridge} />
            <Card className="shadow-sm border-0">
                <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                        <div className="header-icon-circle mt-0.5">
                            <BellRing className="h-5 w-5" />
                        </div>
                        <div className="flex flex-col">
                            <CardTitle className="text-lg">{t('title')}</CardTitle>
                            <CardDescription className="text-xs">{t('description')}</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent data-help-id="alerts.section.summary" className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-card">
                    <Can permission={ALERT_CENTER_PERMISSIONS.VIEW_KPIS}>
                        <SummaryCard title={t('summary.total')} count={summaryCounts.total} accentColor="#6366f1" />
                        <SummaryCard title={t('summary.critical')} count={summaryCounts.critical} accentColor="#EF4444" />
                        <SummaryCard title={t('summary.high')} count={summaryCounts.high} accentColor="#F97316" />
                        <SummaryCard title={t('summary.medium')} count={summaryCounts.medium} accentColor="#EAB308" />
                    </Can>
                </CardContent>
            </Card>

            <Card className="shadow-sm border-0">
                <CardHeader className="p-4">
                    <div className="flex items-center justify-between w-full">
                        <div className="flex items-start gap-3">
                            <div className="header-icon-circle mt-0.5">
                                <FileText className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col">
                                <CardTitle className="text-lg">{t('dailyAlerts')}</CardTitle>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button data-help-id="alerts.btn.refresh" variant="outline" size="icon" className="h-9 w-9" onClick={() => loadAlerts()} disabled={loading} title={t('reload')}>
                                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                            </Button>
                            <Can permission={ALERT_CENTER_PERMISSIONS.FILTER}>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button data-help-id="alerts.btn.filters" variant="outline" size="icon" className="h-9 w-9" title={t('filters.title')}><Filter className="h-4 w-4" /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent data-help-id="alerts.section.filters" className="w-80">
                                        <div className="space-y-4 p-4">
                                            <div>
                                                <Label htmlFor="status">{t('filters.status')}</Label>
                                                <Select value={statusFilter || 'all'} onValueChange={(value) => setStatusFilter(value === 'all' ? '' : value)}>
                                                    <SelectTrigger data-help-id="alerts.filter.status">
                                                        <SelectValue placeholder={t('filters.all')} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="all">{t('filters.all')}</SelectItem>
                                                        <SelectItem value="PENDING">{t('filters.statusOptions.pending')}</SelectItem>
                                                        <SelectItem value="COMPLETED">{t('filters.statusOptions.completed')}</SelectItem>
                                                        <SelectItem value="ACTION_TAKEN">{t('filters.statusOptions.actionTaken')}</SelectItem>
                                                        <SelectItem value="IGNORED">{t('filters.statusOptions.ignored')}</SelectItem>
                                                        <SelectItem value="SUPPRESSED">{t('filters.statusOptions.suppressed')}</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label htmlFor="priority">{t('filters.priority')}</Label>
                                                <Select value={priorityFilter || 'all'} onValueChange={(value) => setPriorityFilter(value === 'all' ? '' : value)}>
                                                    <SelectTrigger data-help-id="alerts.filter.priority">
                                                        <SelectValue placeholder={t('filters.all')} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="all">{t('filters.all')}</SelectItem>
                                                        <SelectItem value="LOW">{t('filters.priorityOptions.low')}</SelectItem>
                                                        <SelectItem value="MEDIUM">{t('filters.priorityOptions.medium')}</SelectItem>
                                                        <SelectItem value="HIGH">{t('filters.priorityOptions.high')}</SelectItem>
                                                        <SelectItem value="CRITICAL">{t('filters.priorityOptions.critical')}</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </Can>
                        </div>
                    </div>
                </CardHeader>
                <CardContent data-help-id="alerts.section.list" className="space-y-4 p-6 bg-card pb-24">
                    {Object.entries(groupedAlerts).map(([category, categoryAlerts]) => {
                        const allInCategorySelected = categoryAlerts.every(a => selectedAlerts.includes(a.id));
                        const someInCategorySelected = categoryAlerts.some(a => selectedAlerts.includes(a.id));

                        return (
                            <Collapsible
                                key={category}
                                open={openCategories.includes(category)}
                                onOpenChange={() => toggleCategory(category)}
                            >
                                <div data-help-id="alerts.section.category" className="flex items-center gap-3 rounded-lg bg-muted px-4 py-3 text-left font-semibold">
                                    <Checkbox
                                        data-help-id="alerts.field.select-category"
                                        checked={allInCategorySelected ? true : (someInCategorySelected ? "indeterminate" : false)}
                                        onCheckedChange={(checked) => handleSelectCategory(categoryAlerts, !!checked)}
                                    />
                                    <CollapsibleTrigger className="flex items-center gap-3 flex-1">
                                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary">
                                            {categoryIcons[category as keyof typeof categoryIcons] || categoryIcons.DEFAULT}
                                        </div>
                                        <span>{categoryLabel(category)}</span>
                                        <Badge className="ml-auto">{categoryAlerts.length}</Badge>
                                        <ChevronDown className={`h-5 w-5 transition-transform ${openCategories.includes(category) ? 'rotate-180' : ''}`} />
                                    </CollapsibleTrigger>
                                </div>
                                <CollapsibleContent>
                                    <div className="divide-y divide-border">
                                        {categoryAlerts.map(alert => (
                                            <div key={alert.id} data-help-id="alerts.section.alert" className="flex items-start gap-3 p-4 hover:bg-muted/50">
                                                <Checkbox
                                                    data-help-id="alerts.field.select-alert"
                                                    className="mt-1 shrink-0"
                                                    checked={selectedAlerts.includes(alert.id)}
                                                    onCheckedChange={(checked) => handleSelectAlert(alert.id, !!checked)}
                                                />
                                                <div className={`w-1.5 self-stretch rounded-full shrink-0 ${priorityConfig[alert.priority as keyof typeof priorityConfig].color}`} />
                                                <div className="flex-1 min-w-0 flex flex-col gap-2">
                                                    {/* Row 1: title + details */}
                                                    <div>
                                                        {canViewLabOrders && getAlertLabOrderId(alert) ? (
                                                            <button
                                                                type="button"
                                                                data-help-id="alerts.btn.view-lab-order"
                                                                onClick={() => openLabOrderFromAlert(getAlertLabOrderId(alert)!)}
                                                                title={t('actions.viewLabOrder')}
                                                                className="group flex items-start gap-1.5 text-left font-semibold leading-snug text-primary hover:underline focus-visible:underline focus-visible:outline-none"
                                                            >
                                                                <span>{alert.title}</span>
                                                                <FlaskConical className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                                                            </button>
                                                        ) : alert.patient_id ? (
                                                            <button
                                                                type="button"
                                                                data-help-id="alerts.btn.view-patient"
                                                                onClick={() => openPatientFromAlert(alert)}
                                                                title={t('actions.viewPatient')}
                                                                className="group flex items-start gap-1.5 text-left font-semibold leading-snug text-primary hover:underline focus-visible:underline focus-visible:outline-none"
                                                            >
                                                                <span>{alert.title}</span>
                                                                <User className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                                                            </button>
                                                        ) : (
                                                            <p className="font-semibold leading-snug">{alert.title}</p>
                                                        )}
                                                        {renderDisplayFields(alert, (alert as any).ui_display_config?.fields || [], displayFieldHelpers)}
                                                        {(() => {
                                                            const actions = alert.actions || [];
                                                            return actions.length > 0 ? (
                                                                <div className="mt-1 flex items-center gap-1 flex-wrap">
                                                                    <span className="text-xs text-muted-foreground">{t('actionHistory.title')}:</span>
                                                                    {actions.map(action => {
                                                                        const knownActionLabels: Record<string, string> = {
                                                                            SEND_EMAIL: t('actionHistory.sendEmail'),
                                                                            SEND_SMS: t('actionHistory.sendSms'),
                                                                            SEND_WHATSAPP: t('actionHistory.sendWhatsApp'),
                                                                            COMPLETE: t('actionHistory.complete'),
                                                                            IGNORE: t('actionHistory.ignore'),
                                                                            NOTE: t('actionHistory.note'),
                                                                            CALL: t('actionHistory.call'),
                                                                            SNOOZE: t('actionHistory.snooze'),
                                                                        };
                                                                        return (
                                                                            <span key={action.id} className="text-xs px-2 py-0.5 bg-muted rounded-full">
                                                                                {knownActionLabels[action.action_type] ?? action.action_type}
                                                                            </span>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : null;
                                                        })()}
                                                    </div>
                                                    {/* Row 2: status badge */}
                                                    <div>
                                                        <div className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${alert.status === 'COMPLETED'
                                                            ? 'bg-primary text-primary-foreground'
                                                            : 'border border-input bg-background text-foreground'
                                                            }`}>
                                                            {t(`status.${alert.status.toLowerCase()}` as any)}
                                                        </div>
                                                    </div>
                                                    {/* Row 3: action buttons — icon-only, all actions inline, same row */}
                                                    <div className="flex items-center gap-1 border-t border-border/50 pt-2 flex-wrap">
                                                        {(() => {
                                                            const email = getAlertEmail(alert);
                                                            const phone = getAlertPhone(alert);
                                                            const emailEnabled = Boolean(email);
                                                            const whatsappEnabled = Boolean(phone) && Boolean(getAlertWhatsAppTemplate(alert));
                                                            const whatsappSending = sendingWhatsAppAlertIds.has(alert.id);

                                                            return (
                                                                <>
                                                        <Can permission={ALERT_CENTER_PERMISSIONS.SEND_EMAIL}>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8"
                                                                data-help-id="alerts.btn.send-email"
                                                                title={emailEnabled ? t('actions.sendEmail') : t('actions.sendEmailUnavailable')}
                                                                onClick={() => openAlertEmailComposer(alert)}
                                                                disabled={!emailEnabled}
                                                            >
                                                                <Mail className="h-4 w-4" />
                                                            </Button>
                                                        </Can>
                                                        {statusFilter !== '' && (
                                                            <Can permission={ALERT_CENTER_PERMISSIONS.COMPLETE}>
                                                                <Button data-help-id="alerts.btn.complete" variant="ghost" size="icon" className="h-8 w-8" title={t('actions.markCompleted')} onClick={() => markAsCompleted([alert.id])}><CheckCircle className="h-4 w-4" /></Button>
                                                            </Can>
                                                        )}
                                                        <Can permission={ALERT_CENTER_PERMISSIONS.SEND_WHATSAPP}>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8"
                                                                data-help-id="alerts.btn.send-whatsapp"
                                                                title={whatsappEnabled ? t('actions.sendWhatsApp') : t('actions.sendWhatsAppUnavailable')}
                                                                onClick={() => sendAlertWhatsApp(alert)}
                                                                disabled={!whatsappEnabled || whatsappSending}
                                                            >
                                                                {whatsappSending ? (
                                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                                ) : (
                                                                    <MessageCircle className="h-4 w-4" />
                                                                )}
                                                            </Button>
                                                        </Can>
                                                        <Can permission={ALERT_CENTER_PERMISSIONS.REGISTER_CALL}>
                                                            <Button data-help-id="alerts.btn.register-call" variant="ghost" size="icon" className="h-8 w-8" title={t('actions.registerCall')} onClick={() => { setAlertsToRegisterCall([alert.id]); setRegisterCallDialogOpen(true); }}><Phone className="h-4 w-4" /></Button>
                                                        </Can>
                                                        <Can permission={ALERT_CENTER_PERMISSIONS.SNOOZE}>
                                                            <Button data-help-id="alerts.btn.snooze" variant="ghost" size="icon" className="h-8 w-8" title={t('actions.snooze')} onClick={() => { setAlertsToSnooze([alert.id]); setSnoozeDialogOpen(true); }}><Clock className="h-4 w-4" /></Button>
                                                        </Can>
                                                        <Can permission={ALERT_CENTER_PERMISSIONS.IGNORE}>
                                                            <Button data-help-id="alerts.btn.ignore" variant="ghost" size="icon" className="h-8 w-8" title={t('actions.ignore')} onClick={() => { setAlertsToIgnore([alert.id]); setIgnoreDialogOpen(true); }}><XCircle className="h-4 w-4" /></Button>
                                                        </Can>
                                                        <Can permission={ALERT_CENTER_PERMISSIONS.ADD_NOTES}>
                                                            <Button data-help-id="alerts.btn.add-note" variant="ghost" size="icon" className="h-8 w-8" title={t('actions.addNote')} onClick={() => { setAlertsForNote([alert.id]); setAddNoteDialogOpen(true); }}><FileText className="h-4 w-4" /></Button>
                                                        </Can>
                                                                </>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CollapsibleContent>
                            </Collapsible>
                        )
                    })}
                    {Object.keys(groupedAlerts).length === 0 && <p className="text-center text-muted-foreground py-8">{t('noAlerts')}</p>}
                </CardContent>
            </Card>

            {Object.keys(groupedAlerts).length > 0 && alertsTotalRecords > 0 && (
                <div className={cn(
                    "fixed bottom-6 left-1/2 -translate-x-1/2 z-40",
                    "bg-background/95 backdrop-blur-sm border border-border rounded-xl shadow-lg",
                    "p-2 flex flex-wrap items-center justify-center gap-2",
                    "w-[calc(100vw-2rem)] sm:w-auto",
                    selectedAlerts.length > 0 ? "mb-20" : "",
                    "animate-in slide-in-from-bottom-4 fade-in-0 duration-300 ease-out"
                )}>
                    <div className="flex items-center gap-2">
                        <Select value={alertsLimit.toString()} onValueChange={(val) => { setAlertsLimit(Number(val)); setAlertsPage(1); }}>
                            <SelectTrigger className="h-8 w-[90px]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent side="top">
                                <SelectItem value="10">10</SelectItem>
                                <SelectItem value="25">25</SelectItem>
                                <SelectItem value="50">50</SelectItem>
                                <SelectItem value="100">100</SelectItem>
                                <SelectItem value="1000">{t('pagination.all')}</SelectItem>
                            </SelectContent>
                        </Select>
                        <span className="text-sm text-muted-foreground whitespace-nowrap">
                            {t('pagination.showing')} {alerts.length} {t('pagination.of')} {alertsTotalRecords}
                        </span>
                    </div>
                    <div className="hidden sm:block h-6 w-px bg-border" />
                    <div className="flex items-center gap-1">
                        <Button
                            variant="outline"
                            className="h-8 w-8 p-0"
                            onClick={() => setAlertsPage(1)}
                            disabled={alertsPage === 1}
                        >
                            <DoubleArrowLeftIcon className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            className="h-8 w-8 p-0"
                            onClick={() => setAlertsPage(p => Math.max(1, p - 1))}
                            disabled={alertsPage === 1}
                        >
                            <ChevronLeftIcon className="h-4 w-4" />
                        </Button>
                        <span className="text-sm font-medium min-w-[80px] text-center">
                            {t('pagination.page', { current: alertsPage, total: Math.ceil(alertsTotalRecords / alertsLimit) || 1 })}
                        </span>
                        <Button
                            variant="outline"
                            className="h-8 w-8 p-0"
                            onClick={() => setAlertsPage(p => Math.min(Math.ceil(alertsTotalRecords / alertsLimit), p + 1))}
                            disabled={alertsPage >= Math.ceil(alertsTotalRecords / alertsLimit)}
                        >
                            <ChevronRightIcon className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            className="h-8 w-8 p-0"
                            onClick={() => setAlertsPage(Math.ceil(alertsTotalRecords / alertsLimit))}
                            disabled={alertsPage >= Math.ceil(alertsTotalRecords / alertsLimit)}
                        >
                            <DoubleArrowRightIcon className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}

            <Dialog open={ignoreDialogOpen} onOpenChange={setIgnoreDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('ignoreAlert.title')}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 px-6 py-4">
                        <Label htmlFor="reason">{t('ignoreAlert.reason')}</Label>
                        <Textarea data-help-id="alerts.field.ignore-reason"
                            id="reason"
                            value={ignoreReason}
                            onChange={(e) => setIgnoreReason(e.target.value)}
                            placeholder={t('ignoreAlert.placeholder')}
                        />
                    </div>
                    <DialogFooter>
                        <Button data-help-id="alerts.btn.ignore-confirm"
                            onClick={() => {
                                markAsIgnored(alertsToIgnore, ignoreReason);
                                setIgnoreDialogOpen(false);
                                setIgnoreReason('');
                                setAlertsToIgnore([]);
                            }}
                        >
                            {t('ignoreAlert.submit')}
                        </Button>
                        <Button variant="outline" type="button" onClick={() => setIgnoreDialogOpen(false)}>{t('cancel')}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={snoozeDialogOpen} onOpenChange={setSnoozeDialogOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>{t('snoozeAlert.title')}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 px-6 py-4">
                        <div>
                            <Label htmlFor="snoozeDate">{t('snoozeAlert.date')}</Label>
                            <Input data-help-id="alerts.field.snooze-date"
                                type="datetime-local"
                                id="snoozeDate"
                                value={snoozeDate}
                                onChange={(e) => setSnoozeDate(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label>{t('snoozeAlert.quickOptions')}</Label>
                            <div className="flex gap-2">
                                <Button data-help-id="alerts.btn.snooze-1d" variant="outline" size="sm" onClick={() => setSnoozeDate(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16))}>1 {t('snoozeAlert.day')}</Button>
                                <Button data-help-id="alerts.btn.snooze-3d" variant="outline" size="sm" onClick={() => setSnoozeDate(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16))}>3 {t('snoozeAlert.days')}</Button>
                                <Button data-help-id="alerts.btn.snooze-1w" variant="outline" size="sm" onClick={() => setSnoozeDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16))}>1 {t('snoozeAlert.week')}</Button>
                            </div>
                        </div>
                        <div>
                            <Label htmlFor="reason">{t('snoozeAlert.reason')}</Label>
                            <Textarea data-help-id="alerts.field.snooze-reason"
                                id="reason"
                                value={snoozeReason}
                                onChange={(e) => setSnoozeReason(e.target.value)}
                                placeholder={t('snoozeAlert.placeholder')}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button data-help-id="alerts.btn.snooze-confirm"
                            onClick={() => {
                                snoozeAlerts(alertsToSnooze, snoozeDate, snoozeReason);
                                setSnoozeDialogOpen(false);
                                setSnoozeReason('');
                                setSnoozeDate('');
                                setAlertsToSnooze([]);
                            }}
                            disabled={!snoozeDate}
                        >
                            {t('snoozeAlert.submit')}
                        </Button>
                        <Button variant="outline" type="button" onClick={() => setSnoozeDialogOpen(false)}>{t('cancel')}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={registerCallDialogOpen} onOpenChange={setRegisterCallDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('registerCall.title')}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 px-6 py-4">
                        <div>
                            <Label htmlFor="registerCallDate">{t('registerCall.date')}</Label>
                            <Input data-help-id="alerts.field.call-date"
                                type="datetime-local"
                                id="registerCallDate"
                                value={registerCallDate}
                                onChange={(e) => setRegisterCallDate(e.target.value)}
                            />
                        </div>
                        <div>
                            <Label htmlFor="registerCallNotes">{t('registerCall.notes')}</Label>
                            <Textarea data-help-id="alerts.field.call-notes"
                                id="registerCallNotes"
                                value={registerCallNotes}
                                onChange={(e) => setRegisterCallNotes(e.target.value)}
                                placeholder={t('registerCall.notesPlaceholder')}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button data-help-id="alerts.btn.call-confirm"
                            onClick={() => {
                                registerCall(alertsToRegisterCall, registerCallDate, registerCallNotes);
                                setRegisterCallDialogOpen(false);
                                setRegisterCallDate('');
                                setRegisterCallNotes('');
                                setAlertsToRegisterCall([]);
                            }}
                            disabled={!registerCallDate}
                        >
                            {t('registerCall.submit')}
                        </Button>
                        <Button variant="outline" type="button" onClick={() => setRegisterCallDialogOpen(false)}>{t('cancel')}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={addNoteDialogOpen} onOpenChange={setAddNoteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('addNote.title')}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 px-6 py-4">
                        <div>
                            <Label htmlFor="noteContent">{t('addNote.note')}</Label>
                            <Textarea data-help-id="alerts.field.note"
                                id="noteContent"
                                value={noteContent}
                                onChange={(e) => setNoteContent(e.target.value)}
                                placeholder={t('addNote.notePlaceholder')}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button data-help-id="alerts.btn.note-confirm"
                            onClick={() => {
                                addNote(alertsForNote, noteContent);
                                setAddNoteDialogOpen(false);
                                setNoteContent('');
                                setAlertsForNote([]);
                            }}
                            disabled={!noteContent}
                        >
                            {t('addNote.submit')}
                        </Button>
                        <Button variant="outline" type="button" onClick={() => setAddNoteDialogOpen(false)}>{t('cancel')}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Communication Warning Dialog */}
            <AlertEmailComposerDialog
                open={isAlertEmailDialogOpen}
                onOpenChange={(open) => {
                    setIsAlertEmailDialogOpen(open);
                    if (!open) {
                        setAlertForEmailComposer(null);
                    }
                }}
                alert={alertForEmailComposer}
                patientEmail={alertForEmailComposer ? getAlertEmail(alertForEmailComposer) : ''}
                onSent={() => {
                    if (alertForEmailComposer) completeAlertSilently(alertForEmailComposer.id);
                }}
            />

            {canViewLabOrders && (
                <LabOrderDetailSheet
                    orderId={labOrderId}
                    stages={labStages ?? []}
                    showOpenPatient
                    onClose={() => setLabOrderId(null)}
                    // Mover o editar la orden puede resolver sus alertas: se recarga la lista.
                    onChanged={() => { void loadAlerts(); refreshAlerts(); }}
                />
            )}

            {/* Floating Bulk Actions Bar */}
            <Can permission={ALERT_CENTER_PERMISSIONS.BULK_ACTIONS}>
                <BulkActionsFloatingBar
                    selectedCount={selectedAlerts.length}
                    loadingAction={bulkActionLoading}
                    onMarkAsCompleted={() => markAsCompleted(selectedAlerts)}
                    onSendEmail={() => {
                        const alert = alerts.find(a => a.id === selectedAlerts[0]);
                        if (alert) openAlertEmailComposer(alert);
                    }}
                    onSnooze={() => { if (!bulkActionLoading) { setAlertsToSnooze(selectedAlerts); setSnoozeDialogOpen(true); } }}
                    onSendWhatsApp={() => sendBulkWhatsApp(selectedAlerts)}
                    onDeselectAll={() => setSelectedAlerts([])}
                    canComplete={hasPermission(ALERT_CENTER_PERMISSIONS.COMPLETE)}
                    canSendEmail={hasPermission(ALERT_CENTER_PERMISSIONS.SEND_EMAIL)}
                    canSnooze={hasPermission(ALERT_CENTER_PERMISSIONS.SNOOZE)}
                    canSendWhatsApp={hasPermission(ALERT_CENTER_PERMISSIONS.SEND_WHATSAPP)}
                    whatsAppEligibleCount={selectedWhatsAppEligibleCount}
                />
            </Can>

        </div>
    );
}

export default AlertsCenterPageContent;
