'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { API_ROUTES } from '@/constants/routes';
import { useToast } from '@/hooks/use-toast';
import { CashPoint, Sede } from '@/lib/types';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { ColumnFiltersState, PaginationState } from '@tanstack/react-table';
import { AlertTriangle, Archive, Check, ChevronsUpDown, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { CashPointsColumnsWrapper } from './columns';
import { createDefaultPagination } from '@/lib/pagination';

const cashPointFormSchema = (t: (key: string) => string) => z.object({
    id: z.string().optional(),
    name: z.string().min(1, t('nameRequired')),
    is_active: z.boolean().default(true),
    sede_id: z.string().min(1, t('sedeRequired')),
});

type CashPointFormValues = z.infer<ReturnType<typeof cashPointFormSchema>>;

type GetCashPointsResponse = {
    cashPoints: CashPoint[];
    total: number;
};

async function getCashPoints(pagination: PaginationState, searchQuery: string): Promise<GetCashPointsResponse> {
    try {
        const data = await api.get(API_ROUTES.CASHIER.CASH_POINTS_SEARCH, {
            page: (pagination.pageIndex + 1).toString(),
            limit: pagination.pageSize.toString(),
            search: searchQuery,
        });

        if (!data) return { cashPoints: [], total: 0 };

        const parsedData = Array.isArray(data) && data.length > 0 ? data[0] : data;
        const cashPointsData = parsedData?.data || [];
        const total = Number(parsedData?.total) || 0;

        return {
            cashPoints: cashPointsData.map((cp: any) => ({
                ...cp,
                id: String(cp.id),
                sede_id: cp.sede_id ? String(cp.sede_id) : undefined,
                sede_name: cp.sede_name || undefined,
            })),
            total
        };
    } catch (error) {
        console.error("Failed to fetch cash points:", error);
        return { cashPoints: [], total: 0 };
    }
}

async function upsertCashPoint(cashPointData: CashPointFormValues) {
    const payload = {
        ...cashPointData,
        sede_id: cashPointData.sede_id ? Number(cashPointData.sede_id) : undefined,
    };
    const response = await api.post(API_ROUTES.CASHIER.CASH_POINTS_UPSERT, payload);
    if (Array.isArray(response) && response[0]?.code >= 400) {
        const message = response[0]?.message || 'Failed to save cash point';
        throw new Error(message);
    }
    if (response.error) {
        throw new Error(response.message || 'Failed to save cash point');
    }
    return response;
}

async function deleteCashPoint(id: string) {
    const response = await api.delete(API_ROUTES.CASHIER.CASH_POINTS_DELETE, { id });
    if (Array.isArray(response) && response[0]?.code >= 400) {
        const message = response[0]?.message || 'Failed to delete cash point';
        throw new Error(message);
    }
    if (response.error) {
        throw new Error(response.message || 'Failed to delete cash point');
    }
    return response;
}

export default function CashPointsPage() {
    const t = useTranslations('PhysicalCashRegistersPage');
    const tColumns = useTranslations('PhysicalCashRegistersPage.columns');
    const tValidation = useTranslations('PhysicalCashRegistersPage.validation');
    const tGeneral = useTranslations('General');
    const { toast } = useToast();
    const isNarrow = useViewportNarrow();
    const [cashPoints, setCashPoints] = React.useState<CashPoint[]>([]);
    const [cashPointCount, setCashPointCount] = React.useState(0);
    const [isRefreshing, setIsRefreshing] = React.useState(false);

    const [sedes, setSedes] = React.useState<Sede[]>([]);
    const [isSedeOpen, setIsSedeOpen] = React.useState(false);

    const [isDialogOpen, setIsDialogOpen] = React.useState(false);
    const [editingCashPoint, setEditingCashPoint] = React.useState<CashPoint | null>(null);

    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [deletingCashPoint, setDeletingCashPoint] = React.useState<CashPoint | null>(null);

    const [submissionError, setSubmissionError] = React.useState<string | null>(null);
    const [pagination, setPagination] = React.useState<PaginationState>(createDefaultPagination);
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);

    const form = useForm<CashPointFormValues>({
        resolver: zodResolver(cashPointFormSchema(tValidation)),
    });

    React.useEffect(() => {
        api.get(API_ROUTES.SEDES, { page: '1', limit: '200' }).then((data: any) => {
            const raw = Array.isArray(data) ? data : (data.sedes || data.data || []);
            setSedes(raw.filter((s: any) => s.is_active !== false).map((s: any) => ({
                id: String(s.id), clinic_id: String(s.clinic_id), name: s.name || '',
                is_active: s.is_active !== undefined ? s.is_active : true,
            })));
        }).catch(() => setSedes([]));
    }, []);

    const loadCashPoints = React.useCallback(async () => {
        setIsRefreshing(true);
        const searchQuery = (columnFilters.find(f => f.id === 'name')?.value as string) || '';
        const { cashPoints, total } = await getCashPoints(pagination, searchQuery);
        setCashPoints(cashPoints);
        setCashPointCount(total);
        setIsRefreshing(false);
    }, [pagination, columnFilters]);

    React.useEffect(() => {
        setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    }, [columnFilters]);

    React.useEffect(() => {
        const debounce = setTimeout(() => {
            loadCashPoints();
        }, 500);
        return () => clearTimeout(debounce);
    }, [loadCashPoints]);

    const handleCreate = () => {
        setEditingCashPoint(null);
        form.reset({ name: '', is_active: true, sede_id: '' });
        setSubmissionError(null);
        setIsDialogOpen(true);
    };

    const handleEdit = (cashPoint: CashPoint) => {
        setEditingCashPoint(cashPoint);
        form.reset({
            id: cashPoint.id,
            name: cashPoint.name,
            is_active: cashPoint.is_active,
            sede_id: cashPoint.sede_id || '',
        });
        setSubmissionError(null);
        setIsDialogOpen(true);
    };

    const handleDelete = (cashPoint: CashPoint) => {
        setDeletingCashPoint(cashPoint);
        setIsDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!deletingCashPoint) return;
        try {
            await deleteCashPoint(deletingCashPoint.id);
            toast({ title: t('toast.deleteTitle'), description: t('toast.deleteDescription', { name: deletingCashPoint.name }) });
            setIsDeleteDialogOpen(false);
            setDeletingCashPoint(null);
            loadCashPoints();
        } catch (error) {
            toast({
                variant: 'destructive',
                title: t('toast.errorTitle'),
                description: error instanceof Error ? error.message : t('toast.deleteError'),
            });
        }
    };

    const onSubmit = async (values: CashPointFormValues) => {
        setSubmissionError(null);
        try {
            await upsertCashPoint(values);
            toast({ title: editingCashPoint ? t('toast.editTitle') : t('toast.createTitle'), description: t('toast.successDescription', { name: values.name }) });
            setIsDialogOpen(false);
            loadCashPoints();
        } catch (error) {
            setSubmissionError(error instanceof Error ? error.message : t('toast.saveError'));
        }
    };

    const columns = CashPointsColumnsWrapper({ onEdit: handleEdit, onDelete: handleDelete });

    return (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <Card className="flex-1 flex flex-col min-h-0 border-0 lg:border shadow-none lg:shadow-sm">
                <CardHeader className="flex-none p-4">
                    <div className="flex items-start gap-3">
                        <div className="header-icon-circle mt-0.5">
                            <Archive className="h-5 w-5" />
                        </div>
                        <div className="flex flex-col text-left">
                            <CardTitle className="text-lg">{t('title')}</CardTitle>
                            <CardDescription className="text-xs">{t('description')}</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col min-h-0 overflow-hidden p-6 bg-card">
                    <DataTable
                        columns={columns}
                        data={cashPoints}
                        pageCount={Math.ceil(cashPointCount / pagination.pageSize)}
                        rowCount={cashPointCount}
                        pagination={pagination}
                        onPaginationChange={setPagination}
                        columnFilters={columnFilters}
                        onColumnFiltersChange={setColumnFilters}
                        manualPagination={true}
                        filterColumnId="name"
                        filterPlaceholder={t('filterPlaceholder')}
                        onCreate={handleCreate}
                        onRefresh={loadCashPoints}
                        isRefreshing={isRefreshing}
                        isNarrow={isNarrow}
                        renderCard={(row: CashPoint, _isSelected: boolean) => (
                            <DataCard isSelected={_isSelected}
                                title={row.name}
                                subtitle={row.id}
                                badge={
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${row.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {row.is_active ? t('active') : t('inactive')}
                                    </span>
                                }
                                actions={
                                    <>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-8 gap-1.5"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                handleEdit(row);
                                            }}
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                            <span>{tColumns('edit')}</span>
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                handleDelete(row);
                                            }}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            <span>{tColumns('delete')}</span>
                                        </Button>
                                    </>
                                }
                                showArrow
                            />
                        )}
                    />
                </CardContent>
            </Card>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <div className="flex items-start gap-3">
                            <div className="header-icon-circle mt-0.5">
                                <Archive className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col text-left">
                                <DialogTitle>{editingCashPoint ? t('dialog.editTitle') : t('dialog.createTitle')}</DialogTitle>
                            </div>
                        </div>
                    </DialogHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4 px-6">
                            {submissionError && (
                                <Alert variant="destructive">
                                    <AlertTriangle className="h-4 w-4" />
                                    <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                                    <AlertDescription>{submissionError}</AlertDescription>
                                </Alert>
                            )}
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('dialog.name')}</FormLabel>
                                        <FormControl>
                                            <Input placeholder={t('dialog.namePlaceholder')} {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="sede_id"
                                render={({ field, fieldState }) => (
                                    <FormItem>
                                        <FormLabel>
                                            {t('dialog.sede')} <span className="text-destructive">*</span>
                                        </FormLabel>
                                        <Popover open={isSedeOpen} onOpenChange={setIsSedeOpen}>
                                            <PopoverTrigger asChild>
                                                <FormControl>
                                                    <Button
                                                        type="button"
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
                                                        <CommandEmpty>{tGeneral('noResults')}</CommandEmpty>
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
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="is_active"
                                render={({ field }) => (
                                    <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                                        <FormControl>
                                            <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                                        </FormControl>
                                        <FormLabel>{t('dialog.isActive')}</FormLabel>
                                    </FormItem>
                                )}
                            />
                            <DialogFooter>
                                <Button type="submit">{editingCashPoint ? t('dialog.save') : t('dialog.create')}</Button>
                                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>{t('dialog.cancel')}</Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>
            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <div className="flex items-start gap-3">
                            <div className="header-icon-circle mt-0.5">
                                <AlertTriangle className="h-5 w-5 text-destructive" />
                            </div>
                            <div className="flex flex-col text-left">
                                <AlertDialogTitle>{t('deleteDialog.title')}</AlertDialogTitle>
                                <AlertDialogDescription>{t('deleteDialog.description', { name: deletingCashPoint?.name ?? '' })}</AlertDialogDescription>
                            </div>
                        </div>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction data-help-id="cashier.cash-points.btn.delete-confirm" onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">{t('deleteDialog.confirm')}</AlertDialogAction>
                        <AlertDialogCancel>{t('deleteDialog.cancel')}</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
