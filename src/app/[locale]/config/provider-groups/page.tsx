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
import { Dialog, DialogBody, DialogCancelButton, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { TwoPanelLayout } from '@/components/layout/two-panel-layout';
import { ProviderGroupProvidersTab } from '@/components/providers/provider-group-providers-tab';
import { HelpScopeProvider } from '@/components/help/help-scope';
import { BUSINESS_CONFIG_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useDataLoader } from '@/hooks/use-data-loader';
import { useDebounce } from '@/hooks/use-debounce';
import { useToast } from '@/hooks/use-toast';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { getErrorMessage } from '@/lib/error-utils';
import { ProviderGroup } from '@/lib/types';
import api, { isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { ColumnDef, ColumnFiltersState, PaginationState, RowSelectionState } from '@tanstack/react-table';
import { AlertTriangle, Boxes, FlaskConical, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { type Control, useForm } from 'react-hook-form';
import * as z from 'zod';
import { createDefaultPagination } from '@/lib/pagination';

const providerGroupFormSchema = (t: (key: string) => string) => z.object({
    id: z.union([z.string(), z.number()]).optional(),
    name: z.string().min(1, { message: t('validation.nameRequired') }),
    description: z.string().optional(),
    is_active: z.boolean().default(true),
    // Sus proveedores son laboratorios: aparecen al elegir a dónde se envía una orden (script 170).
    is_lab_category: z.boolean().default(false),
});

type ProviderGroupFormValues = z.infer<ReturnType<typeof providerGroupFormSchema>>;

type ProviderGroupResponse = { providerGroups: ProviderGroup[]; total: number };

async function getProviderGroups(pagination: PaginationState, searchQuery: string, signal?: AbortSignal): Promise<ProviderGroupResponse> {
        const searchValue = searchQuery.length >= 3 ? searchQuery : '';
        const data = await api.get(API_ROUTES.PROVIDER_GROUPS, {
            search: searchValue,
            page: (pagination.pageIndex + 1).toString(),
            limit: pagination.pageSize.toString(),
        }, undefined, { signal });

        let providerGroupsData: any[] = [];
        let total = 0;

        if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object' && 'id' in data[0] && !('json' in data[0])) {
            providerGroupsData = data;
            total = data.length;
        } else if (Array.isArray(data) && data.length > 0) {
            const firstElement = data[0];
            if (firstElement.json && typeof firstElement.json === 'object') {
                providerGroupsData = firstElement.json.data || [];
                total = Number(firstElement.json.total_items) || providerGroupsData.length;
            } else if (firstElement.data) {
                providerGroupsData = firstElement.data;
                total = Number(firstElement.total_items) || providerGroupsData.length;
            }
        } else if (typeof data === 'object' && data !== null) {
            const responseObj = (data as any)[0]?.json || data;
            providerGroupsData = (responseObj as any).data || [];
            total = Number((responseObj as any).total_items) || providerGroupsData.length;
        }

        const providerGroups = providerGroupsData
            .map((g: any) => ({
                id: g.id,
                name: g.name,
                description: g.description,
                is_active: g.is_active ?? true,
                is_lab_category: g.is_lab_category === true,
                external_id: g.external_id ?? null,
                created_at: g.created_at,
                updated_at: g.updated_at,
            }))
            .filter((g: ProviderGroup) => g.id !== undefined && g.id !== null);

        return { providerGroups, total };
}

/** "Es categoría de laboratorio": sus proveedores pasan a ser laboratorios. */
function LabCategoryField({ control, disabled, t }: { control: Control<ProviderGroupFormValues>; disabled?: boolean; t: (key: string) => string }) {
    return (
        <FormField control={control} name="is_lab_category" render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-lg border p-3">
                <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} disabled={disabled} /></FormControl>
                <div className="space-y-0.5">
                    <FormLabel className="font-normal">{t('labCategory.label')}</FormLabel>
                    <p className="text-xs text-muted-foreground">{t('labCategory.help')}</p>
                </div>
            </FormItem>
        )} />
    );
}

async function upsertProviderGroup(providerGroupData: ProviderGroupFormValues) {
    const responseData = await api.post(API_ROUTES.PROVIDER_GROUP_UPSERT, providerGroupData, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    if (Array.isArray(responseData) && responseData[0]?.code >= 400) {
        throw new Error(responseData[0]?.message || 'Failed to save provider group');
    }
    return responseData;
}

async function deleteProviderGroup(id: string) {
    const responseData = await api.delete(API_ROUTES.PROVIDER_GROUP_DELETE, { id }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    if (Array.isArray(responseData) && responseData[0]?.code >= 400) {
        throw new Error(responseData[0]?.message || 'Failed to delete provider group');
    }
    return responseData;
}

export default function ProviderGroupsPage() {
    const t = useTranslations('ProviderGroupsPage');
    const tColumns = useTranslations('ProviderGroupsColumns');
    const tCommon = useTranslations('Common');
    const { toast } = useToast();
    const { hasPermission } = usePermissions();
    const isNarrow = useViewportNarrow();

    const canCreate = hasPermission(BUSINESS_CONFIG_PERMISSIONS.PROVIDER_GROUPS_CREATE);
    const canUpdate = hasPermission(BUSINESS_CONFIG_PERMISSIONS.PROVIDER_GROUPS_UPDATE);
    const canDelete = hasPermission(BUSINESS_CONFIG_PERMISSIONS.PROVIDER_GROUPS_DELETE);

    const [pagination, setPagination] = React.useState<PaginationState>(createDefaultPagination);
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
    const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
    const [selectedProviderGroup, setSelectedProviderGroup] = React.useState<ProviderGroup | null>(null);
    const [isEditing, setIsEditing] = React.useState(false);
    const [submissionError, setSubmissionError] = React.useState<string | null>(null);
    const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [deletingProviderGroup, setDeletingProviderGroup] = React.useState<ProviderGroup | null>(null);

    const onInvalidSubmit = useInvalidSubmitToast();
    const form = useForm<ProviderGroupFormValues>({
        resolver: zodResolver(providerGroupFormSchema(t)),
        defaultValues: { name: '', description: '', is_active: true, is_lab_category: false },
    });

    const groupToFormValues = React.useCallback((group: ProviderGroup): ProviderGroupFormValues => ({
        id: group.id,
        name: group.name,
        description: group.description || '',
        is_active: group.is_active,
        is_lab_category: group.is_lab_category === true,
    }), []);

    const emptyFormValues: ProviderGroupFormValues = { name: '', description: '', is_active: true, is_lab_category: false };

    const searchQuery = (columnFilters.find(f => f.id === 'name')?.value as string) || '';
    const debouncedSearch = useDebounce(searchQuery, 500);

    // Only the latest page/search request may write the table: a slow "ju" can't overwrite "juan".
    const {
        data: { providerGroups, total: totalItems },
        isLoading,
        isRefreshing,
        error: loadError,
        reload: loadProviderGroups,
    } = useDataLoader(
        (signal) => getProviderGroups(pagination, debouncedSearch, signal),
        { providerGroups: [] as ProviderGroup[], total: 0 },
        [pagination.pageIndex, pagination.pageSize, debouncedSearch]
    );

    React.useEffect(() => {
        setPagination(prev => ({ ...prev, pageIndex: 0 }));
    }, [columnFilters]);

    const handleRowSelection = (rows: ProviderGroup[]) => {
        const group = rows[0] ?? null;
        // Don't drop an in-flight save or unsaved edits by clicking another row.
        if (save.isPending || (form.formState.isDirty && !window.confirm(tCommon('unsavedChangesConfirm')))) {
            setRowSelection(selectedProviderGroup ? { [String(selectedProviderGroup.id)]: true } : {});
            return;
        }
        setSelectedProviderGroup(group);
        setSubmissionError(null);
        if (group) {
            setIsEditing(canUpdate);
            form.reset(groupToFormValues(group));
        }
    };

    const handleCreate = () => {
        setSelectedProviderGroup(null);
        setRowSelection({});
        setIsEditing(true);
        setSubmissionError(null);
        form.reset(emptyFormValues);
        setIsCreateDialogOpen(true);
    };

    const handleClose = () => {
        setSelectedProviderGroup(null);
        setRowSelection({});
        setIsEditing(false);
    };

    const handleBack = () => {
        if (save.isPending) return;
        if (selectedProviderGroup && form.formState.isDirty && !window.confirm(tCommon('unsavedChangesConfirm'))) return;
        handleClose();
    };

    const save = useAsyncAction(
        async (values: ProviderGroupFormValues) => {
            setSubmissionError(null);
            await upsertProviderGroup(values);
            return values;
        },
        {
            onSuccess: async (values) => {
                toast({ title: values.id ? t('toast.editSuccessTitle') : t('toast.createSuccessTitle') });
                await loadProviderGroups();
                if (!values.id) {
                    setIsEditing(false);
                    setIsCreateDialogOpen(false);
                    handleClose();
                    return;
                }
                // Keep the detail panel in edit mode; sync the header and the dirty baseline with the saved values.
                setSelectedProviderGroup(prev => (prev ? { ...prev, ...values } : prev));
                form.reset(values);
            },
            onError: (error) => {
                if (isTimeoutError(error)) {
                    // The group may have been saved anyway: refresh so the user can check before retrying.
                    setSubmissionError(tCommon('timeoutError'));
                    loadProviderGroups();
                    return;
                }
                setSubmissionError(getErrorMessage(error) || t('toast.genericError'));
            },
            showErrorToast: false,
        }
    );

    const remove = useAsyncAction(
        (group: ProviderGroup) => deleteProviderGroup(String(group.id)),
        {
            onSuccess: async () => {
                toast({ title: t('toast.deleteSuccessTitle') });
                setIsDeleteDialogOpen(false);
                setDeletingProviderGroup(null);
                handleClose();
                await loadProviderGroups();
            },
            onError: (error) => { if (isTimeoutError(error)) loadProviderGroups(); },
            errorTitle: t('toast.deleteErrorDescription'),
        }
    );

    const labBadge = (group: ProviderGroup) => group.is_lab_category
        ? <Badge variant="secondary" className="text-[10px] gap-1"><FlaskConical className="h-3 w-3" />{t('labCategory.badge')}</Badge>
        : null;

    const columns: ColumnDef<ProviderGroup>[] = [
        {
            accessorKey: 'name',
            header: ({ column }) => <DataTableColumnHeader column={column} title={tColumns('name')} />,
            cell: ({ row }) => <div className="flex items-center gap-2 min-w-0"><span className="truncate">{row.original.name}</span>{labBadge(row.original)}</div>,
        },
        { accessorKey: 'description', header: ({ column }) => <DataTableColumnHeader column={column} title={tColumns('description')} /> },
        {
            accessorKey: 'is_active',
            header: ({ column }) => <DataTableColumnHeader column={column} title={tColumns('isActive')} />,
            cell: ({ row }) => <Badge variant={row.original.is_active ? 'success' : 'outline'} className="text-[10px]">{row.original.is_active ? 'Activo' : 'Inactivo'}</Badge>,
        },
    ];

    const isRightOpen = !!selectedProviderGroup;

    const leftPanel = (
        <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader className="flex-none p-4">
                <div className="flex items-start gap-3">
                    <div className="header-icon-circle mt-0.5"><Boxes className="h-5 w-5" /></div>
                    <div>
                        <CardTitle className="text-lg">{t('title')}</CardTitle>
                        <CardDescription className="text-xs">{t('description')}</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0 overflow-hidden p-4 bg-card">
                <DataTable
                    columns={columns}
                    data={providerGroups}
                    filterColumnId="name"
                    filterPlaceholder={t('filterPlaceholder')}
                    onCreate={canCreate ? handleCreate : undefined}
                    onRefresh={loadProviderGroups}
                    isRefreshing={isRefreshing}
                    isLoading={isLoading}
                    loadError={loadError}
                    enableSingleRowSelection
                    rowSelection={rowSelection}
                    setRowSelection={setRowSelection}
                    onRowSelectionChange={handleRowSelection}
                    isNarrow={isNarrow || !!selectedProviderGroup}
                    pageCount={totalItems > 0 ? Math.ceil(totalItems / pagination.pageSize) : 0}
                    rowCount={totalItems}
                    pagination={pagination}
                    onPaginationChange={setPagination}
                    manualPagination={true}
                    columnFilters={columnFilters}
                    onColumnFiltersChange={setColumnFilters}
                    renderCard={(row: ProviderGroup, _isSelected: boolean) => (
                        <DataCard isSelected={_isSelected}
                            title={row.name}
                            subtitle={row.description}
                            badge={<div className="flex gap-1">{labBadge(row)}<Badge variant={row.is_active ? 'success' : 'outline'} className="text-[10px]">{row.is_active ? 'Activo' : 'Inactivo'}</Badge></div>}
                            showArrow
                        />
                    )}
                />
            </CardContent>
        </Card>
    );

    const rightPanel = (
        <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader data-help-id="config.provider-groups.section.detail" className="flex-none p-4 pb-2 space-y-0">
                <div className="flex items-center gap-2 min-w-0">
                    <div className="header-icon-circle flex-none"><Boxes className="h-5 w-5" /></div>
                    <div className="min-w-0 flex-1">
                        <CardTitle className="text-base lg:text-lg truncate">
                            {isEditing && !selectedProviderGroup ? t('createDialog.title') : (selectedProviderGroup?.name ?? '')}
                        </CardTitle>
                        {selectedProviderGroup && (
                            <div className="mt-0.5 flex gap-1">
                                {labBadge(selectedProviderGroup)}
                                <Badge variant={selectedProviderGroup.is_active ? 'success' : 'outline'} className="text-[10px]">
                                    {selectedProviderGroup.is_active ? 'Activo' : 'Inactivo'}
                                </Badge>
                            </div>
                        )}
                    </div>
                    {selectedProviderGroup && canDelete && (
                        <div className="flex gap-1 flex-none">
                            <Button data-help-id="config.provider-groups.btn.delete" variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('deleteDialog.confirm')} onClick={() => { setDeletingProviderGroup(selectedProviderGroup); setIsDeleteDialogOpen(true); }}>
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>
                    )}
                </div>
            </CardHeader>
            <Separator />
            <Tabs defaultValue="info" className="flex-1 flex flex-col min-h-0">
                <TabsList className="mx-4 mt-3 w-fit flex-none">
                    <TabsTrigger value="info">{t('tabs.info')}</TabsTrigger>
                    <TabsTrigger value="providers" disabled={!selectedProviderGroup}>{t('tabs.providers')}</TabsTrigger>
                </TabsList>
                <TabsContent value="info" className="mt-0 min-h-0 flex-1 flex-col data-[state=active]:flex">
            <Form {...form}>
                <form onSubmit={form.handleSubmit(save.run, onInvalidSubmit)} className="flex-1 flex flex-col min-h-0">
                    <CardContent className="flex-1 overflow-auto p-4 space-y-4">
                        {submissionError && (
                            <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                                <AlertDescription>{submissionError}</AlertDescription>
                            </Alert>
                        )}
                        {/* Native fieldset disables every control while the request is in flight */}
                        <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
                        <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('createDialog.name')}</FormLabel>
                                <FormControl><Input {...field} disabled={!isEditing} placeholder={t('createDialog.namePlaceholder')} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="description" render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('createDialog.description')}</FormLabel>
                                <FormControl><Textarea {...field} disabled={!isEditing} placeholder={isEditing ? t('createDialog.descriptionPlaceholder') : ''} value={field.value || ''} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="is_active" render={({ field }) => (
                            <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-lg border p-3">
                                <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} disabled={!isEditing} /></FormControl>
                                <FormLabel className="font-normal">{t('createDialog.isActive')}</FormLabel>
                            </FormItem>
                        )} />
                        <LabCategoryField control={form.control} disabled={!isEditing} t={t} />
                        </fieldset>
                    </CardContent>
                    {isEditing && (
                        <div className="flex-none border-t bg-card px-4 py-3 flex gap-2">
                            <Button type="submit" loading={save.isPending}>
                                {selectedProviderGroup ? t('createDialog.editSave') : t('createDialog.save')}
                            </Button>
                            <Button type="button" variant="outline" disabled={save.isPending || !form.formState.isDirty} onClick={() => {
                                setSubmissionError(null);
                                if (selectedProviderGroup) {
                                    form.reset(groupToFormValues(selectedProviderGroup));
                                }
                            }}>
                                {t('createDialog.revert')}
                            </Button>
                        </div>
                    )}
                </form>
            </Form>
                </TabsContent>
                <HelpScopeProvider scope="config.provider-groups.detail">
                <TabsContent value="providers" className="mt-0 min-h-0 flex-1 flex-col p-4 data-[state=active]:flex">
                    {selectedProviderGroup && (
                        <ProviderGroupProvidersTab groupId={String(selectedProviderGroup.id)} canManage={canUpdate} />
                    )}
                </TabsContent>
                </HelpScopeProvider>
            </Tabs>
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
                description={t('deleteDialog.description', { name: deletingProviderGroup?.name ?? '' })}
                cancelLabel={t('deleteDialog.cancel')}
                confirmLabel={t('deleteDialog.confirm')}
                onConfirm={() => { if (deletingProviderGroup) remove.run(deletingProviderGroup); }}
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
                        form.reset(emptyFormValues);
                    }
                }}
            >
                <DialogContent maxWidth="lg" confirmOnClose isDirty={form.formState.isDirty && !save.isPending}>
                    <DialogHeader>
                        <DialogTitle>{t('createDialog.title')}</DialogTitle>
                        <DialogDescription>{t('createDialog.description')}</DialogDescription>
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
                                {/* Native fieldset disables every control while the request is in flight */}
                                <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
                                <FormField control={form.control} name="name" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('createDialog.name')}</FormLabel>
                                        <FormControl><Input {...field} placeholder={t('createDialog.namePlaceholder')} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="description" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('createDialog.description')}</FormLabel>
                                        <FormControl><Textarea {...field} placeholder={t('createDialog.descriptionPlaceholder')} value={field.value || ''} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="is_active" render={({ field }) => (
                                    <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-lg border p-3">
                                        <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                                        <FormLabel className="font-normal">{t('createDialog.isActive')}</FormLabel>
                                    </FormItem>
                                )} />
                                <LabCategoryField control={form.control} t={t} />
                                </fieldset>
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
