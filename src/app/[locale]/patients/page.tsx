'use client';

import { TwoPanelLayout } from '@/components/layout/two-panel-layout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { CollapsibleTrigger } from '@/components/ui/collapsible';
import { DataCard } from '@/components/ui/data-card';
import { DoctorSelector } from '@/components/ui/doctor-selector';
import { DataTable } from '@/components/ui/data-table';
import { DataTableAdvancedToolbar } from '@/components/ui/data-table-advanced-toolbar';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { DatePickerInput } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogBody,
  DialogCancelButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneInput } from '@/components/ui/phone-input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  PatientDetailMainContent,
  type PatientMacroTab,
} from '@/components/patients/patient-detail-main-content';
import { PatientDetailHeader } from '@/components/patients/patient-detail-header';
import { PatientInfoTab, ResponsibleContactField } from '@/components/patients/patient-info-tab';
import { PatientDependentsTab } from '@/components/patients/patient-dependents-tab';
import { PatientWhatsappTab } from '@/components/patients/patient-whatsapp-tab';
import { ResponsibleMatchHint } from '@/components/patients/responsible-match-hint';
import { PatientActionsMenu } from '@/components/patients/patient-actions-menu';
import { DuplicateContactDialog, UniqueConflictDialog } from '@/components/patients/duplicate-contact-dialog';
import {
  fetchPatientById,
  getDependantContactInfo,
  getDuplicateContactWarning,
  getMutualSocietiesList,
  getUniqueConflict,
  getUpsertErrorPayload,
  resolveUserUpsertError,
  upsertUser,
  userFormSchema,
  type DependantContactInfo,
  type UserFormValues,
} from '@/components/patients/patient-form-utils';
import { ToothIcon } from '@/components/users/dental-record/tooth-icon';
import { IDENTITY_DOCUMENT_TYPES } from '@/lib/identity-document';
import { formatPhoneNumber } from '@/lib/phone-text';
import { useClinicPreferencesStore } from '@/stores/clinic-preferences-store';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AppointmentFormDialog } from '@/components/appointments/AppointmentFormDialog';
import { InlineAppointmentDraftHost } from '@/components/appointments/inline-appointment-draft-host';
import { fetchAppointmentCalendars, fetchAppointmentDoctors } from '@/services/appointments';
import { getCalendarSettings } from '@/components/calendar/calendar-settings-utils';
import { InvoiceFormDialog } from '@/components/tables/invoices-table';
import { PrepaidFormDialog } from '@/components/sales/payments/PrepaidFormDialog';
import { QuoteFormDialog } from '@/components/sales/quotes/QuoteFormDialog';
import { QuickTreatmentDialog } from '@/components/financial/quick-treatment-dialog';
import { AnamnesisViewer, ClinicHistoryViewer, DocumentsViewer } from '@/components/users/clinic-history-viewer';
import { PatientIndicationsTab } from '@/components/medical-instructions/patient-indications-tab';
import { UserPreferencesTab } from '@/components/users/user-preferences-tab';
import { PatientFinanceSection } from '@/components/users/patient-finance-section';
import type { VisibleLedger } from '@/components/users/patient-ledger';
import { UserTreatmentPlans, type TreatmentContactContext } from '@/components/users/user-treatment-plans';
import { PatientLabOrdersTab } from '@/components/lab-orders/patient-lab-orders-tab';
import { DentalRecordViewer } from '@/components/users/dental-record/dental-record-viewer';
import { UserOrders } from '@/components/users/user-orders';
import { AESTHETIC_RECORD_PERMISSIONS, BUSINESS_CONFIG_PERMISSIONS, CLINICAL_HISTORY_PERMISSIONS, LAB_ORDERS_PERMISSIONS, MEDICAL_HISTORY_PERMISSIONS, PATIENTS_PERMISSIONS, PATIENT_FINANCIAL_VIEW_PERMISSIONS, PERIO_RECORD_PERMISSIONS, SALES_PERMISSIONS, TIMELINE_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useFinanceViewPreference } from '@/hooks/use-finance-view-preference';
import { usePermissions } from '@/hooks/usePermissions';
import { usePrintDocument } from '@/hooks/usePrintDocument';
import { Appointment, Calendar as CalendarType, DuplicateContactOwners, PatientDischarge, Service, SessionPrefillData, UniqueConflict, User, UserRole, MutualSociety } from '@/lib/types';
import { getSalesServices, getUsersServicesBatch } from '@/services/services';
import { cn, formatDisplayDate } from '@/lib/utils';
import { api } from '@/services/api';
import { extractCreatedUserId } from '@/services/users';
import { zodResolver } from '@hookform/resolvers/zod';
import { ColumnDef, ColumnFiltersState, PaginationState, RowSelectionState } from '@tanstack/react-table';
import { addMonths, endOfDay, endOfMonth, endOfWeek, format, parseISO, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { isValidPhoneNumber } from 'libphonenumber-js';
import { AlertTriangle, CalendarIcon, Check, CheckCircle, ChevronDown, ChevronsUpDown, ClipboardList, CreditCard, FileText, Loader2, Mail, Maximize2, Minimize2, MoreHorizontal, Plus, Receipt, ShoppingCart, SlidersHorizontal, Smile, Stethoscope, ToggleLeft, Upload, Users, X, XCircle, Zap } from 'lucide-react';
import { WhatsAppIcon } from '@/components/icons/whatsapp-icon';
import { EmailComposerDialog } from '@/components/email-composer-dialog';
import { WhatsAppComposerDialog } from '@/components/whatsapp-composer-dialog';
import { WhatsAppTemplateSendDialog } from '@/components/patients/whatsapp-template-send-dialog';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { DateRange } from 'react-day-picker';
import { useForm, UseFormReturn } from 'react-hook-form';
import * as z from 'zod';
import { UserColumnsWrapper } from './columns';
import { useDeepLink } from '@/hooks/use-deep-link';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { useBillingWizard } from '@/stores/billing-wizard-store';
import { useVoiceScreen } from '@/hooks/use-voice-screen';
import { useVoiceBridge } from '@/lib/voice/screen-bridge';
import { loadPatientFacts } from '@/services/patient-facts';
import type { PatientsVoiceBridge } from '@/lib/types';
import { usePatientLedgerSheet } from '@/stores/patient-ledger-sheet-store';
import { useLicenseStore } from '@/stores/license-store';
import { usePatientDetailNavigation } from '@/hooks/patients/use-patient-detail-navigation';
import { createDefaultPagination } from '@/lib/pagination';


type GetUsersResponse = {
  users: User[];
  total: number;
};



function formatBirthDate(dateStr: string | undefined): string {
  if (!dateStr) return '';

  // If already in YYYY-MM-DD format, return as is
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }

  // If in DD/MM/YYYY format, convert to YYYY-MM-DD
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
    const [day, month, year] = dateStr.split('/');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  // If it's a timestamp or other format, try to parse
  try {
    const date = new Date(dateStr);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0];
    }
  } catch {
    // Ignore parsing errors
  }

  return dateStr; // Return as is if can't format
}

function mapApiUser(apiUser: any): User {
  return {
    id: String(apiUser.id),
    name: apiUser.name || '',
    email: apiUser.email || '',
    phone_number: apiUser.phone_number || '',
    alternative_phone: apiUser.alternative_phone || '',
    is_active: apiUser.is_active !== undefined ? apiUser.is_active : true,
    internal_id: apiUser.internal_id ?? null,
    identity_document: apiUser.identity_document,
    // El formulario de la ficha se arma con esta fila y el guardado la reescribe entera: lo que
    // no se copie acá se muestra vacío (o cédula) y se pisa al guardar.
    identity_document_type: apiUser.identity_document_type || undefined,
    address: apiUser.address || '',
    sex: apiUser.sex ?? null,
    birth_date: formatBirthDate(apiUser.birth_date || apiUser.birthday),
    avatar: apiUser.avatar || `https://picsum.photos/seed/${apiUser.id || Math.random()}/40/40`,
    total_invoiced: apiUser.total_invoiced,
    total_paid: apiUser.total_paid,
    current_debt: apiUser.current_debt,
    available_balance: apiUser.available_balance,
    notes: apiUser.notes,
    mutual_society_id: apiUser.mutual_society_id,
    mutual_society_name: apiUser.mutual_society_name,
    is_dependent: apiUser.is_dependent ?? apiUser.is_dependant ?? false,
    responsible_contact_id: apiUser.responsible_contact_id ? String(apiUser.responsible_contact_id) : undefined,
    responsible_contact_name: apiUser.responsible_contact_name || undefined,
    responsible_phone_number: apiUser.responsible_phone_number || undefined,
    matched_by_responsible: apiUser.matched_by_responsible === true,
    doctor_id: apiUser.doctor_id !== undefined && apiUser.doctor_id !== null && apiUser.doctor_id !== ''
      ? String(apiUser.doctor_id)
      : null,
    doctor_name: apiUser.doctor_name || undefined,
  };
}

async function getUsers(pagination: PaginationState, searchQuery: string, onlyDebtors: boolean, onlyActive: boolean, dateRange?: DateRange): Promise<GetUsersResponse> {
  try {
    const query: Record<string, string> = {
      page: (pagination.pageIndex + 1).toString(),
      limit: pagination.pageSize.toString(),
      search: searchQuery,
      filter_type: "PACIENTE",
      only_debtors: String(onlyDebtors),
      only_active: String(onlyActive)
    };

    if (dateRange?.from) {
      const dateFrom = new Date(dateRange.from);
      dateFrom.setHours(0, 0, 0, 0);
      query.date_from = dateFrom.toISOString();
    }

    if (dateRange?.to) {
      const dateTo = new Date(dateRange.to);
      dateTo.setHours(23, 59, 59, 999);
      query.date_to = dateTo.toISOString();
    }

    const responseData = await api.get(API_ROUTES.USERS, query);

    let usersData = [];
    let total = 0;

    if (Array.isArray(responseData) && responseData.length > 0) {
      const firstElement = responseData[0];
      if (firstElement.json && typeof firstElement.json === 'object') {
        usersData = firstElement.json.data || [];
        total = Number(firstElement.json.total) || usersData.length;
      } else if (firstElement.data) {
        usersData = firstElement.data;
        total = Number(firstElement.total) || usersData.length;
      }
    } else if (typeof responseData === 'object' && responseData !== null && responseData.data) {
      usersData = responseData.data;
      total = Number(responseData.total) || usersData.length;
    }

    const mappedUsers = usersData.map(mapApiUser);

    return { users: mappedUsers, total };
  } catch (error) {
    console.error("Failed to fetch users:", error);
    return { users: [], total: 0 };
  }
}




async function getRolesForUser(userId: string): Promise<UserRole[]> {
  if (!userId) return [];
  try {
    const data = await api.get(API_ROUTES.ROLES_USER_ROLES, { user_id: userId });
    const userRolesData = Array.isArray(data) ? (Object.keys(data[0]).length === 0 ? [] : data) : (data.user_roles || data.data || data.result || []);
    return userRolesData.map((apiRole: any) => ({
      user_role_id: apiRole.user_role_id,
      role_id: apiRole.role_id,
      name: apiRole.name || 'Unknown Role',
      is_active: apiRole.is_active,
    }));
  } catch (error) {
    console.error("Failed to fetch user roles:", error);
    return [];
  }
}


const NotesTab = ({ user, onUpdate }: { user: User; onUpdate: (notes: string) => void }) => {
  const t = useTranslations();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = React.useState(false);
  const [notes, setNotes] = React.useState(user.notes || '');
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    setNotes(user.notes || '');
  }, [user.notes]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onUpdate(notes);
      setIsEditing(false);
      toast({ title: t('UsersPage.notes.saveSuccess'), description: t('UsersPage.notes.saveSuccessDescription') });
    } catch {
      toast({ variant: 'destructive', title: t('UsersPage.notes.saveError'), description: t('UsersPage.notes.saveErrorDescription') });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setNotes(user.notes || '');
    setIsEditing(false);
  };

  return (
    <Card data-help-id="patients.section.notes" className="h-full flex flex-col shadow-none border-0">
      <CardHeader className="flex flex-row items-center justify-end flex-none p-4 pb-2">
        <div className="flex items-center gap-2">
          {!isEditing && (
            <Button data-help-id="patients.btn.notes-edit" variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              {t('UsersPage.notes.edit')}
            </Button>
          )}
          {isEditing && (
            <>
              <Button variant="outline" size="sm" onClick={handleCancel} disabled={isSaving}>
                {t('UsersPage.notes.cancel')}
              </Button>
              <Button data-help-id="patients.btn.notes-save" size="sm" onClick={handleSave} disabled={isSaving}>
                {isSaving ? t('UsersPage.notes.saving') : t('UsersPage.notes.save')}
              </Button>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-auto p-4 pt-2">
        {isEditing ? (
          <Textarea
            data-help-id="patients.field.notes-text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('UsersPage.notes.placeholder')}
            className="min-h-[200px] resize-none w-full"
          />
        ) : notes ? (
          <div className="whitespace-pre-wrap text-sm leading-relaxed">{notes}</div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-4">
            <p className="text-center">{t('UsersPage.notes.noNotes')}</p>
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              {t('UsersPage.notes.addFirstNote')}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

// Inner component that reads NarrowModeContext from TwoPanelLayout
function UsersTableWithCards({
  columns, users, selectedUser, handleRowSelectionChange, handleCreate,
  loadUsers, isRefreshing, rowSelection, setRowSelection,
  userCount, pagination, setPagination, columnFilters, setColumnFilters,
  filtersOptionList, handleClearFilters, t,
}: {
  columns: any[];
  users: User[];
  selectedUser: User | null;
  handleRowSelectionChange: (rows: User[]) => void;
  handleCreate?: () => void;
  loadUsers: () => void;
  isRefreshing: boolean;
  rowSelection: RowSelectionState;
  setRowSelection: React.Dispatch<React.SetStateAction<RowSelectionState>>;
  userCount: number;
  pagination: PaginationState;
  setPagination: React.Dispatch<React.SetStateAction<PaginationState>>;
  columnFilters: ColumnFiltersState;
  setColumnFilters: React.Dispatch<React.SetStateAction<ColumnFiltersState>>;
  filtersOptionList: any[];
  handleClearFilters: () => void;
  t: (key: string, values?: any) => string;
}) {
  const isViewportNarrow = useViewportNarrow();
  return (
    <DataTable
      columns={columns}
      data={users}
      filterColumnId="email"
      filterPlaceholder={t('UsersPage.filterPlaceholder')}
      onRowSelectionChange={handleRowSelectionChange}
      enableSingleRowSelection={true}
      onCreate={handleCreate}
      onRefresh={loadUsers}
      isRefreshing={isRefreshing}
      rowSelection={rowSelection}
      setRowSelection={setRowSelection}
      pageCount={Math.ceil(userCount / pagination.pageSize)}
      rowCount={userCount}
      pagination={pagination}
      onPaginationChange={setPagination}
      manualPagination={true}
      columnFilters={columnFilters}
      onColumnFiltersChange={setColumnFilters}
      isNarrow={!!selectedUser || isViewportNarrow}
      renderCard={(user: User, _isSelected: boolean) => (
        <DataCard isSelected={_isSelected}
          title={user.name}
          subtitle={user.matched_by_responsible && user.responsible_contact_name
            ? t(user.responsible_phone_number ? 'UsersPage.responsibleMatchWithPhone' : 'UsersPage.responsibleMatch', {
                name: user.responsible_contact_name,
                phone: formatPhoneNumber(user.responsible_phone_number),
              })
            : user.email || formatPhoneNumber(user.phone_number) || user.identity_document || ''}
          avatar={user.name ? user.name.slice(0, 2).toUpperCase() : '?'}
          showArrow
          onClick={() => handleRowSelectionChange([user])}
          badge={user.is_active
            ? undefined
            : <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-muted text-muted-foreground">Inactivo</span>
          }
        />
      )}
      customToolbar={(table: any, pagination: React.ReactNode) => (
        <DataTableAdvancedToolbar
          table={table}
          isCompact={!!selectedUser}
          endSlot={pagination}
          filterPlaceholder={t('UsersPage.filterPlaceholder')}
          searchQuery={(columnFilters.find((f: any) => f.id === 'email')?.value as string) || ''}
          onSearchChange={(value: string) => {
            setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            setColumnFilters((prev) => {
              const newFilters = prev.filter((f) => f.id !== 'email');
              if (value) newFilters.push({ id: 'email', value });
              return newFilters;
            });
          }}
          filters={filtersOptionList}
          onClearFilters={handleClearFilters}
          onCreate={handleCreate}
          onRefresh={loadUsers}
          isRefreshing={isRefreshing}
          extraButtons={null}
          columnTranslations={{
            internal_id: t('UserColumns.internal_id'),
            name: t('UserColumns.name'),
            email: t('UserColumns.email'),
            identity_document: t('UserColumns.identity_document'),
            phone_number: t('UserColumns.phone'),
            is_active: t('UserColumns.status'),
            debt_uyu: `${t('UserColumns.currentDebt')} (UYU)`,
            debt_usd: `${t('UserColumns.currentDebt')} (USD)`,
          }}
        />
      )}
      columnTranslations={{
        internal_id: t('UserColumns.internal_id'),
        name: t('UserColumns.name'),
        email: t('UserColumns.email'),
        identity_document: t('UserColumns.identity_document'),
        phone_number: t('UserColumns.phone'),
        is_active: t('UserColumns.status'),
        debt_uyu: `${t('UserColumns.currentDebt')} (UYU)`,
        debt_usd: `${t('UserColumns.currentDebt')} (USD)`,
      }}
    />
  );
}

/** Publica Pacientes para la voz (aparte, para no tocar la memoización de la página). */
function PatientsVoice({ value }: { value: PatientsVoiceBridge }) {
  useVoiceScreen(['patients']);
  useVoiceBridge('patients', value);
  return null;
}

export default function UsersPage() {
  const t = useTranslations();
  const { user: currentUser } = useAuth();
  const { hasPermission, hasAnyPermission } = usePermissions();
  const identityDocumentRequired = useClinicPreferencesStore((s) => s.preferences.identity_document_required);
  // Otro paciente ya usa este teléfono/correo: se pide confirmación antes de guardar.
  const [duplicateWarning, setDuplicateWarning] = React.useState<{ owners: DuplicateContactOwners; data: UserFormValues } | null>(null);
  // Dato que no se puede repetir: modal en vez de texto inline, que no se ve con el form scrolleado.
  const [uniqueConflict, setUniqueConflict] = React.useState<(UniqueConflict & { data: UserFormValues }) | null>(null);
  const [financeView] = useFinanceViewPreference(currentUser?.id);
  const { toast } = useToast();
  const { open: openBillingWizard } = useBillingWizard();
  const { open: openAccountStatement } = usePatientLedgerSheet();
  const { printLedger } = usePrintDocument();
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [users, setUsers] = React.useState<any[]>([]);
  const [userCount, setUserCount] = React.useState(0);
  const [selectedUser, setSelectedUser] = React.useState<User | null>(null);
  const [selectedUserRoles, setSelectedUserRoles] = React.useState<UserRole[]>([]);
  const [isRolesLoading, setIsRolesLoading] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<User | null>(null);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [submissionError, setSubmissionError] = React.useState<string | null>(null);
  const [isDischargeDialogOpen, setIsDischargeDialogOpen] = React.useState(false);
  const [dischargeDate, setDischargeDate] = React.useState<string>('');
  const [dischargePreset, setDischargePreset] = React.useState<number | null>(null);
  const [currentDischarge, setCurrentDischarge] = React.useState<PatientDischarge | null>(null);
  const [isSubmittingDischarge, setIsSubmittingDischarge] = React.useState(false);
  const [isPrintingFinancialSummary, setIsPrintingFinancialSummary] = React.useState(false);

  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const latestUsersRequestRef = React.useRef(0);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [pagination, setPagination] = React.useState<PaginationState>(createDefaultPagination);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    initialQ ? [{ id: 'email', value: initialQ }] : []
  );
  const [date, setDate] = React.useState<DateRange | undefined>(undefined);
  const [datePreset, setDatePreset] = React.useState<string | null>('allTime');
  const [showDebtors, setShowDebtors] = React.useState(false);
  const [showOnlyActive, setShowOnlyActive] = React.useState(true);

  // Permission checks
  const canViewList = hasPermission(PATIENTS_PERMISSIONS.VIEW_LIST);
  const canCreate = hasPermission(PATIENTS_PERMISSIONS.CREATE);
  const canToggleStatus = hasPermission(PATIENTS_PERMISSIONS.TOGGLE_STATUS);
  const canSearchDebtors = hasPermission(PATIENTS_PERMISSIONS.SEARCH_DEBTORS);
  const canCopyId = hasPermission(PATIENTS_PERMISSIONS.COPY_ID);
  const canViewDetail = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL);
  const canViewHistory = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_HISTORY);
  const canViewAppointments = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_APPOINTMENTS);
  const canViewQuotes = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_QUOTES);
  const canViewOrders = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_ORDERS);
  const canViewInvoices = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_INVOICES);
  const canViewPayments = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_PAYMENTS);
  const canViewMessages = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_MESSAGES);
  const canViewNotes = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_NOTES);
  const canCreateNote = hasPermission(PATIENTS_PERMISSIONS.CREATE_NOTE);
  const canUpdateNote = hasPermission(PATIENTS_PERMISSIONS.UPDATE_NOTE);
  const canDeleteNote = hasPermission(PATIENTS_PERMISSIONS.DELETE_NOTE);
  const canSendWhatsAppTemplate = hasPermission(PATIENTS_PERMISSIONS.SEND_WHATSAPP_TEMPLATE);
  const canViewWhatsappConversation = hasPermission(PATIENTS_PERMISSIONS.VIEW_WHATSAPP_CONVERSATION);
  const canUpdate = hasPermission(PATIENTS_PERMISSIONS.UPDATE);

  // Macro-tab visibility. Roles without these (e.g. médico) get a clinical-only
  // panel, matching what they already see in "Ficha del paciente" (/workspace).
  const canViewInfoTab = hasPermission(PATIENTS_PERMISSIONS.VIEW_DETAIL_INFO);
  const canViewClinicalTab = hasAnyPermission([
    PATIENTS_PERMISSIONS.VIEW_DETAIL_HISTORY,
    MEDICAL_HISTORY_PERMISSIONS.VIEW,
  ]);
  const canViewFinancialTab = hasAnyPermission([...PATIENT_FINANCIAL_VIEW_PERMISSIONS]);

  // Clinical content is read-only unless the role can actually write it. The
  // clinical viewers don't check permissions themselves — they take `readOnly`.
  const canWriteClinical = hasAnyPermission([
    TIMELINE_PERMISSIONS.CREATE,
    TIMELINE_PERMISSIONS.UPDATE,
    CLINICAL_HISTORY_PERMISSIONS.ANAMNESIS_ADD_PERSONAL,
    CLINICAL_HISTORY_PERMISSIONS.DOCS_UPLOAD,
    CLINICAL_HISTORY_PERMISSIONS.ODONTOGRAM_REGISTER_SESSION,
  ]);
  const isClinicalReadOnly = !canWriteClinical;
  const canCreateAesthetic = canWriteClinical && hasPermission(AESTHETIC_RECORD_PERMISSIONS.VIEW) && hasPermission(AESTHETIC_RECORD_PERMISSIONS.REGISTER_SESSION);
  const canCreatePerio = canWriteClinical && hasPermission(PERIO_RECORD_PERMISSIONS.VIEW) && hasPermission(PERIO_RECORD_PERMISSIONS.REGISTER_SESSION);

  // Header actions that were previously ungated.
  const canQuickBill = hasAnyPermission([SALES_PERMISSIONS.INVOICES_CREATE, SALES_PERMISSIONS.PAYMENTS_CREATE]);
  const canCreateQuote = hasPermission(SALES_PERMISSIONS.QUOTES_CREATE);
  const canCreateInvoice = hasPermission(SALES_PERMISSIONS.INVOICES_CREATE);
  const canCreatePrepaid = hasPermission(SALES_PERMISSIONS.PREPAYMENTS_CREATE);
  const canCreateAppointment = hasPermission(BUSINESS_CONFIG_PERMISSIONS.APPOINTMENT_CREATE);
  // Crear y editar citas desde el perfil tiene su propio permiso, independiente de los
  // APPOINTMENTS_* del calendario: se puede dar acceso al calendario sin habilitar esta
  // vía, o al revés. El rol Doctor no lo tiene, así que le queda oculta.
  const canManagePatientAppointments = hasPermission(PATIENTS_PERMISSIONS.MANAGE_APPOINTMENTS);

  const [mutualSocieties, setMutualSocieties] = React.useState<MutualSociety[]>([]);
  const [isLoadingMutualSocieties, setIsLoadingMutualSocieties] = React.useState(false);
  const [deepLinkView, setDeepLinkView] = React.useState<string | undefined>(undefined);
  const {
    activeTab,
    setActiveTab,
    activeInfoSubTab,
    setActiveInfoSubTab,
    activeClinicalSubTab,
    setActiveClinicalSubTab,
    openClinicalAnamnesis,
    openClinicalHistory,
    openClinicalDocuments,
    openClinicalMedicalInstructions,
  } = usePatientDetailNavigation({
    deepLinkView,
    selectedUserId: selectedUser?.id,
    defaultTab: canViewInfoTab ? 'info' : 'clinical',
  });
  const [patientAllergies, setPatientAllergies] = React.useState<Array<{ id?: number; alergeno: string; reaccion_descrita: string }>>([]);
  const [patientConditions, setPatientConditions] = React.useState<Array<{ id?: number; nombre: string; nivel_alerta?: number }>>([]);
  const [createSessionTrigger, setCreateSessionTrigger] = React.useState(0);
  const [createAestheticTrigger, setCreateAestheticTrigger] = React.useState(0);
  const [createPerioTrigger, setCreatePerioTrigger] = React.useState(0);
  const [createOdontogramTrigger, setCreateOdontogramTrigger] = React.useState(0);
  const [sessionPrefill, setSessionPrefill] = React.useState<SessionPrefillData | null>(null);
  const [createDocumentTrigger, setCreateDocumentTrigger] = React.useState(0);
  const [createMedicalInstructionTrigger, setCreateMedicalInstructionTrigger] = React.useState(0);
  const [createPrescriptionTrigger, setCreatePrescriptionTrigger] = React.useState(0);
  const [refreshInvoicesTrigger, setRefreshInvoicesTrigger] = React.useState(0);
  const [refreshQuotesTrigger, setRefreshQuotesTrigger] = React.useState(0);
  const [refreshOrdersTrigger, setRefreshOrdersTrigger] = React.useState(0);
  const [refreshPaymentsTrigger, setRefreshPaymentsTrigger] = React.useState(0);
  const [isAppointmentDialogOpen, setIsAppointmentDialogOpen] = React.useState(false);
  // Tarjeta inline de cita (la misma del calendario) para crear/editar desde el perfil.
  // `appointment: null` = crear. Estado propio para no interferir con los flujos de
  // deep-link, que siguen abriendo el diálogo completo.
  const [inlineAppt, setInlineAppt] = React.useState<{ appointment: Appointment | null } | null>(null);
  const [apptRefreshTrigger, setApptRefreshTrigger] = React.useState(0);
  const [editingAppointmentForPlan, setEditingAppointmentForPlan] = React.useState<Appointment | null>(null);
  const [editSessionId, setEditSessionId] = React.useState<number | null>(null);
  const [isQuoteDialogOpen, setIsQuoteDialogOpen] = React.useState(false);
  const [isInvoiceDialogOpen, setIsInvoiceDialogOpen] = React.useState(false);
  const [quickTreatmentDialogMode, setQuickTreatmentDialogMode] = React.useState<'quote' | 'invoice' | null>(null);
  const [isPrepaidDialogOpen, setIsPrepaidDialogOpen] = React.useState(false);
  const [isEmailDialogOpen, setIsEmailDialogOpen] = React.useState(false);
  const [isWhatsAppDialogOpen, setIsWhatsAppDialogOpen] = React.useState(false);
  const [isWhatsAppTemplateDialogOpen, setIsWhatsAppTemplateDialogOpen] = React.useState(false);
  const [treatmentContactCtx, setTreatmentContactCtx] = React.useState<TreatmentContactContext | null>(null);
  const [isRightExpanded, setIsRightExpanded] = React.useState(false);
  const [dependantContactInfo, setDependantContactInfo] = React.useState<DependantContactInfo | null>(null);
  const [apptCalendars, setApptCalendars] = React.useState<CalendarType[]>([]);
  const [apptDoctors, setApptDoctors] = React.useState<User[]>([]);
  const [apptDoctorServiceMap, setApptDoctorServiceMap] = React.useState<Map<string, Service[]>>(new Map());
  const [checkCalendarAvailability, setCheckCalendarAvailability] = React.useState(false);
  const [checkDoctorAvailability, setCheckDoctorAvailability] = React.useState(false);
  const [isLoadingApptData, setIsLoadingApptData] = React.useState(false);
  const apptDataLoaded = React.useRef(false);
  const router = useRouter();
  const locale = useLocale();
  const effectivePatientEmail = selectedUser?.is_dependent
    ? dependantContactInfo?.email || selectedUser.email
    : selectedUser?.email;
  const effectivePatientPhone = selectedUser?.is_dependent
    ? dependantContactInfo?.phone_number || selectedUser.phone_number
    : selectedUser?.phone_number;

  const loadMutualSocieties = React.useCallback(async () => {
    setIsLoadingMutualSocieties(true);
    const societies = await getMutualSocietiesList();
    setMutualSocieties(societies);
    setIsLoadingMutualSocieties(false);
  }, []);

  const loadApptData = React.useCallback(async () => {
    if (apptDataLoaded.current) return;
    setIsLoadingApptData(true);
    try {
      const [calendars, doctors, services, calendarSettings] = await Promise.all([
        fetchAppointmentCalendars(),
        fetchAppointmentDoctors(),
        getSalesServices({ limit: 100 }).then(r => r.items.map((s: any) => ({ ...s, id: String(s.id) }))).catch(() => [] as Service[]),
        getCalendarSettings(),
      ]);
      setApptCalendars(calendars);
      setApptDoctors(doctors);
      setCheckCalendarAvailability(calendarSettings.check_availability);
      setCheckDoctorAvailability(calendarSettings.filter_doctors_by_service);
      const doctorIds = doctors.map(d => d.id).filter(Boolean);
      const serviceMap = await getUsersServicesBatch(doctorIds);
      setApptDoctorServiceMap(serviceMap);
      apptDataLoaded.current = true;
    } finally {
      setIsLoadingApptData(false);
    }
  }, []);

  /** Abre la tarjeta inline. `appointment: null` crea una nueva para el paciente. */
  const openInlineAppt = React.useCallback(async (appointment: Appointment | null) => {
    await loadApptData();
    setInlineAppt({ appointment });
  }, [loadApptData]);

  const handleViewApptFromPlan = React.useCallback(async (appointmentId: string, scheduledDate?: string, serviceId?: string, serviceName?: string) => {
    await loadApptData();
    try {
      // Use the scheduled_date day as the search window; fall back to ±1 year if unknown
      const baseDate = scheduledDate ? new Date(scheduledDate) : new Date();
      const start = new Date(baseDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(baseDate);
      end.setHours(23, 59, 59, 999);
      const fmt = (d: Date) => format(d, 'yyyy-MM-dd HH:mm:ss');

      const calendarIds = apptCalendars.map(c => c.id).join(',');
      const query: Record<string, string> = {
        startingDateAndTime: fmt(start),
        endingDateAndTime: fmt(end),
        user_id: String(selectedUser?.id ?? ''),
        appointment_id: appointmentId,
      };
      if (calendarIds) query.calendar_source_ids = calendarIds;

      const data = await api.get(API_ROUTES.USERS_APPOINTMENTS, query);
      let rows: any[] = Array.isArray(data) && data.length > 0 && 'json' in data[0]
        ? data.map((r: any) => r.json)
        : (Array.isArray(data) ? data : []);

      // Find the specific appointment by id
      const raw = rows.find((r: any) =>
        String(r.appointment_id ?? r.id ?? '') === String(appointmentId)
      ) ?? rows[0];

      if (!raw) throw new Error('not found');

      const cal = apptCalendars.find(c =>
        String(c.id) === String(raw.calendar_source_id) ||
        c.google_calendar_id === raw.google_calendar_id
      );
      const startNode = raw.start_time ?? raw.start;
      const startStr: string = typeof startNode === 'string' ? startNode : (startNode?.dateTime ?? '');
      const endNode = raw.end_time ?? raw.end;

      const appt: Appointment = {
        id: String(raw.appointment_id ?? raw.id ?? appointmentId),
        patientId: String(raw.patient_id ?? raw.patientId ?? ''),
        patientName: raw.patient_name ?? raw.patientName ?? '',
        patientEmail: raw.patient_email ?? raw.patientEmail,
        patientPhone: raw.patient_phone ?? raw.patientPhone,
        doctorId: String(raw.doctor_id ?? raw.assignee_id ?? ''),
        doctorName: raw.doctor_name ?? raw.assignee_name ?? '',
        doctorEmail: raw.doctor_email,
        summary: raw.summary ?? raw.service_name ?? '',
        notes: raw.notes ?? raw.description ?? '',
        date: startStr ? startStr.split('T')[0].replace(' ', 'T').split('T')[0] : (scheduledDate ?? ''),
        time: startStr && startStr.includes('T') ? startStr.split('T')[1].slice(0, 5) : '',
        status: raw.status ?? 'scheduled',
        calendar_source_id: cal ? String(cal.id) : String(raw.calendar_source_id ?? ''),
        google_calendar_id: raw.google_calendar_id,
        googleEventId: raw.google_event_id ?? raw.googleEventId,
        calendar_name: cal?.name ?? raw.calendar_name,
        start: typeof startNode === 'string' ? { dateTime: startNode } : startNode,
        end: typeof endNode === 'string' ? { dateTime: endNode } : endNode,
        services: Array.isArray(raw.services) && raw.services.length > 0
          ? raw.services.map((s: any) => ({ id: String(s.id), name: s.name ?? '' }))
          : (serviceId ? [{ id: serviceId, name: serviceName ?? '' } as any] : []),
        quote_id: raw.quote_id,
        quote_doc_no: raw.quote_doc_no,
        invoice_id: raw.invoice_id != null ? String(raw.invoice_id) : null,
      };
      setEditingAppointmentForPlan(appt);
      setIsAppointmentDialogOpen(true);
    } catch {
      // Fallback: open create dialog
      setEditingAppointmentForPlan(null);
      setIsAppointmentDialogOpen(true);
    }
  }, [loadApptData, apptCalendars, selectedUser]);

  const fetchPatientAllergies = React.useCallback(async (userId: string) => {
    try {
      const data = await api.get(API_ROUTES.CLINIC_HISTORY.ALLERGIES, { user_id: userId });
      const allergyData = Array.isArray(data) ? data : (data.antecedentes_alergias || data.data || []);
      setPatientAllergies(allergyData.map((item: any) => ({
        id: Number(item.id) || undefined,
        alergeno: item.alergeno || 'N/A',
        reaccion_descrita: item.reaccion_descrita || '',
      })));
    } catch {
      setPatientAllergies([]);
    }
  }, []);

  const fetchPatientConditions = React.useCallback(async (userId: string) => {
    try {
      const data = await api.get(API_ROUTES.CLINIC_HISTORY.PERSONAL_HISTORY, { user_id: userId });
      const historyData = Array.isArray(data) ? data : (data.antecedentes_personales || data.data || []);
      setPatientConditions(historyData.map((item: any) => ({
        id: Number(item.id ?? item.antecedente_id ?? item.antecedente_personal_id) || undefined,
        nombre: item.padecimiento_nombre || item.nombre || 'N/A',
        nivel_alerta: item.nivel_alerta,
      })));
    } catch {
      setPatientConditions([]);
    }
  }, []);

  const onInvalidSubmit = useInvalidSubmitToast();
  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema(t, { identityDocumentRequired, originalName: editingUser?.name })),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      alternative_phone: '',
      identity_document: '',
      identity_document_type: 'cedula_uy',
      birth_date: '',
      notes: '',
      is_active: true,
      mutual_society_id: '',
      is_dependent: false,
      responsible_contact_id: null,
      doctor_id: null,
      sex: null,
    },
  });
  const isDependent = form.watch('is_dependent');
  const [selectedGuardianDisplayName, setSelectedGuardianDisplayName] = React.useState('');
  const [selectedDoctorDisplayName, setSelectedDoctorDisplayName] = React.useState('');

  React.useEffect(() => {
    if (!isDependent && form.getValues('responsible_contact_id') !== null) {
      form.setValue('responsible_contact_id', null);
      setSelectedGuardianDisplayName('');
    }
  }, [form, isDependent]);

  React.useEffect(() => {
    let cancelled = false;

    const loadEditingGuardianName = async () => {
      if (!editingUser?.is_dependent || editingUser.responsible_contact_name || !editingUser.responsible_contact_id) {
        return;
      }

      const contactInfo = await getDependantContactInfo(editingUser.id);
      if (!cancelled && contactInfo?.name) {
        setSelectedGuardianDisplayName(contactInfo.name);
      }
    };

    loadEditingGuardianName();

    return () => {
      cancelled = true;
    };
  }, [editingUser]);

  const loadUsers = React.useCallback(async () => {
    const requestId = latestUsersRequestRef.current + 1;
    latestUsersRequestRef.current = requestId;
    setIsRefreshing(true);
    const searchQuery = (columnFilters.find(f => f.id === 'email')?.value as string) || '';
    const { users: fetchedUsers, total } = await getUsers(pagination, searchQuery, showDebtors, showOnlyActive, date);
    if (latestUsersRequestRef.current !== requestId) {
      return;
    }
    setUsers(fetchedUsers);
    setUserCount(total);
    setIsRefreshing(false);
  }, [pagination, columnFilters, date, showDebtors, showOnlyActive]);

  /** La ficha abierta cedió su contacto a un tutor: la cabecera la muestra sin esperar otra selección. */
  const refreshSelectedContact = React.useCallback(async (userId: string) => {
    const fresh = await fetchPatientById(userId);
    if (fresh?.id !== userId) return;
    setSelectedUser((prev) => (prev?.id === userId
      ? {
        ...prev,
        email: fresh.email,
        phone_number: fresh.phone_number,
        is_dependent: fresh.is_dependent,
        responsible_contact_id: fresh.responsible_contact_id,
        responsible_contact_name: fresh.responsible_contact_name,
        responsible_phone_number: fresh.responsible_phone_number,
      }
      : prev));
  }, []);

  const loadUserRoles = React.useCallback(async (userId: string) => {
    setIsRolesLoading(true);
    setSelectedUserRoles([]);
    const roles = await getRolesForUser(userId);
    setSelectedUserRoles(roles);
    setIsRolesLoading(false);
  }, []);

  const fetchPatientDischarge = React.useCallback(async (userId: string) => {
    try {
      const data = await api.get(API_ROUTES.PATIENT_DISCHARGE, { id: userId });
      if (data && data.appointment_date) {
        setCurrentDischarge({
          id: data.id,
          user_id: userId,
          appointment_date: data.appointment_date,
          created_at: data.created_at
        });
      } else {
        setCurrentDischarge(null);
      }
    } catch (error) {
      console.error("Failed to fetch patient discharge:", error);
      setCurrentDischarge(null);
    }
  }, []);

  const handleSaveDischarge = async () => {
    if (!selectedUser || !dischargeDate) return;

    setIsSubmittingDischarge(true);
    try {
      const payload = {
        id: selectedUser.id,
        appointment_date: dischargeDate
      };
      await api.post(API_ROUTES.PATIENT_DISCHARGE, payload);

      toast({
        title: t('ClinicHistoryPage.discharge.toast.success'),
      });

      setIsDischargeDialogOpen(false);
      setDischargeDate('');
      setDischargePreset(null);
      fetchPatientDischarge(selectedUser.id);
    } catch (error: any) {
      console.error("Error saving discharge:", error);
      toast({
        variant: 'destructive',
        title: t('ClinicHistoryPage.discharge.toast.error'),
        description: error.message || ''
      });
    } finally {
      setIsSubmittingDischarge(false);
    }
  };

  const handleCancelDischarge = async () => {
    if (!selectedUser) return;

    setIsSubmittingDischarge(true);
    try {
      const payload = {
        id: selectedUser.id
      };
      await api.post(API_ROUTES.PATIENT_DISCHARGE_CANCEL, payload);

      toast({
        title: t('ClinicHistoryPage.discharge.toast.cancelSuccess'),
      });

      setCurrentDischarge(null);
    } catch (error: any) {
      console.error("Error cancelling discharge:", error);
      toast({
        variant: 'destructive',
        title: t('ClinicHistoryPage.discharge.toast.cancelError'),
        description: error.message || ''
      });
    } finally {
      setIsSubmittingDischarge(false);
    }
  };

  React.useEffect(() => {
    const debounce = setTimeout(() => {
      loadUsers();
    }, 500);
    return () => clearTimeout(debounce);
  }, [loadUsers]);

  React.useEffect(() => {
    let cancelled = false;

    const loadDependantContact = async () => {
      if (!selectedUser?.is_dependent) {
        setDependantContactInfo(null);
        return;
      }

      const contactInfo = await getDependantContactInfo(selectedUser.id);
      if (!cancelled) {
        setDependantContactInfo(contactInfo);
      }
    };

    loadDependantContact();

    return () => {
      cancelled = true;
    };
  }, [selectedUser?.id, selectedUser?.is_dependent]);

  const handleToggleActivate = async (user: User) => {
    try {
      await api.put(API_ROUTES.USERS_ACTIVATE, {
        user_id: user.id,
        is_active: !user.is_active,
      });

      const isNowActive = !user.is_active;
      toast({
        title: t(isNowActive ? 'UserColumns.activateSuccess' : 'UserColumns.deactivateSuccess'),
        description: t(isNowActive ? 'UserColumns.activateSuccessDescription' : 'UserColumns.deactivateSuccessDescription', { name: user.name }),
      });

      if (selectedUser?.id === user.id) {
        setSelectedUser({ ...selectedUser, is_active: isNowActive });
      }
      loadUsers();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: t('UserColumns.toggleStatusError'),
        description: t('UserColumns.toggleStatusErrorDescription'),
      });
      console.error(error);
    }
  };

  const handleUpdateNotes = async (notes: string) => {
    if (!selectedUser) return;
    await api.post(API_ROUTES.USER_NOTES, { id: selectedUser.id, notes });
    setSelectedUser({ ...selectedUser, notes });
    setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, notes } : u));
  };

  // The account statement always prints as the unified ledger, regardless of the user's
  // finance_view preference, so the PDF looks the same from every entry point in the app.
  // `visible` is the ledger's on-screen snapshot (period filter applied); it only arrives
  // from the unified layout — the tabs layout has no ledger, so there we print it whole.
  const handlePrintFinancialSummary = async (visible?: VisibleLedger) => {
    if (!selectedUser || isPrintingFinancialSummary) return;
    setIsPrintingFinancialSummary(true);
    try {
      await printLedger(selectedUser.id, selectedUser.name, visible);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: t('UsersPage.financialSummaryDialog.errorTitle'),
        description: error?.message === 'no_data'
          ? t('UsersPage.financialSummaryDialog.errorNoData')
          : t('UsersPage.financialSummaryDialog.errorGeneric'),
      });
    } finally {
      setIsPrintingFinancialSummary(false);
    }
  };

  const handleCreate = async () => {
    const { license, canAddMonthlyPatient } = useLicenseStore.getState();
    if (license) {
      try {
        const now = new Date();
        const dateFrom = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
        const dateTo = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
        const data = await api.get(API_ROUTES.REPORTS.NUEVOS_PACIENTES, { date_from: dateFrom, date_to: dateTo });
        const count: number = data?.data?.summary?.num_nuevos ?? data?.summary?.num_nuevos ?? 0;
        if (!canAddMonthlyPatient(count)) {
          toast({
            variant: 'destructive',
            title: t('License.enforcement.limitReachedTitle'),
            description: t('License.enforcement.patientMonthlyLimitReached', { max: license.maxMonthlyNewPatients }),
          });
          return;
        }
      } catch {
        // non-critical: allow creating if check fails
      }
    }

    setEditingUser(null);
    loadMutualSocieties();
    form.reset({
      name: '',
      email: '',
      phone: '',
      alternative_phone: '',
      identity_document: '',
      identity_document_type: 'cedula_uy',
      birth_date: '',
      notes: '',
      is_active: true,
      mutual_society_id: '',
      is_dependent: false,
      responsible_contact_id: null,
      doctor_id: null,
      sex: null,
    });
    setSelectedGuardianDisplayName('');
    setSelectedDoctorDisplayName('');
    setSubmissionError(null);
    setIsDialogOpen(true);
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    loadMutualSocieties();
    form.reset({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone_number,
      alternative_phone: user.alternative_phone || '',
      identity_document: user.identity_document || '',
      identity_document_type: user.identity_document_type || 'cedula_uy',
      birth_date: user.birth_date || '',
      notes: user.notes || '',
      is_active: user.is_active,
      mutual_society_id: user.mutual_society_id?.toString() || '',
      is_dependent: user.is_dependent ?? false,
      responsible_contact_id: user.responsible_contact_id || null,
      doctor_id: user.doctor_id || null,
      sex: user.sex ?? null,
    });
    setSelectedGuardianDisplayName(user.responsible_contact_name || '');
    setSelectedDoctorDisplayName(user.doctor_name || '');
    setSubmissionError(null);
    setIsDialogOpen(true);
  };

  const userColumns = UserColumnsWrapper({ showContactColumns: canViewInfoTab });

  const debtorColumns: ColumnDef<User>[] = [
    {
      id: 'select',
      header: () => null,
      cell: ({ row, table }) => {
        const isSelected = row.getIsSelected();
        return (
          <RadioGroup
            value={isSelected ? row.original.id : ''}
            onValueChange={() => {
              if (handleRowSelectionChange) {
                // Single selection: set exactly this row (see columns.tsx).
                table.setRowSelection({ [row.id]: true });
                handleRowSelectionChange([row.original]);
              }
            }}
          >
            <RadioGroupItem value={row.original.id} id={row.original.id} aria-label="Select row" />
          </RadioGroup>
        );
      },
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'name',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('UserColumns.name')} />,
      // Un dependiente encontrado por el teléfono de su tutor: se aclara por qué aparece.
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate">{row.original.name}</span>
          <ResponsibleMatchHint user={row.original} onlyWhenMatched />
        </div>
      ),
    },
    {
      accessorKey: 'email',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('UserColumns.email')} />,
    },
    {
      accessorKey: 'identity_document',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('UserColumns.identity_document')} />,
    },
    {
      id: 'debt_uyu',
      header: `${t('UserColumns.currentDebt')} (UYU)`,
      cell: ({ row }) => {
        const debt = row.original.current_debt?.UYU;
        return debt ? `UYU ${Number(debt).toFixed(2)}` : '-';
      },
    },
    {
      id: 'debt_usd',
      header: `${t('UserColumns.currentDebt')} (USD)`,
      cell: ({ row }) => {
        const debt = row.original.current_debt?.USD;
        return debt ? `$${Number(debt).toFixed(2)}` : '-';
      },
    },
  ];

  const handleRowSelectionChange = (selectedRows: User[]) => {
    const user = selectedRows.length > 0 ? selectedRows[0] : null;
    setSelectedUser(user);
  };

  React.useEffect(() => {
    if (selectedUser) {
      loadUserRoles(selectedUser.id);
      fetchPatientDischarge(selectedUser.id);
      loadMutualSocieties();
      fetchPatientAllergies(selectedUser.id);
      fetchPatientConditions(selectedUser.id);
    } else {
      setSelectedUserRoles([]);
      setCurrentDischarge(null);
      setPatientAllergies([]);
      setPatientConditions([]);
      setCreateSessionTrigger(0);
      setCreateOdontogramTrigger(0);
      setCreateAestheticTrigger(0);
      setCreatePerioTrigger(0);
      setCreateDocumentTrigger(0);
      setCreateMedicalInstructionTrigger(0);
      setCreatePrescriptionTrigger(0);
    }
  }, [selectedUser, loadUserRoles, fetchPatientDischarge, loadMutualSocieties, fetchPatientAllergies, fetchPatientConditions]);

  const handleCloseDetails = () => {
    setSelectedUser(null);
    setRowSelection({});
  };

  const onSubmit = async (data: UserFormValues, confirmDuplicates = false, adoptDependentIds: string[] = []) => {
    setSubmissionError(null);
    form.clearErrors();

    try {
      const savedData = await upsertUser(data, { confirmDuplicates, adoptDependentIds });
      const isEditing = !!editingUser;
      const savedUserId = data.id || extractCreatedUserId(savedData);
      if (data.mutual_society_id && data.mutual_society_id !== 'none' && savedUserId) {
        try {
          await api.post(API_ROUTES.MUTUAL_SOCIETIES_ASSIGN_USER, {
            id: data.mutual_society_id,
            user_id: savedUserId,
          });
          if (selectedUser && savedUserId === selectedUser.id) {
            setSelectedUser({ ...selectedUser, mutual_society_id: data.mutual_society_id });
          }
        } catch {
          // Non-fatal: mutual society assignment failed silently
        }
      }

      toast(adoptDependentIds.length > 0
        ? {
          title: t('DuplicateContact.adopt.successTitle'),
          description: t('DuplicateContact.adopt.successDescription', { count: adoptDependentIds.length }),
        }
        : {
          title: isEditing ? t('UsersPage.createDialog.editSuccessTitle') : t('UsersPage.createDialog.createSuccessTitle'),
          description: isEditing ? t('UsersPage.createDialog.editSuccessDescription') : t('UsersPage.createDialog.createSuccessDescription'),
        });
      if (selectedUser && savedUserId === selectedUser.id) {
        setSelectedUser({
          ...selectedUser,
          name: data.name,
          email: data.email || '',
          phone_number: data.phone || '',
          alternative_phone: data.alternative_phone || '',
          identity_document: data.identity_document,
          identity_document_type: data.identity_document_type as User['identity_document_type'],
          birth_date: data.birth_date,
          notes: data.notes,
          is_active: data.is_active,
          mutual_society_id: data.mutual_society_id,
          is_dependent: data.is_dependent,
          responsible_contact_id: data.responsible_contact_id || undefined,
          responsible_contact_name: data.is_dependent ? selectedGuardianDisplayName || undefined : undefined,
          doctor_id: data.doctor_id || null,
          doctor_name: selectedDoctorDisplayName || undefined,
          sex: data.sex ?? null,
        });
      }
      if (selectedUser && adoptDependentIds.includes(selectedUser.id)) {
        void refreshSelectedContact(selectedUser.id);
      }
      setIsDialogOpen(false);
      if (!isEditing) {
        setPagination(prev => ({ ...prev, pageIndex: 0 }));
        if (pagination.pageIndex === 0) loadUsers();
      } else {
        loadUsers();
      }

    } catch (error: any) {
      const errorData = getUpsertErrorPayload(error);
      const duplicateOwners = getDuplicateContactWarning(error);
      const conflict = getUniqueConflict(errorData);
      if (duplicateOwners) {
        setDuplicateWarning({ owners: duplicateOwners, data });
      } else if (conflict) {
        setUniqueConflict({ ...conflict, data });
      } else if ((error.status === 400 || error.status === 409) && errorData?.errors) {
        const errors = Array.isArray(errorData.errors) ? errorData.errors : [];
        if (errors.length > 0) {
          errors.forEach((err: { field: any; message: string }) => {
            if (err.field) {
              form.setError(err.field as keyof UserFormValues, {
                type: 'manual',
                message: err.message,
              });
            }
          });
        } else {
          setSubmissionError(errorData?.message || t('SystemUsersPage.createDialog.validation.genericError'));
        }
      } else {
        setSubmissionError(
          resolveUserUpsertError(error, t)
            || (error instanceof Error ? error.message : t('UsersPage.createDialog.validation.genericError')),
        );
      }
    }
  };

  const handleDatePreset = (preset: 'today' | 'week' | 'month' | 'allTime') => {
    setDatePreset(preset);
    if (preset === 'today') {
      setDate({ from: startOfDay(new Date()), to: endOfDay(new Date()) });
    } else if (preset === 'week') {
      setDate({ from: startOfWeek(new Date(), { weekStartsOn: 1 }), to: endOfWeek(new Date(), { weekStartsOn: 1 }) });
    } else if (preset === 'month') {
      setDate({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) });
    } else if (preset === 'allTime') {
      setDate(undefined);
    }
  };

  const handleClearFilters = () => {
    setDatePreset('allTime');
    setDate(undefined);
    setShowDebtors(false);
    setShowOnlyActive(true);
    setColumnFilters((prev) => prev.filter(f => f.id !== 'email'));
  };

  // ── Deep-link URL navigation (?f=&t=&st=&act=) ──────────────────────────────
  useDeepLink<User>({
    tabMap: {
      'Información': 'info',
      'Informacion': 'info',
      'Historia-Clinica': 'clinical',
      'Historia_Clinica': 'clinical',
      'Servicios': 'clinical',
      'Documentos': 'clinical',
      'Presupuestos': 'financial',
      'Ordenes': 'financial',
      'Facturas': 'financial',
      'Pagos': 'financial',
      'Mensajes': 'clinical',
      'Historial': 'clinical',
      'Notas': 'info',
      'Citas': 'clinical',
    },
    subtabMap: {
      'Anamnesis': 'anamnesis',
      'Timeline': 'timeline',
      'Linea-de-Tiempo': 'timeline',
      'Documentos': 'documents',
      'Tratamientos': 'treatments',
    },
    onFilter: (value) => {
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
      setColumnFilters([{ id: 'email', value }]);
    },
    items: users,
    isLoading: isRefreshing,
    onAutoSelect: (user) => handleRowSelectionChange([user]),
    setRowSelection,
    onTabChange: (tabId) => setActiveTab(tabId as PatientMacroTab),
    onSubtabChange: (subtabId) => setDeepLinkView(subtabId),
    actionMap: {
      'Cita': () => { loadApptData(); setIsAppointmentDialogOpen(true); },
      'Presupuesto': () => setIsQuoteDialogOpen(true),
      'Factura': () => setIsInvoiceDialogOpen(true),
      'Prepago': () => setIsPrepaidDialogOpen(true),
      'Sesion': () => setCreateSessionTrigger((n) => n + 1),
      'Documento': () => setCreateDocumentTrigger((n) => n + 1),
      // "Crear" is context-sensitive — resolved via current t/st in URL
      'Crear': () => {
        const urlParams = new URLSearchParams(window.location.search);
        const urlTab = urlParams.get('t');
        const urlSubtab = urlParams.get('st');
        if (urlTab === 'Historia-Clinica') {
          if (!urlSubtab || urlSubtab === 'Timeline' || urlSubtab === 'Linea-de-Tiempo') {
            setCreateSessionTrigger((n) => n + 1);
          } else if (urlSubtab === 'Documentos') {
            setCreateDocumentTrigger((n) => n + 1);
          } else {
            setCreateSessionTrigger((n) => n + 1);
          }
        } else if (urlTab === 'Citas') {
          loadApptData();
          setIsAppointmentDialogOpen(true);
        } else if (urlTab === 'Presupuestos') {
          setIsQuoteDialogOpen(true);
        } else if (urlTab === 'Facturas') {
          setIsInvoiceDialogOpen(true);
        } else if (urlTab === 'Pagos') {
          setIsPrepaidDialogOpen(true);
        } else {
          // Default: create patient
          handleCreate();
        }
      },
    },
  });

  const filtersOptionList = [
    {
      value: 'allTime',
      label: t('UsersPage.filters.date.allTime'),
      group: t('UsersPage.filters.date.label'),
      isActive: datePreset === 'allTime',
      onSelect: () => handleDatePreset('allTime'),
    },
    {
      value: 'today',
      label: t('UsersPage.filters.date.today'),
      group: t('UsersPage.filters.date.label'),
      isActive: datePreset === 'today',
      onSelect: () => handleDatePreset('today'),
    },
    {
      value: 'week',
      label: t('UsersPage.filters.date.thisWeek'),
      group: t('UsersPage.filters.date.label'),
      isActive: datePreset === 'week',
      onSelect: () => handleDatePreset('week'),
    },
    {
      value: 'month',
      label: t('UsersPage.filters.date.thisMonth'),
      group: t('UsersPage.filters.date.label'),
      isActive: datePreset === 'month',
      onSelect: () => handleDatePreset('month'),
    },
    ...(canSearchDebtors ? [{
      value: 'debtors',
      label: t('UsersPage.filters.showOnlyDebtors'),
      group: 'Status',
      isActive: showDebtors,
      onSelect: () => setShowDebtors(!showDebtors),
    }] : []),
    {
      value: 'active',
      label: t('UsersPage.filters.showOnlyActive'),
      group: 'Status',
      isActive: showOnlyActive,
      onSelect: () => setShowOnlyActive(!showOnlyActive),
    }
  ];

  // Voz: «buscá a Juan», «abrí el segundo», «solo los deudores», «la historia clínica», «nueva
  // sesión», «hacele un presupuesto», «cobrale», «¿cuánto debe?». Ver src/lib/voice/commands/patients.ts.
  const clinical = (bump: () => void) => () => { setActiveTab('clinical'); setTimeout(bump, 0); };
  const voiceBridge: PatientsVoiceBridge = {
    loading: isRefreshing,
    rows: users.map((u: User) => ({ id: String(u.id), name: u.name ?? '', document: String(u.identity_document ?? ''), phone: String(u.phone_number ?? ''), email: String(u.email ?? '') })),
    total: userCount,
    search: (text) => { setPagination((prev) => ({ ...prev, pageIndex: 0 })); setColumnFilters([{ id: 'email', value: text }]); },
    select: (id) => { const u = users.find((x: User) => String(x.id) === id); if (u) handleRowSelectionChange([u]); },
    filters: { debtors: showDebtors, active: showOnlyActive, date: datePreset },
    setDebtors: canSearchDebtors ? (on) => setShowDebtors(on) : null,
    setActive: (on) => setShowOnlyActive(on),
    setDatePreset: (preset) => handleDatePreset(preset),
    clearFilters: handleClearFilters,
    refresh: () => { void loadUsers(); },
    create: canCreate ? () => { void handleCreate(); } : null,
    selected: selectedUser ? { id: String(selectedUser.id), name: selectedUser.name ?? '' } : null,
    getFacts: (patient, needs) => loadPatientFacts(patient, needs),
    tab: activeTab,
    setTab: (tab) => setActiveTab(tab),
    closeDetail: handleCloseDetails,
    actions: selectedUser ? {
      edit: canUpdate ? () => handleEdit(selectedUser) : null,
      appointment: canCreateAppointment ? () => { loadApptData(); setIsAppointmentDialogOpen(true); } : null,
      quote: () => setIsQuoteDialogOpen(true),
      invoice: () => setIsInvoiceDialogOpen(true),
      prepaid: () => setIsPrepaidDialogOpen(true),
      bill: canQuickBill ? () => openBillingWizard({ patientId: selectedUser.id, patientName: selectedUser.name }) : null,
      session: clinical(() => setCreateSessionTrigger((n) => n + 1)),
      aesthetic: clinical(() => setCreateAestheticTrigger((n) => n + 1)),
      perio: clinical(() => setCreatePerioTrigger((n) => n + 1)),
      odontogram: clinical(() => setCreateOdontogramTrigger((n) => n + 1)),
      document: clinical(() => setCreateDocumentTrigger((n) => n + 1)),
      instruction: clinical(() => setCreateMedicalInstructionTrigger((n) => n + 1)),
      prescription: clinical(() => setCreatePrescriptionTrigger((n) => n + 1)),
      printSummary: () => { void handlePrintFinancialSummary(); },
      discharge: canUpdate && !currentDischarge ? () => setIsDischargeDialogOpen(true) : null,
    } : { edit: null, appointment: null, quote: null, invoice: null, prepaid: null, bill: null, session: null, aesthetic: null, perio: null, odontogram: null, document: null, instruction: null, prescription: null, printSummary: null, discharge: null },
  };

  return (
    <>
      <PatientsVoice value={voiceBridge} />
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <TwoPanelLayout
          minLeftSize={15}
          isRightPanelOpen={!!selectedUser}
          onBack={handleCloseDetails}
          forceRightOnly={isRightExpanded}
          leftPanel={
            <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
              <CardHeader className="flex-none p-4">
                <div className="flex items-start gap-3">
                  <div className="header-icon-circle mt-0.5">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <CardTitle className="text-lg">{t('UsersPage.title')}</CardTitle>
                    <CardDescription className="text-xs">{t('UsersPage.description')}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-hidden flex flex-col min-h-0 p-4 bg-card">
                <UsersTableWithCards
                  columns={showDebtors ? debtorColumns : userColumns}
                  users={users}
                  selectedUser={selectedUser}
                  handleRowSelectionChange={handleRowSelectionChange}
                  handleCreate={canCreate ? handleCreate : undefined}
                  loadUsers={loadUsers}
                  isRefreshing={isRefreshing}
                  rowSelection={rowSelection}
                  setRowSelection={setRowSelection}
                  userCount={userCount}
                  pagination={pagination}
                  setPagination={setPagination}
                  columnFilters={columnFilters}
                  setColumnFilters={setColumnFilters}
                  filtersOptionList={filtersOptionList}
                  handleClearFilters={handleClearFilters}
                  t={t}
                />
              </CardContent>
            </Card>
          }
          rightPanel={
            selectedUser && (
              <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
                <PatientDetailHeader
                  user={selectedUser}
                  allergies={patientAllergies}
                  conditions={patientConditions}
                  dependantContactInfo={dependantContactInfo}
                  effectivePatientEmail={effectivePatientEmail}
                  effectivePatientPhone={effectivePatientPhone}
                  currentDischarge={currentDischarge}
                  onOpenAnamnesis={openClinicalAnamnesis}
                  actions={(
                    <TooltipProvider>
                      <PatientActionsMenu
                        isActive={!!selectedUser.is_active}
                        hasDischarge={!!currentDischarge}
                        hasEmail={!!effectivePatientEmail}
                        hasPhone={!!effectivePatientPhone}
                        isBusy={isSubmittingDischarge}
                        showActivate={canToggleStatus}
                        onCreateClinicalSession={canWriteClinical ? () => { openClinicalHistory(); setCreateSessionTrigger(n => n + 1); } : undefined}
                        onCreateOdontogram={canWriteClinical ? () => { openClinicalHistory(); setCreateOdontogramTrigger(n => n + 1); } : undefined}
                        onCreateAestheticSession={canCreateAesthetic ? () => { openClinicalHistory(); setCreateAestheticTrigger(n => n + 1); } : undefined}
                        onCreatePerioExam={canCreatePerio ? () => { openClinicalHistory(); setCreatePerioTrigger(n => n + 1); } : undefined}
                        onCreateMedicalInstruction={canWriteClinical ? () => { openClinicalMedicalInstructions(); setCreateMedicalInstructionTrigger(n => n + 1); } : undefined}
                        onCreatePrescription={canWriteClinical ? () => { openClinicalMedicalInstructions(); setCreatePrescriptionTrigger(n => n + 1); } : undefined}
                        onCreateDocument={canWriteClinical ? () => { openClinicalDocuments(); setCreateDocumentTrigger(n => n + 1); } : undefined}
                        onQuickBill={canQuickBill ? () => openBillingWizard({ patientId: selectedUser.id, patientName: selectedUser.name }) : undefined}
                        onCreateQuote={canCreateQuote ? () => setIsQuoteDialogOpen(true) : undefined}
                        onCreateInvoice={canCreateInvoice ? () => setIsInvoiceDialogOpen(true) : undefined}
                        onCreatePrepaid={canCreatePrepaid ? () => setIsPrepaidDialogOpen(true) : undefined}
                        onCreateAppointment={canManagePatientAppointments ? () => openInlineAppt(null) : undefined}
                        onEmail={() => setIsEmailDialogOpen(true)}
                        onWhatsApp={() => setIsWhatsAppDialogOpen(true)}
                        onSendWhatsAppTemplate={canSendWhatsAppTemplate ? () => setIsWhatsAppTemplateDialogOpen(true) : undefined}
                        onToggleDischarge={canUpdate ? (currentDischarge ? handleCancelDischarge : () => setIsDischargeDialogOpen(true)) : undefined}
                        onToggleActivate={() => handleToggleActivate(selectedUser)}
                        onPreferences={canViewInfoTab && canUpdate ? () => { setActiveTab('info'); setActiveInfoSubTab('preferences'); } : undefined}
                      />

                      {/* Expand/collapse button — always visible */}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                            onClick={() => setIsRightExpanded(v => !v)}
                          >
                            {isRightExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{isRightExpanded ? 'Restaurar' : 'Expandir'}</TooltipContent>
                      </Tooltip>

                      {/* Close button — always visible */}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button type="button" className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" onClick={handleCloseDetails}>
                            <X className="h-4 w-4" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{t('UsersPage.close')}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                />
                <CardContent className="flex-1 overflow-hidden flex flex-col min-h-0 p-4 pt-0">
                  {canViewDetail && selectedUser ? (
                    <>
                      <PatientDetailMainContent
                        activeTab={activeTab}
                        onActiveTabChange={setActiveTab}
                        activeClinicalSubTab={activeClinicalSubTab}
                        onClinicalSubTabChange={setActiveClinicalSubTab}
                        showDocuments={canViewHistory}
                        showNotes={canViewNotes}
                        showPreferences={canUpdate}
                        showInfo={canViewInfoTab}
                        showClinical={canViewClinicalTab}
                        showFinancial={canViewFinancialTab}
                        activeInfoSubTab={activeInfoSubTab}
                        onInfoSubTabChange={setActiveInfoSubTab}
                        infoContent={
                          <PatientInfoTab
                            userId={selectedUser.id}
                            user={selectedUser}
                            mutualSocieties={mutualSocieties}
                            showNotes={false}
                            onSaved={(updated) => {
                              setSelectedUser(updated)
                              loadUsers()
                            }}
                            onContactMoved={() => {
                              void refreshSelectedContact(selectedUser.id)
                              void loadUsers()
                            }}
                          />
                        }
                        notesContent={
                          <NotesTab
                            user={selectedUser}
                            onUpdate={handleUpdateNotes}
                          />
                        }
                        preferencesContent={
                          <UserPreferencesTab user={selectedUser} showFinanceView />
                        }
                        dependentsLabel={t(selectedUser.is_dependent ? 'UsersPage.tabs.responsible' : 'UsersPage.tabs.dependents')}
                        dependentsContent={
                          <PatientDependentsTab
                            patient={selectedUser}
                            responsible={selectedUser.is_dependent && (dependantContactInfo?.id || selectedUser.responsible_contact_id)
                              ? {
                                  id: dependantContactInfo?.id || selectedUser.responsible_contact_id || '',
                                  name: selectedUser.responsible_contact_name || dependantContactInfo?.name || '',
                                }
                              : null}
                            onDependentsChanged={loadUsers}
                          />
                        }
                        whatsappContent={canViewWhatsappConversation
                          ? <PatientWhatsappTab key={selectedUser.id} patientId={selectedUser.id} isDependent={!!selectedUser.is_dependent} />
                          : undefined}
                        anamnesisContent={
                          <AnamnesisViewer
                            userId={selectedUser.id}
                            readOnly={isClinicalReadOnly}
                            onClinicalDataChange={() => {
                              fetchPatientAllergies(selectedUser.id)
                              fetchPatientConditions(selectedUser.id)
                            }}
                          />
                        }
                        clinicalHistoryContent={
                          <ClinicHistoryViewer
                            userId={selectedUser.id}
                            userName={selectedUser.name}
                            readOnly={isClinicalReadOnly}
                            createSessionTrigger={createSessionTrigger}
                            createOdontogramTrigger={createOdontogramTrigger}
                            createAestheticTrigger={createAestheticTrigger}
                            onAestheticTriggerConsumed={() => setCreateAestheticTrigger(0)}
                            createPerioTrigger={createPerioTrigger}
                            onPerioTriggerConsumed={() => setCreatePerioTrigger(0)}
                            patientSex={selectedUser.sex}
                            sessionPrefill={sessionPrefill}
                            editSessionId={editSessionId}
                            refreshAppointmentsTrigger={apptRefreshTrigger}
                            onEditAppointment={canManagePatientAppointments ? (appt) => openInlineAppt(appt) : undefined}
                            onSessionCreated={async (sesionId, stepId) => {
                              if (stepId) {
                                try {
                                  await api.post(API_ROUTES.TREATMENT_PLANS.SEQUENCE_ADD_SESSION, { id: stepId, sesion_id: sesionId })
                                } catch (e) {
                                  console.error('Failed to link session to step', e)
                                }
                              }
                              setEditSessionId(null)
                            }}
                            onClinicalDataChange={() => {
                              fetchPatientAllergies(selectedUser.id)
                              fetchPatientConditions(selectedUser.id)
                              setSessionPrefill(null)
                            }}
                          />
                        }
                        labOrdersContent={hasPermission(LAB_ORDERS_PERMISSIONS.VIEW) ? (
                          <PatientLabOrdersTab patientId={selectedUser.id} patientName={selectedUser.name} readOnly={isClinicalReadOnly} />
                        ) : undefined}
                        treatmentPlansContent={
                          <UserTreatmentPlans
                            userId={selectedUser.id}
                            userName={selectedUser.name}
                            readOnly={isClinicalReadOnly}
                            onCreateAppointment={canCreateAppointment ? () => { loadApptData(); setIsAppointmentDialogOpen(true) } : undefined}
                            onViewAppointment={(appointmentId, scheduledDate, serviceId, serviceName) => handleViewApptFromPlan(appointmentId, scheduledDate, serviceId, serviceName)}
                            onViewSession={(sesionId) => {
                              setEditSessionId(sesionId)
                              setActiveTab('clinical')
                              setActiveClinicalSubTab('clinical-history')
                            }}
                            onContact={(ctx) => { setTreatmentContactCtx(ctx); setIsWhatsAppDialogOpen(true); }}
                          />
                        }
                        medicalInstructionsContent={
                          <PatientIndicationsTab
                            userId={selectedUser.id}
                            userName={selectedUser.name}
                            readOnly={isClinicalReadOnly}
                            createTrigger={createMedicalInstructionTrigger}
                            createPrescriptionTrigger={createPrescriptionTrigger}
                          />
                        }
                        documentsContent={<DocumentsViewer userId={selectedUser.id} userName={selectedUser.name} patientSex={selectedUser.sex} createTrigger={createDocumentTrigger} readOnly={isClinicalReadOnly} />}
                        ledgerContent={
                          <PatientFinanceSection
                            userId={selectedUser.id}
                            patientName={selectedUser.name}
                            patientEmail={selectedUser.email}
                            viewMode={financeView}
                            refreshQuotesTrigger={refreshQuotesTrigger}
                            refreshInvoicesTrigger={refreshInvoicesTrigger}
                            refreshPaymentsTrigger={refreshPaymentsTrigger}
                            onCreateQuote={() => setQuickTreatmentDialogMode('quote')}
                            onCreateTreatment={() => setQuickTreatmentDialogMode('invoice')}
                            onCreatePayment={() => setIsPrepaidDialogOpen(true)}
                            onPrintSummary={handlePrintFinancialSummary}
                            onViewStatement={() => openAccountStatement(selectedUser.id, selectedUser.name)}
                            onDataChange={() => loadUsers()}
                          />
                        }
                      />
                    </>
                  ) : (<></>)}
                </CardContent>
              </Card>
            )
          }
        />
      </div>

      <DuplicateContactDialog
        owners={duplicateWarning?.owners ?? null}
        onCancel={() => setDuplicateWarning(null)}
        onConfirm={() => {
          const pending = duplicateWarning;
          setDuplicateWarning(null);
          if (pending) void onSubmit(pending.data, true);
        }}
        onAdopt={canUpdate && !duplicateWarning?.data.is_dependent ? (ids) => {
          const pending = duplicateWarning;
          setDuplicateWarning(null);
          // Si otra ficha sigue compartiendo el teléfono, ya se la mostró: no se vuelve a preguntar.
          if (pending) void onSubmit(pending.data, true, ids);
        } : undefined}
      />
      <UniqueConflictDialog
        conflict={uniqueConflict}
        onClose={() => setUniqueConflict(null)}
        onAdopt={canUpdate && !uniqueConflict?.data.is_dependent ? (ids) => {
          const pending = uniqueConflict;
          setUniqueConflict(null);
          if (pending) void onSubmit(pending.data, false, ids);
        } : undefined}
      />

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent confirmOnClose isDirty={form.formState.isDirty}>
          <DialogHeader>
            <DialogTitle>{editingUser ? t('UsersPage.createDialog.editTitle') : t('UsersPage.createDialog.title')}</DialogTitle>
            <DialogDescription>{editingUser ? t('UsersPage.createDialog.editDescription') : t('UsersPage.createDialog.createDescription')}</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => onSubmit(data), onInvalidSubmit)} className="flex flex-col flex-1 overflow-hidden">
              <DialogBody className="space-y-4 px-6 py-4">
                {submissionError && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>{t('UsersPage.createDialog.validation.errorTitle')}</AlertTitle>
                    <AlertDescription>{submissionError}</AlertDescription>
                  </Alert>
                )}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.name')}</FormLabel>
                      <FormControl>
                        <Input placeholder={t('UsersPage.createDialog.namePlaceholder')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.email')}</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder={t('UsersPage.createDialog.emailPlaceholder')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.phone')}</FormLabel>
                      <FormControl>
                        <PhoneInput
                          {...field}
                          defaultCountry="UY"
                          onChange={field.onChange}
                          value={field.value}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="alternative_phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.landlinePhone')}</FormLabel>
                      <FormControl>
                        <PhoneInput
                          {...field}
                          defaultCountry="UY"
                          onChange={field.onChange}
                          value={field.value}
                        />
                      </FormControl>
                      <FormDescription>{t('UsersPage.createDialog.landlinePhoneHint')}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="identity_document_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.identity_document_type')}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {IDENTITY_DOCUMENT_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>
                              {t(`UsersPage.createDialog.identityDocumentTypes.${type}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="identity_document"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.identity_document')}</FormLabel>
                      <FormControl>
                        <Input placeholder={t('UsersPage.createDialog.identity_document_placeholder')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="birth_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.birth_date')}</FormLabel>
                      <FormControl>
                        <DatePickerInput
                          value={field.value}
                          onChange={field.onChange}
                          placeholder={t('UsersPage.createDialog.birth_date_placeholder')}
                          disabledDays={(date: Date) => date > new Date() || date < new Date('1900-01-01')}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.notes.title')}</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder={t('UsersPage.createDialog.notes.placeholder')}
                          className="resize-none"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sex"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.sex')}</FormLabel>
                      <Select onValueChange={(value) => field.onChange(value === 'none' ? null : value)} value={field.value || 'none'}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('UsersPage.createDialog.sex')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">{t('UsersPage.createDialog.sexNone')}</SelectItem>
                          <SelectItem value="male">{t('UsersPage.createDialog.sexMale')}</SelectItem>
                          <SelectItem value="female">{t('UsersPage.createDialog.sexFemale')}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="mutual_society_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.mutualSociety.select')}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ''}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('UsersPage.mutualSociety.select')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">{t('UsersPage.mutualSociety.none')}</SelectItem>
                          {mutualSocieties.map((ms) => (
                            <SelectItem key={ms.id} value={String(ms.id)}>
                              {ms.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="doctor_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('UsersPage.createDialog.doctor')}</FormLabel>
                      <FormControl>
                        <DoctorSelector
                          value={field.value || undefined}
                          selectedDoctorName={selectedDoctorDisplayName}
                          onValueChange={(doctorId, doctor) => {
                            field.onChange(doctorId || null);
                            setSelectedDoctorDisplayName(doctor?.name || '');
                          }}
                          placeholder={t('UsersPage.createDialog.searchDoctor')}
                          triggerText={t('UsersPage.createDialog.selectDoctor')}
                        />
                      </FormControl>
                      {field.value && (
                        <Button type="button" variant="ghost" size="sm" className="h-auto px-2 py-1 text-xs" onClick={() => { field.onChange(null); setSelectedDoctorDisplayName(''); }}>
                          {t('UsersPage.createDialog.clearDoctor')}
                        </Button>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="is_dependent"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <FormLabel>{t('UsersPage.createDialog.isDependent')}</FormLabel>
                    </FormItem>
                  )}
                />
                {isDependent ? (
                  <ResponsibleContactField
                    form={form}
                    currentUserId={editingUser?.id}
                    initialDisplayName={selectedGuardianDisplayName}
                    onDisplayNameChange={setSelectedGuardianDisplayName}
                    onContactMoved={() => void loadUsers()}
                  />
                ) : null}
                <FormField
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <FormLabel>{t('UsersPage.createDialog.isActive')}</FormLabel>
                    </FormItem>
                  )}
                />
              </DialogBody>
              <DialogFooter>
                <Button type="submit">{editingUser ? t('UsersPage.createDialog.editSave') : t('UsersPage.createDialog.save')}</Button>
                <DialogCancelButton>{t('UsersPage.createDialog.cancel')}</DialogCancelButton>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isDischargeDialogOpen} onOpenChange={setIsDischargeDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t('ClinicHistoryPage.discharge.dialogTitle')}</DialogTitle>
            <DialogDescription>
              {t('ClinicHistoryPage.discharge.dialogDescription')}
            </DialogDescription>
          </DialogHeader>
          <DialogBody data-help-id="patients.section.discharge" className="space-y-6 px-6 py-4">
            <div data-help-id="patients.field.discharge-options" className="space-y-3">
              <Label className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                {t('ClinicHistoryPage.discharge.optionsLabel')}
              </Label>
              <div className="flex flex-wrap gap-2">
                {([1, 3, 6, 12] as const).map((months) => (
                  <Button
                    key={months}
                    data-help-id={`patients.btn.discharge-${months}m`}
                    variant={dischargePreset === months ? 'default' : 'secondary'}
                    size="sm"
                    className="rounded-full"
                    onClick={() => {
                      setDischargeDate(format(addMonths(new Date(), months), 'yyyy-MM-dd'));
                      setDischargePreset(months);
                    }}
                  >
                    {months === 1
                      ? t('ClinicHistoryPage.discharge.option1Month')
                      : months === 3
                      ? t('ClinicHistoryPage.discharge.option3Months')
                      : months === 6
                      ? t('ClinicHistoryPage.discharge.option6Months')
                      : t('ClinicHistoryPage.discharge.option1Year')}
                  </Button>
                ))}
              </div>
            </div>

            <div data-help-id="patients.field.discharge-date" className="space-y-3 pt-2">
              <Label className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                {t('ClinicHistoryPage.discharge.dateLabel')}
              </Label>
              <DatePickerInput
                value={dischargeDate}
                onChange={(value) => { setDischargeDate(value); setDischargePreset(null); }}
                placeholder={t('ClinicHistoryPage.discharge.datePlaceholder')}
                disabledDays={(date: Date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
              />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button
              data-help-id="patients.btn.discharge-save"
              className="px-8"
              onClick={handleSaveDischarge}
              disabled={!dischargeDate || isSubmittingDischarge}
            >
              {isSubmittingDischarge ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {t('ClinicHistoryPage.discharge.saveButton')}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setIsDischargeDialogOpen(false);
                setDischargeDate('');
                setDischargePreset(null);
              }}
            >
              {t('ClinicHistoryPage.discharge.cancelButton')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {selectedUser && (
        <PrepaidFormDialog
          open={isPrepaidDialogOpen}
          onOpenChange={setIsPrepaidDialogOpen}
          initialUser={selectedUser}
          onSaveSuccess={() => {
            setIsPrepaidDialogOpen(false);
            setActiveTab('financial');
            setRefreshPaymentsTrigger(t => t + 1);
            loadUsers();
          }}
        />
      )}

      {selectedUser && (
        <InvoiceFormDialog
          isOpen={isInvoiceDialogOpen}
          onOpenChange={setIsInvoiceDialogOpen}
          isSales={true}
          initialUser={selectedUser}
          onInvoiceCreated={() => {
            setIsInvoiceDialogOpen(false);
            setActiveTab('financial');
            setRefreshInvoicesTrigger(t => t + 1);
            loadUsers();
          }}
        />
      )}

      {selectedUser && (
        <QuoteFormDialog
          open={isQuoteDialogOpen}
          onOpenChange={setIsQuoteDialogOpen}
          initialData={{ user: selectedUser }}
          onSaveSuccess={() => {
            setIsQuoteDialogOpen(false);
            setActiveTab('financial');
            setRefreshQuotesTrigger(t => t + 1);
            loadUsers();
          }}
        />
      )}

      {selectedUser && quickTreatmentDialogMode && (
        <QuickTreatmentDialog
          open={!!quickTreatmentDialogMode}
          onOpenChange={(open) => { if (!open) setQuickTreatmentDialogMode(null); }}
          mode={quickTreatmentDialogMode}
          patient={selectedUser}
          onSaveSuccess={() => {
            setActiveTab('financial');
            if (quickTreatmentDialogMode === 'quote') {
              setRefreshQuotesTrigger(t => t + 1);
            } else {
              setRefreshInvoicesTrigger(t => t + 1);
            }
            loadUsers();
          }}
        />
      )}

      {selectedUser && inlineAppt && (
        <InlineAppointmentDraftHost
          open
          appointment={inlineAppt.appointment}
          patient={selectedUser}
          calendars={apptCalendars}
          doctors={apptDoctors}
          checkAvailability={checkCalendarAvailability}
          onOpenChange={(open) => { if (!open) setInlineAppt(null); }}
          onSaved={() => {
            setInlineAppt(null);
            setApptRefreshTrigger((n) => n + 1);
            loadUsers();
          }}
        />
      )}

      {selectedUser && (
        <AppointmentFormDialog
          open={isAppointmentDialogOpen}
          onOpenChange={(open) => {
            setIsAppointmentDialogOpen(open);
            if (!open) setEditingAppointmentForPlan(null);
          }}
          editingAppointment={editingAppointmentForPlan}
          initialData={editingAppointmentForPlan ? undefined : { user: selectedUser }}
          readOnlyFields={{ user: true }}
          calendars={apptCalendars}
          doctors={apptDoctors}
          doctorServiceMap={apptDoctorServiceMap}
          checkCalendarAvailability={checkCalendarAvailability}
          checkDoctorAvailability={checkDoctorAvailability}
          onSaveSuccess={() => {
            setIsAppointmentDialogOpen(false);
            setEditingAppointmentForPlan(null);
            loadUsers();
          }}
        />
      )}

      {selectedUser && (
        <EmailComposerDialog
          open={isEmailDialogOpen}
          onOpenChange={setIsEmailDialogOpen}
          to={effectivePatientEmail || ''}
          userId={selectedUser.id}
          recipientName={selectedUser.name}
        />
      )}

      {selectedUser && (
        <WhatsAppComposerDialog
          open={isWhatsAppDialogOpen}
          onOpenChange={(v) => { setIsWhatsAppDialogOpen(v); if (!v) setTreatmentContactCtx(null); }}
          phone={effectivePatientPhone || ''}
          recipientName={selectedUser.name}
          treatmentContext={treatmentContactCtx ?? undefined}
        />
      )}

      {selectedUser && (
        <WhatsAppTemplateSendDialog
          open={isWhatsAppTemplateDialogOpen}
          onOpenChange={setIsWhatsAppTemplateDialogOpen}
          patientId={selectedUser.id}
          patientName={selectedUser.name}
          patientPhone={effectivePatientPhone || ''}
        />
      )}
    </>
  );
}
