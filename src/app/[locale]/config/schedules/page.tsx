'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { Dialog, DialogBody, DialogCancelButton, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { TwoPanelLayout } from '@/components/layout/two-panel-layout';
import { WeekdayToggleGroup } from '@/components/schedules/day-pickers';
import { SedeMultiSelector } from '@/components/ui/sede-multi-selector';
import { BUSINESS_CONFIG_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useDataLoader } from '@/hooks/use-data-loader';
import { useToast } from '@/hooks/use-toast';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { getErrorMessage } from '@/lib/error-utils';
import { ClinicSchedule, Sede } from '@/lib/types';
import api, { isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { ColumnDef, RowSelectionState } from '@tanstack/react-table';
import { AlertTriangle, Building2, CalendarClock, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

const scheduleFormSchema = (t: (key: string) => string) => z.object({
    id: z.string().optional(),
    /** Edición: el día de esa fila (0=domingo..6=sábado). */
    day_of_week: z.string().optional(),
    /** Alta: todos los días que comparten el rango; se crea una fila por día. */
    days_of_week: z.array(z.number().int().min(0).max(6)).default([]),
    start_time: z.string().min(1, t('startRequired')),
    end_time: z.string().min(1, t('endRequired')),
    /** Edición: la sede de esa fila. */
    sede_id: z.string().optional(),
    /** Alta: sedes que comparten el horario; se crea una fila por sede y día. */
    sede_ids: z.array(z.string()).default([]),
}).refine(data => !!data.id || data.sede_ids.length > 0, {
    message: t('sedesRequired'),
    path: ['sede_ids'],
}).refine(data => (data.id ? !!data.day_of_week : data.days_of_week.length > 0), {
    message: t('dayRequired'),
    path: ['days_of_week'],
}).refine(data => !data.id || !!data.day_of_week, {
    message: t('dayRequired'),
    path: ['day_of_week'],
});

const EMPTY_SCHEDULE_FORM = { day_of_week: '', days_of_week: [] as number[], start_time: '', end_time: '', sede_id: '', sede_ids: [] as string[] };

type ScheduleFormValues = z.infer<ReturnType<typeof scheduleFormSchema>>;

async function getSedes(signal?: AbortSignal): Promise<Sede[]> {
    const data = await api.get(API_ROUTES.SEDES, { page: '1', limit: '200' }, undefined, { signal });
    const raw = Array.isArray(data) ? data : (data?.sedes || data?.data || []);
    return raw.map((s: any) => ({
        id: String(s.id),
        clinic_id: String(s.clinic_id),
        name: s.name || '',
        is_active: s.is_active !== undefined ? s.is_active : true,
    }));
}

async function getSchedules(sedeId?: string, signal?: AbortSignal): Promise<ClinicSchedule[]> {
    const params: Record<string, string> = {};
    if (sedeId) params.sede_id = sedeId;
    const data = await api.get(API_ROUTES.CLINIC_SCHEDULES, params, undefined, { signal });
    const schedulesData = Array.isArray(data) ? data : (data?.schedules || data?.data || data?.result || []);
    return schedulesData.map((apiSchedule: any) => ({
        id: String(apiSchedule.id),
        day_of_week: apiSchedule.day_of_week,
        start_time: apiSchedule.start_time,
        end_time: apiSchedule.end_time,
        sede_id: apiSchedule.sede_id ? String(apiSchedule.sede_id) : undefined,
    }));
}

async function upsertSchedule(scheduleData: ScheduleFormValues) {
    const { sede_ids: sedeIds, ...values } = scheduleData;
    const payload: any = {
        ...values,
        // Alta: una fila por sede y día elegidos (clinicschedules/upsert); edición: la fila misma.
        day_of_week: scheduleData.id ? Number(scheduleData.day_of_week) : null,
        days_of_week: scheduleData.id ? null : scheduleData.days_of_week,
        sede_id: Number(scheduleData.id ? scheduleData.sede_id : sedeIds[0]),
        sede_ids: scheduleData.id ? null : sedeIds.map(Number),
    };
    const responseData = await api.post(API_ROUTES.CLINIC_SCHEDULES_UPSERT, payload, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    if (Array.isArray(responseData) && responseData[0]?.code >= 400) {
        throw new Error(responseData[0]?.message || 'Failed to save schedule');
    }
    return responseData;
}

async function deleteSchedule(id: string) {
    const responseData = await api.delete(API_ROUTES.CLINIC_SCHEDULES_DELETE, { id }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    if (Array.isArray(responseData) && responseData[0]?.code >= 400) {
        throw new Error(responseData[0]?.message || 'Failed to delete schedule');
    }
    return responseData;
}

export default function SchedulesPage() {
    const t = useTranslations('SchedulesPage');
    const tValidation = useTranslations('SchedulesPage.validation');
    const tCommon = useTranslations('Common');
    const { toast } = useToast();
    const isNarrow = useViewportNarrow();
    const { hasPermission } = usePermissions();

    const canCreate = hasPermission(BUSINESS_CONFIG_PERMISSIONS.SCHEDULES_CREATE);
    const canUpdate = hasPermission(BUSINESS_CONFIG_PERMISSIONS.SCHEDULES_UPDATE);
    const canDelete = hasPermission(BUSINESS_CONFIG_PERMISSIONS.SCHEDULES_DELETE);

    const { data: sedes, isLoading: isSedesLoading, isRefreshing: isSedesRefreshing, error: sedesError, reload: loadSedes } = useDataLoader(getSedes, [] as Sede[]);
    const [activeSede, setActiveSede] = React.useState<string>('');
    const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
    const [selectedSchedule, setSelectedSchedule] = React.useState<ClinicSchedule | null>(null);
    const [isEditing, setIsEditing] = React.useState(false);
    const [submissionError, setSubmissionError] = React.useState<string | null>(null);
    const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [deletingSchedule, setDeletingSchedule] = React.useState<ClinicSchedule | null>(null);

    const onInvalidSubmit = useInvalidSubmitToast();
    const form = useForm<ScheduleFormValues>({
        resolver: zodResolver(scheduleFormSchema(tValidation)),
        defaultValues: EMPTY_SCHEDULE_FORM,
    });

    React.useEffect(() => {
        if (!activeSede && sedes.length > 0) setActiveSede(sedes[0].id);
    }, [sedes, activeSede]);

    // Switching sede quickly can't show another sede's schedules: only the latest request writes.
    const {
        data: schedules,
        isLoading: isSchedulesLoading,
        isRefreshing,
        error: loadError,
        reload: loadSchedules,
    } = useDataLoader(
        (signal) => getSchedules(activeSede, signal),
        [] as ClinicSchedule[],
        [activeSede],
        { enabled: !!activeSede }
    );
    const isLoading = isSedesLoading || (!!activeSede && isSchedulesLoading);

    // A different sede shows a different list: drop the selection that belonged to the previous one.
    React.useEffect(() => {
        setSelectedSchedule(null);
        setRowSelection({});
        setIsEditing(false);
    }, [activeSede]);

    const getDayLabel = (day: number | string) => {
        const dayMap: Record<string, string> = {
            '1': t('days.monday'), '2': t('days.tuesday'), '3': t('days.wednesday'),
            '4': t('days.thursday'), '5': t('days.friday'), '6': t('days.saturday'), '0': t('days.sunday'),
        };
        return dayMap[String(day)] || String(day);
    };

    const handleRowSelection = (rows: ClinicSchedule[]) => {
        const schedule = rows[0] ?? null;
        // Don't drop an in-flight save or unsaved edits by clicking another row.
        if (save.isPending || (isEditing && form.formState.isDirty && !window.confirm(tCommon('unsavedChangesConfirm')))) {
            setRowSelection(selectedSchedule ? { [selectedSchedule.id]: true } : {});
            return;
        }
        setSelectedSchedule(schedule);
        setSubmissionError(null);
        if (schedule) {
            setIsEditing(false);
            form.reset({ ...schedule, day_of_week: String(schedule.day_of_week), days_of_week: [], sede_id: schedule.sede_id || '', sede_ids: [] });
        }
    };

    const handleCreate = () => {
        setSelectedSchedule(null);
        setRowSelection({});
        setIsEditing(true);
        setSubmissionError(null);
        form.reset({ ...EMPTY_SCHEDULE_FORM, sede_ids: [activeSede] });
        setIsCreateDialogOpen(true);
    };

    const handleClose = () => {
        setSelectedSchedule(null);
        setRowSelection({});
        setIsEditing(false);
    };

    const handleBack = () => {
        if (save.isPending) return;
        if (isEditing && form.formState.isDirty && !window.confirm(tCommon('unsavedChangesConfirm'))) return;
        if (isEditing && selectedSchedule) {
            setIsEditing(false);
            form.reset({ ...selectedSchedule, day_of_week: String(selectedSchedule.day_of_week), days_of_week: [], sede_id: selectedSchedule.sede_id || '', sede_ids: [] });
        } else {
            handleClose();
        }
    };

    const handleSedeChange = (sedeId: string) => {
        if (sedeId === activeSede || save.isPending) return;
        if (isEditing && form.formState.isDirty && !window.confirm(tCommon('unsavedChangesConfirm'))) return;
        setActiveSede(sedeId);
    };

    const save = useAsyncAction(
        async (values: ScheduleFormValues) => {
            setSubmissionError(null);
            await upsertSchedule(values);
            return values;
        },
        {
            onSuccess: async (values) => {
                toast({ title: values.id ? t('toast.editSuccessTitle') : t('toast.createSuccessTitle') });
                const fresh = await loadSchedules();
                setIsEditing(false);
                if (!values.id) {
                    setIsCreateDialogOpen(false);
                    handleClose();
                    // Show a branch that got the schedule if the open one didn't.
                    if (!values.sede_ids.includes(activeSede)) setActiveSede(values.sede_ids[0]);
                    return;
                }
                const updated = fresh?.find((s) => s.id === values.id);
                if (updated) {
                    setSelectedSchedule(updated);
                    form.reset({ ...updated, day_of_week: String(updated.day_of_week), days_of_week: [], sede_id: updated.sede_id || '', sede_ids: [] });
                }
            },
            onError: (error) => {
                if (isTimeoutError(error)) {
                    // The schedule may have been saved anyway: refresh so the user can check before retrying.
                    setSubmissionError(tCommon('timeoutError'));
                    loadSchedules();
                    return;
                }
                setSubmissionError(getErrorMessage(error) || t('toast.genericError'));
            },
            showErrorToast: false,
        }
    );

    const remove = useAsyncAction(
        (schedule: ClinicSchedule) => deleteSchedule(schedule.id),
        {
            onSuccess: async () => {
                toast({ title: t('toast.deleteSuccessTitle') });
                setIsDeleteDialogOpen(false);
                setDeletingSchedule(null);
                handleClose();
                await loadSchedules();
            },
            onError: (error) => { if (isTimeoutError(error)) loadSchedules(); },
            errorTitle: t('toast.deleteErrorDescription'),
        }
    );

    const columns: ColumnDef<ClinicSchedule>[] = [
        {
            accessorKey: 'day_of_week',
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.dayOfWeek')} />,
            cell: ({ row }) => getDayLabel(row.original.day_of_week),
        },
        { accessorKey: 'start_time', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.startTime')} /> },
        { accessorKey: 'end_time', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.endTime')} /> },
    ];

    const sedeTabLabel = sedes.find(s => s.id === activeSede)?.name ?? activeSede;

    // Render the day-of-week + times form fields (shared by panel and dialog).
    // Creating picks several days at once (one row per day); editing is one row.
    const scheduleFields = (disabled: boolean, isCreate = false) => (
        <>
            {isCreate && sedes.length > 1 && (
                <FormField control={form.control} name="sede_ids" render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t('createDialog.sedes')}</FormLabel>
                        <FormControl>
                            <SedeMultiSelector
                                sedes={sedes}
                                values={field.value}
                                onValuesChange={(ids) => field.onChange(ids)}
                                withSelectAll
                                disabled={disabled}
                            />
                        </FormControl>
                        <FormDescription>{t('createDialog.sedesHelp')}</FormDescription>
                        <FormMessage />
                    </FormItem>
                )} />
            )}
            {isCreate ? (
                <FormField control={form.control} name="days_of_week" render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t('createDialog.daysOfWeek')}</FormLabel>
                        <FormControl>
                            <WeekdayToggleGroup value={field.value} onChange={field.onChange} disabled={disabled} convention="js" aria-label={t('createDialog.daysOfWeek')} />
                        </FormControl>
                        <FormDescription>{t('createDialog.daysOfWeekHelp')}</FormDescription>
                        <FormMessage />
                    </FormItem>
                )} />
            ) : (
                <FormField control={form.control} name="day_of_week" render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t('createDialog.dayOfWeek')}</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={disabled}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder={t('createDialog.selectDay')} />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="1">{t('days.monday')}</SelectItem>
                                <SelectItem value="2">{t('days.tuesday')}</SelectItem>
                                <SelectItem value="3">{t('days.wednesday')}</SelectItem>
                                <SelectItem value="4">{t('days.thursday')}</SelectItem>
                                <SelectItem value="5">{t('days.friday')}</SelectItem>
                                <SelectItem value="6">{t('days.saturday')}</SelectItem>
                                <SelectItem value="0">{t('days.sunday')}</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )} />
            )}
            <FormField control={form.control} name="start_time" render={({ field }) => (
                <FormItem>
                    <FormLabel>{t('createDialog.startTime')}</FormLabel>
                    <FormControl><Input type="time" {...field} disabled={disabled} /></FormControl>
                    <FormMessage />
                </FormItem>
            )} />
            <FormField control={form.control} name="end_time" render={({ field }) => (
                <FormItem>
                    <FormLabel>{t('createDialog.endTime')}</FormLabel>
                    <FormControl><Input type="time" {...field} disabled={disabled} /></FormControl>
                    <FormMessage />
                </FormItem>
            )} />
        </>
    );

    const isRightOpen = !!selectedSchedule;

    const leftPanel = (
        <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader className="flex-none p-4">
                <div className="flex items-start gap-3">
                    <div className="header-icon-circle mt-0.5"><CalendarClock className="h-5 w-5" /></div>
                    <div>
                        <CardTitle className="text-lg">{t('title')}</CardTitle>
                        <CardDescription className="text-xs">{t('description')}</CardDescription>
                    </div>
                </div>
            </CardHeader>
            {sedes.length > 0 && (
                <div className="flex-none px-4 pb-3">
                    <div className="flex gap-1.5 flex-wrap">
                        {sedes.map(sede => (
                            <Button
                                key={sede.id}
                                variant={activeSede === sede.id ? 'default' : 'outline'}
                                size="sm"
                                className="h-7 text-xs gap-1.5"
                                aria-pressed={activeSede === sede.id}
                                onClick={() => handleSedeChange(sede.id)}
                            >
                                <Building2 className="h-3 w-3" />
                                {sede.name}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
            {sedesError && !isSedesLoading && (
                // A failed sede load is not "no sedes configured": show it and let the user retry.
                <div className="flex-none px-4 pb-3">
                    <Alert variant="destructive" className="py-2">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="flex flex-wrap items-center gap-3">
                            <span>{tCommon('loadError')} {sedesError}</span>
                            <Button size="sm" variant="outline" className="h-7" onClick={() => loadSedes()} loading={isSedesRefreshing}>
                                {tCommon('retry')}
                            </Button>
                        </AlertDescription>
                    </Alert>
                </div>
            )}
            {sedes.length === 0 && !isSedesLoading && !sedesError && (
                <div className="flex-none px-4 pb-3">
                    <p className="text-sm text-muted-foreground">{t('sede.noSedesConfigured')}</p>
                </div>
            )}
            <CardContent className="flex-1 flex flex-col min-h-0 overflow-hidden p-4 pt-0 bg-card">
                <DataTable
                    columns={columns}
                    data={schedules}
                    filterColumnId="day_of_week"
                    filterPlaceholder={t('filterPlaceholder')}
                    onCreate={canCreate && activeSede ? handleCreate : undefined}
                    onRefresh={loadSchedules}
                    isRefreshing={isRefreshing}
                    isLoading={isLoading}
                    loadError={loadError}
                    enableSingleRowSelection
                    rowSelection={rowSelection}
                    setRowSelection={setRowSelection}
                    onRowSelectionChange={handleRowSelection}
                    isNarrow={isNarrow || !!selectedSchedule}
                    renderCard={(row: ClinicSchedule, _isSelected: boolean) => (
                        <DataCard isSelected={_isSelected}
                            title={`${row.start_time} – ${row.end_time}`}
                            subtitle={getDayLabel(row.day_of_week)}
                            showArrow
                        />
                    )}
                />
            </CardContent>
        </Card>
    );

    const rightPanel = (
        <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader data-help-id="config.schedules.section.detail" className="flex-none p-4 pb-2 space-y-0">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="header-icon-circle flex-none"><CalendarClock className="h-5 w-5" /></div>
                        <div className="min-w-0">
                            <CardTitle className="text-base lg:text-lg truncate">
                                {selectedSchedule
                                    ? `${getDayLabel(selectedSchedule.day_of_week)} · ${selectedSchedule.start_time}–${selectedSchedule.end_time}`
                                    : ''}
                            </CardTitle>
                            {sedes.length > 0 && sedeTabLabel && (
                                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                    <Building2 className="h-3 w-3" />
                                    {sedeTabLabel}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-1 ml-2 flex-none">
                        {selectedSchedule && !isEditing && canUpdate && (
                            <Button data-help-id="config.schedules.btn.edit" variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setIsEditing(true)}>
                                <Pencil className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">{t('columns.edit')}</span>
                            </Button>
                        )}
                        {selectedSchedule && !isEditing && canDelete && (
                            <Button data-help-id="config.schedules.btn.delete" variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('deleteDialog.confirm')} onClick={() => { setDeletingSchedule(selectedSchedule); setIsDeleteDialogOpen(true); }}>
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </div>
            </CardHeader>
            <Separator />
            <CardContent className="flex-1 overflow-auto p-4">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(save.run, onInvalidSubmit)} className="space-y-4">
                        {submissionError && (
                            <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                                <AlertDescription>{submissionError}</AlertDescription>
                            </Alert>
                        )}
                        {scheduleFields(!isEditing || save.isPending)}
                        {isEditing && (
                            <div className="flex gap-2 pt-2">
                                <Button type="button" variant="outline" onClick={() => { setIsEditing(false); setSubmissionError(null); if (selectedSchedule) form.reset({ ...selectedSchedule, day_of_week: String(selectedSchedule.day_of_week), days_of_week: [], sede_id: selectedSchedule.sede_id || '', sede_ids: [] }); else handleClose(); }} disabled={save.isPending}>
                                    {t('createDialog.cancel')}
                                </Button>
                                <Button type="submit" loading={save.isPending}>
                                    {selectedSchedule ? t('createDialog.editSave') : t('createDialog.save')}
                                </Button>
                            </div>
                        )}
                    </form>
                </Form>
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
                description={t('deleteDialog.description', {
                    schedule: deletingSchedule ? `${getDayLabel(deletingSchedule.day_of_week)} ${deletingSchedule.start_time}–${deletingSchedule.end_time}` : '',
                })}
                cancelLabel={t('deleteDialog.cancel')}
                confirmLabel={t('deleteDialog.confirm')}
                onConfirm={() => { if (deletingSchedule) remove.run(deletingSchedule); }}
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
                        form.reset(EMPTY_SCHEDULE_FORM);
                    }
                }}
            >
                <DialogContent maxWidth="lg" confirmOnClose isDirty={form.formState.isDirty && !save.isPending}>
                    <DialogHeader>
                        <DialogTitle>
                            {t('createDialog.title')}
                            {sedes.length === 1 && (
                                <span className="text-sm font-normal text-muted-foreground ml-2">
                                    — {sedeTabLabel}
                                </span>
                            )}
                        </DialogTitle>
                    </DialogHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(save.run, onInvalidSubmit)} className="flex flex-col min-h-0">
                            <DialogBody className="space-y-4 px-6 py-4">
                                {submissionError && (
                                    <Alert variant="destructive">
                                        <AlertTriangle className="h-4 w-4" />
                                        <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                                        <AlertDescription>{submissionError}</AlertDescription>
                                    </Alert>
                                )}
                                {scheduleFields(save.isPending, true)}
                            </DialogBody>
                            <DialogFooter>
                                <DialogCancelButton disabled={save.isPending}>
                                    {t('createDialog.cancel')}
                                </DialogCancelButton>
                                <Button type="submit" loading={save.isPending}>
                                    {t('createDialog.save')}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
