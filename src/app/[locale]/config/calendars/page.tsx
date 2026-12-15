'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { Dialog, DialogBody, DialogCancelButton, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { TwoPanelLayout } from '@/components/layout/two-panel-layout';
import { VerticalTabStrip } from '@/components/ui/vertical-tab-strip';
import { CalendarAccessTab } from '@/components/calendar/calendar-access-tab';
import { API_ROUTES } from '@/constants/routes';
import { BUSINESS_CONFIG_PERMISSIONS } from '@/constants/permissions';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useDataLoader } from '@/hooks/use-data-loader';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { getErrorMessage } from '@/lib/error-utils';
import { Calendar as CalendarType, Sede } from '@/lib/types';
import { api, isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { ColumnDef, RowSelectionState } from '@tanstack/react-table';
import { AlertTriangle, Calendar, Check, ChevronsUpDown, Info, Pencil, Trash2, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const calendarFormSchema = (t: (key: string) => string) => z.object({
    id: z.string().optional(),
    name: z.string().min(1, t('nameRequired')),
    google_calendar_id: z.union([z.literal(''), z.string().email(t('emailInvalid'))]).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, t('colorInvalid')).optional(),
    is_active: z.boolean().default(true),
    sede_id: z.string().min(1, t('sedeRequired')),
});

type CalendarFormValues = z.infer<ReturnType<typeof calendarFormSchema>>;

async function getCalendars(signal?: AbortSignal): Promise<CalendarType[]> {
    const data = await api.get(API_ROUTES.CALENDARS, undefined, undefined, { signal });
    const calendarsData = Array.isArray(data) ? data : (data?.calendars || data?.data || data?.result || []);
    return calendarsData.map((apiCalendar: any) => ({
        id: String(apiCalendar.id),
        name: apiCalendar.name,
        google_calendar_id: apiCalendar.google_calendar_id,
        is_active: apiCalendar.is_active,
        color: apiCalendar.color,
        sede_id: apiCalendar.sede_id ? String(apiCalendar.sede_id) : undefined,
        sede_name: apiCalendar.sede_name || undefined,
    }));
}

async function getActiveSedes(signal?: AbortSignal): Promise<Sede[]> {
    const data = await api.get(API_ROUTES.SEDES, { page: '1', limit: '200' }, undefined, { signal });
    const raw = Array.isArray(data) ? data : (data?.sedes || data?.data || []);
    return raw.filter((s: any) => s.is_active !== false).map((s: any) => ({
        id: String(s.id), clinic_id: String(s.clinic_id), name: s.name || '',
        is_active: s.is_active !== undefined ? s.is_active : true,
    }));
}

async function upsertCalendar(calendarData: CalendarFormValues) {
    const payload: any = {
        name: calendarData.name,
        google_calendar_id: calendarData.google_calendar_id || null,
        color: calendarData.color || null,
        is_active: calendarData.is_active,
        sede_id: calendarData.sede_id ? Number(calendarData.sede_id) : null,
    };
    if (calendarData.id) payload.id = Number(calendarData.id);
    const responseData = await api.post(API_ROUTES.CALENDARS_UPSERT, payload, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    const backendError = getBackendErrorMessage(responseData, 'Failed to save calendar');
    if (backendError) {
        throw new Error(backendError);
    }
    return responseData;
}

async function deleteCalendar(id: string) {
    const responseData = await api.delete(API_ROUTES.CALENDARS_DELETE, { id }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    const backendError = getBackendErrorMessage(responseData, 'Failed to delete calendar');
    if (backendError) {
        throw new Error(backendError);
    }
    return responseData;
}

function getStringValue(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value : null;
}

function getBackendErrorMessage(responseData: unknown, fallbackMessage: string): string | null {
    if (!responseData) return null;

    if (Array.isArray(responseData)) {
        for (const item of responseData) {
            const message = getBackendErrorMessage(item, fallbackMessage);
            if (message) return message;
        }
        return null;
    }

    if (typeof responseData !== 'object') return null;

    const data = responseData as Record<string, unknown>;
    const code = typeof data.code === 'number' ? data.code : Number(data.code);
    const hasErrorStatus = Number.isFinite(code) && code >= 400;
    const hasErrorField = data.error !== undefined && data.error !== null && data.error !== false;
    const nestedErrorMessage = hasErrorField ? getBackendErrorMessage(data.error, fallbackMessage) : null;
    const message = getStringValue(data.message) ?? getStringValue(data.error) ?? nestedErrorMessage;
    const status = getStringValue(data.status)?.toLowerCase();

    if (hasErrorStatus || status === 'error' || hasErrorField) {
        return message ?? fallbackMessage;
    }

    return null;
}

export default function CalendarsPage() {
    const t = useTranslations('CalendarsPage');
    const tNav = useTranslations('Navigation');
    const tValidation = useTranslations('CalendarsPage.validation');
    const tGeneral = useTranslations('General');
    const tTabs = useTranslations('CalendarsPage.tabs');
    const tCommon = useTranslations('Common');
    const { toast } = useToast();
    const { hasPermission } = usePermissions();
    const canManageAccess = hasPermission(BUSINESS_CONFIG_PERMISSIONS.CALENDARS_MANAGE_USERS);
    const isNarrow = useViewportNarrow();
    const [activeTab, setActiveTab] = React.useState<'details' | 'access'>('details');

    const { data: calendars, isLoading, isRefreshing, error: loadError, reload: loadCalendars } = useDataLoader(getCalendars, [] as CalendarType[]);
    const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
    const [selectedCalendar, setSelectedCalendar] = React.useState<CalendarType | null>(null);
    const [isEditing, setIsEditing] = React.useState(false);
    const [submissionError, setSubmissionError] = React.useState<string | null>(null);
    const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [deletingCalendar, setDeletingCalendar] = React.useState<CalendarType | null>(null);

    // Sede is required: if its list fails to load, say so in the picker instead of showing an empty list.
    const { data: sedes, error: sedesError } = useDataLoader(getActiveSedes, [] as Sede[]);
    const [isSedeOpen, setIsSedeOpen] = React.useState(false);

    const onInvalidSubmit = useInvalidSubmitToast();
    const form = useForm<CalendarFormValues>({
        resolver: zodResolver(calendarFormSchema(tValidation)),
        defaultValues: { name: '', google_calendar_id: '', color: '#ffffff', is_active: true, sede_id: '' },
    });

    const handleRowSelection = (rows: CalendarType[]) => {
        const calendar = rows[0] ?? null;
        // Don't drop an in-flight save or unsaved edits by clicking another row.
        if (save.isPending || (isEditing && form.formState.isDirty && !window.confirm(tCommon('unsavedChangesConfirm')))) {
            setRowSelection(selectedCalendar ? { [selectedCalendar.id]: true } : {});
            return;
        }
        setSelectedCalendar(calendar);
        setActiveTab('details');
        setSubmissionError(null);
        if (calendar) {
            setIsEditing(false);
            form.reset({ ...calendar, google_calendar_id: calendar.google_calendar_id || '', color: calendar.color || '#ffffff', sede_id: calendar.sede_id || '' });
        }
    };

    const handleCreate = () => {
        setSelectedCalendar(null);
        setRowSelection({});
        setIsEditing(true);
        setSubmissionError(null);
        form.reset({ name: '', google_calendar_id: '', color: '#ffffff', is_active: true, sede_id: '' });
        setIsCreateDialogOpen(true);
    };

    const handleClose = () => {
        setSelectedCalendar(null);
        setRowSelection({});
        setIsEditing(false);
    };

    const handleBack = () => {
        if (save.isPending) return;
        if (isEditing && form.formState.isDirty && !window.confirm(tCommon('unsavedChangesConfirm'))) return;
        if (isEditing && selectedCalendar) {
            setIsEditing(false);
            form.reset({ ...selectedCalendar, color: selectedCalendar.color || '#ffffff', sede_id: selectedCalendar.sede_id || '' });
        } else {
            handleClose();
        }
    };

    const save = useAsyncAction(
        async (values: CalendarFormValues) => {
            setSubmissionError(null);
            await upsertCalendar(values);
            return values;
        },
        {
            onSuccess: async (values) => {
                toast({
                    title: values.id ? t('toast.editSuccessTitle') : t('toast.createSuccessTitle'),
                    description: t('toast.successDescription', { name: values.name }),
                });
                const fresh = await loadCalendars();
                setIsEditing(false);
                if (!values.id) {
                    setIsCreateDialogOpen(false);
                    handleClose();
                    return;
                }
                const updated = fresh?.find((c) => c.id === values.id);
                if (updated) {
                    setSelectedCalendar(updated);
                    form.reset({ ...updated, google_calendar_id: updated.google_calendar_id || '', color: updated.color || '#ffffff', sede_id: updated.sede_id || '' });
                }
            },
            onError: (error) => {
                if (isTimeoutError(error)) {
                    // The calendar may have been saved anyway: refresh so the user can check before retrying.
                    setSubmissionError(tCommon('timeoutError'));
                    loadCalendars();
                    return;
                }
                setSubmissionError(getErrorMessage(error) || t('toast.genericError'));
            },
            showErrorToast: false,
        }
    );

    const remove = useAsyncAction(
        async (calendar: CalendarType) => {
            await deleteCalendar(calendar.id);
            return calendar;
        },
        {
            onSuccess: async (calendar) => {
                toast({ title: t('toast.deleteSuccessTitle'), description: t('toast.deleteSuccessDescription', { name: calendar.name }) });
                setIsDeleteDialogOpen(false);
                setDeletingCalendar(null);
                handleClose();
                await loadCalendars();
            },
            onError: (error) => { if (isTimeoutError(error)) loadCalendars(); },
            errorTitle: t('toast.deleteErrorDescription'),
        }
    );

    const columns: ColumnDef<CalendarType>[] = [
        { accessorKey: 'name', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.name')} /> },
        {
            accessorKey: 'color',
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.color')} />,
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded border border-border" style={{ backgroundColor: row.original.color || '#ffffff' }} />
                </div>
            ),
        },
        {
            accessorKey: 'is_active',
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.active')} />,
            cell: ({ row }) => <Badge variant={row.original.is_active ? 'success' : 'outline'} className="text-[10px]">{row.original.is_active ? 'Activo' : 'Inactivo'}</Badge>,
        },
    ];

    const isRightOpen = !!selectedCalendar;

    const leftPanel = (
        <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader className="flex-none p-4">
                <div className="flex items-start gap-3">
                    <div className="header-icon-circle mt-0.5"><Calendar className="h-5 w-5" /></div>
                    <div>
                        <CardTitle className="text-lg">{tNav('Calendars')}</CardTitle>
                        <CardDescription className="text-xs">{t('description')}</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0 overflow-hidden p-4 bg-card">
                <DataTable
                    columns={columns}
                    data={calendars}
                    filterColumnId="name"
                    filterPlaceholder={t('filterPlaceholder')}
                    onCreate={handleCreate}
                    onRefresh={loadCalendars}
                    isRefreshing={isRefreshing}
                    isLoading={isLoading}
                    loadError={loadError}
                    enableSingleRowSelection
                    rowSelection={rowSelection}
                    setRowSelection={setRowSelection}
                    onRowSelectionChange={handleRowSelection}
                    isNarrow={isNarrow || !!selectedCalendar}
                    renderCard={(row: CalendarType, _isSelected: boolean) => (
                        <DataCard isSelected={_isSelected}
                            title={row.name}
                            subtitle={row.google_calendar_id}
                            accentColor={row.color || undefined}
                            badge={<Badge variant={row.is_active ? 'success' : 'outline'} className="text-[10px]">{row.is_active ? 'Activo' : 'Inactivo'}</Badge>}
                            showArrow
                        />
                    )}
                />
            </CardContent>
        </Card>
    );

    const rightPanel = (
        <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader data-help-id="config.calendars.section.detail" className="flex-none p-4 pb-2 space-y-0">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="header-icon-circle flex-none">
                            {selectedCalendar?.color ? (
                                <div className="h-5 w-5 rounded-full border border-border" style={{ backgroundColor: selectedCalendar.color }} />
                            ) : (
                                <Calendar className="h-5 w-5" />
                            )}
                        </div>
                        <CardTitle className="text-base lg:text-lg truncate">
                            {isEditing && !selectedCalendar ? t('dialog.createTitle') : (selectedCalendar?.name ?? '')}
                        </CardTitle>
                    </div>
                    <div className="flex items-center gap-1 ml-2 flex-none">
                        {selectedCalendar && !isEditing && activeTab === 'details' && (
                            <Button data-help-id="config.calendars.btn.edit" variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setIsEditing(true)}>
                                <Pencil className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">{t('dialog.edit')}</span>
                            </Button>
                        )}
                        {selectedCalendar && !isEditing && activeTab === 'details' && (
                            <Button data-help-id="config.calendars.btn.delete" variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('deleteDialog.delete')} onClick={() => { setDeletingCalendar(selectedCalendar); setIsDeleteDialogOpen(true); }}>
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </div>
                {selectedCalendar && !isEditing && activeTab === 'details' && (
                    <div className="ml-10 mt-1">
                        <Badge variant={selectedCalendar.is_active ? 'success' : 'outline'} className="text-[10px]">
                            {selectedCalendar.is_active ? 'Activo' : 'Inactivo'}
                        </Badge>
                    </div>
                )}
            </CardHeader>
            <Separator />
            {selectedCalendar && !isEditing && (
                <VerticalTabStrip
                    tabs={[
                        { id: 'details', icon: Info, label: tTabs('details') },
                        { id: 'access', icon: Users, label: tTabs('access') },
                    ]}
                    activeTabId={activeTab}
                    onTabClick={(tab) => setActiveTab(tab.id as 'details' | 'access')}
                />
            )}
            <CardContent className="flex-1 overflow-auto p-4">
                {selectedCalendar && activeTab === 'access' ? (
                    <CalendarAccessTab calendarId={selectedCalendar.id} canManage={canManageAccess} />
                ) : (
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(save.run, onInvalidSubmit)} className="space-y-4">
                        {submissionError && (
                            <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                                <AlertDescription>{submissionError}</AlertDescription>
                            </Alert>
                        )}
                        <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('dialog.name')}</FormLabel>
                                <FormControl><Input {...field} disabled={!isEditing || save.isPending} placeholder={t('dialog.namePlaceholder')} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="google_calendar_id" render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('dialog.googleCalendarId')}</FormLabel>
                                <FormControl><Input type="email" {...field} disabled={!isEditing || save.isPending} placeholder={t('dialog.googleCalendarIdPlaceholder')} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="color" render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('dialog.color')}</FormLabel>
                                <FormControl>
                                    <div className="flex items-center gap-2">
                                        <Input type="color" className="p-1 h-10 w-14" {...field} disabled={!isEditing || save.isPending} />
                                        <Input placeholder="#FFFFFF" {...field} disabled={!isEditing || save.isPending} />
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="sede_id" render={({ field, fieldState }) => (
                            <FormItem>
                                <FormLabel>
                                    {t('dialog.sede')} <span className="text-destructive">*</span>
                                </FormLabel>
                                <Popover open={isSedeOpen} onOpenChange={setIsSedeOpen}>
                                    <PopoverTrigger asChild>
                                        <FormControl>
                                            <Button
                                                variant="outline"
                                                role="combobox"
                                                aria-required="true"
                                                aria-invalid={!!fieldState.error}
                                                disabled={!isEditing || save.isPending}
                                                className={cn(
                                                    'w-full justify-between font-normal',
                                                    !field.value && 'text-muted-foreground',
                                                    fieldState.error && 'border-destructive focus-visible:ring-destructive'
                                                )}
                                            >
                                                {field.value ? (sedes.find(s => s.id === field.value)?.name ?? t('dialog.selectSede')) : t('dialog.selectSede')}
                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </FormControl>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                                        <Command>
                                            <CommandInput placeholder={t('dialog.searchSede')} />
                                            <CommandList>
                                                <CommandEmpty>{sedesError ? tCommon('loadError') : tGeneral('noResults')}</CommandEmpty>
                                                <CommandGroup>
                                                    {sedes.map(sede => (
                                                        <CommandItem key={sede.id} value={sede.name} onSelect={() => { field.onChange(sede.id); setIsSedeOpen(false); }}>
                                                            <Check className={cn('mr-2 h-4 w-4', field.value === sede.id ? 'opacity-100' : 'opacity-0')} />
                                                            {sede.name}
                                                        </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                            </CommandList>
                                        </Command>
                                    </PopoverContent>
                                </Popover>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="is_active" render={({ field }) => (
                            <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-lg border p-3">
                                <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} disabled={!isEditing || save.isPending} /></FormControl>
                                <FormLabel className="font-normal">{t('dialog.active')}</FormLabel>
                            </FormItem>
                        )} />
                        {isEditing && (
                            <div className="flex gap-2 pt-2">
                                <Button type="button" variant="outline" onClick={() => { setIsEditing(false); setSubmissionError(null); if (selectedCalendar) form.reset({ ...selectedCalendar, google_calendar_id: selectedCalendar.google_calendar_id || '', color: selectedCalendar.color || '#ffffff', sede_id: selectedCalendar.sede_id || '' }); else handleClose(); }} disabled={save.isPending}>
                                    {t('dialog.cancel')}
                                </Button>
                                <Button type="submit" loading={save.isPending}>
                                    {selectedCalendar ? t('dialog.save') : t('dialog.create')}
                                </Button>
                            </div>
                        )}
                    </form>
                </Form>
                )}
            </CardContent>
        </Card>
    );

    return (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <TwoPanelLayout
                leftPanel={leftPanel}
                rightPanel={rightPanel}
                isRightPanelOpen={isRightOpen}
                onBack={handleBack}
                leftPanelDefaultSize={40}
                rightPanelDefaultSize={60}
            />
            <ConfirmActionDialog
                open={isDeleteDialogOpen}
                onOpenChange={setIsDeleteDialogOpen}
                title={t('deleteDialog.title')}
                description={t('deleteDialog.description', { name: deletingCalendar?.name ?? '' })}
                cancelLabel={t('deleteDialog.cancel')}
                confirmLabel={t('deleteDialog.delete')}
                onConfirm={() => { if (deletingCalendar) remove.run(deletingCalendar); }}
                isPending={remove.isPending}
            />
            <Dialog
                open={isCreateDialogOpen}
                onOpenChange={(open) => {
                    if (!open && save.isPending) return;
                    setIsCreateDialogOpen(open);
                    if (!open) {
                        setIsEditing(false);
                        setSubmissionError(null);
                        form.reset({ name: '', google_calendar_id: '', color: '#ffffff', is_active: true, sede_id: '' });
                    }
                }}
            >
                <DialogContent maxWidth="lg" confirmOnClose isDirty={form.formState.isDirty && !save.isPending}>
                    <DialogHeader>
                        <DialogTitle>{t('dialog.createTitle')}</DialogTitle>
                    </DialogHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(save.run, onInvalidSubmit)} className="flex flex-col min-h-0">
                            <DialogBody className="space-y-4 px-6 py-4">
                                {/* Native fieldset disables every control while the request is in flight */}
                                <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
                                {submissionError && (
                                    <Alert variant="destructive">
                                        <AlertTriangle className="h-4 w-4" />
                                        <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                                        <AlertDescription>{submissionError}</AlertDescription>
                                    </Alert>
                                )}
                                <FormField control={form.control} name="name" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('dialog.name')}</FormLabel>
                                        <FormControl><Input {...field} placeholder={t('dialog.namePlaceholder')} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="google_calendar_id" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('dialog.googleCalendarId')}</FormLabel>
                                        <FormControl><Input type="email" {...field} placeholder={t('dialog.googleCalendarIdPlaceholder')} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="color" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('dialog.color')}</FormLabel>
                                        <FormControl>
                                            <div className="flex items-center gap-2">
                                                <Input type="color" className="p-1 h-10 w-14" {...field} />
                                                <Input placeholder="#FFFFFF" {...field} />
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="sede_id" render={({ field, fieldState }) => (
                                    <FormItem>
                                        <FormLabel>
                                            {t('dialog.sede')} <span className="text-destructive">*</span>
                                        </FormLabel>
                                        <Popover open={isSedeOpen} onOpenChange={setIsSedeOpen}>
                                            <PopoverTrigger asChild>
                                                <FormControl>
                                                    <Button
                                                        variant="outline"
                                                        role="combobox"
                                                        aria-required="true"
                                                        aria-invalid={!!fieldState.error}
                                                        className={cn(
                                                            'w-full justify-between font-normal',
                                                            !field.value && 'text-muted-foreground',
                                                            fieldState.error && 'border-destructive focus-visible:ring-destructive'
                                                        )}
                                                    >
                                                        {field.value ? (sedes.find(s => s.id === field.value)?.name ?? t('dialog.selectSede')) : t('dialog.selectSede')}
                                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                    </Button>
                                                </FormControl>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                                                <Command>
                                                    <CommandInput placeholder={t('dialog.searchSede')} />
                                                    <CommandList>
                                                        <CommandEmpty>{sedesError ? tCommon('loadError') : tGeneral('noResults')}</CommandEmpty>
                                                        <CommandGroup>
                                                            {sedes.map(sede => (
                                                                <CommandItem key={sede.id} value={sede.name} onSelect={() => { field.onChange(sede.id); setIsSedeOpen(false); }}>
                                                                    <Check className={cn('mr-2 h-4 w-4', field.value === sede.id ? 'opacity-100' : 'opacity-0')} />
                                                                    {sede.name}
                                                                </CommandItem>
                                                            ))}
                                                        </CommandGroup>
                                                    </CommandList>
                                                </Command>
                                            </PopoverContent>
                                        </Popover>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="is_active" render={({ field }) => (
                                    <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-lg border p-3">
                                        <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                                        <FormLabel className="font-normal">{t('dialog.active')}</FormLabel>
                                    </FormItem>
                                )} />
                                </fieldset>
                            </DialogBody>
                            <DialogFooter>
                                <DialogCancelButton disabled={save.isPending}>
                                    {t('dialog.cancel')}
                                </DialogCancelButton>
                                <Button type="submit" loading={save.isPending}>
                                    {t('dialog.create')}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
