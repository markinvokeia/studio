'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import {
    Dialog,
    DialogCancelButton,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DatePickerInput } from '@/components/ui/date-picker';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { API_ROUTES } from '@/constants/routes';
import { useAuth } from '@/context/AuthContext';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useCashSessionValidation } from '@/hooks/use-cash-session-validation';
import { useToast } from '@/hooks/use-toast';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useClinicInfo } from '@/hooks/useClinicInfo';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { normalizeApiResponse } from '@/lib/api-utils';
import { getErrorMessage } from '@/lib/error-utils';
import { MiscellaneousCategory, MiscellaneousTransaction, PaymentMethod, User } from '@/lib/types';
import { cn, formatDate } from '@/lib/utils';
import { api, isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { ColumnDef, ColumnFiltersState, PaginationState, VisibilityState } from '@tanstack/react-table';
import { format } from 'date-fns';
import { AlertTriangle, Check, ChevronsUpDown, Coins, Loader2, MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { DateRange } from 'react-day-picker';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { currencySchema } from '@/lib/currency';
import { CurrencySelect } from '@/components/ui/currency-select';
import { getClinicCurrency } from '@/stores/clinic-info-store';
import { createDefaultPagination } from '@/lib/pagination';

const transactionFormSchema = (t: (key: string) => string) => z.object({
    id: z.string().optional(),
    // `required_error` cubre el campo `undefined` (el reset de alta no trae el
    // método de pago): sin él zod responde el "Required" en inglés.
    category_id: z.string({ required_error: t('validation.categoryRequired') }).min(1, t('validation.categoryRequired')),
    transaction_date: z.string({ required_error: t('validation.dateRequired') }).min(1, t('validation.dateRequired')),
    amount: z.coerce.number().positive(t('validation.amountPositive')),
    description: z.string({ required_error: t('validation.descriptionRequired') }).min(1, t('validation.descriptionRequired')),
    beneficiary_name: z.string().optional(),
    currency: currencySchema,
    exchange_rate: z.coerce.number().optional().default(1),
    external_reference: z.string().optional(),
    tags: z.string().optional(),
    payment_method_id: z.string({ required_error: t('validation.paymentMethodRequired') }).min(1, t('validation.paymentMethodRequired')),
});

type TransactionFormValues = z.infer<ReturnType<typeof transactionFormSchema>>;

const completeTransactionSchema = (t: (key: string) => string) => z.object({
    cash_session_id: z.string({ required_error: t('validation.sessionRequired') }).min(1, t('validation.sessionRequired')),
    payment_method_id: z.string({ required_error: t('validation.paymentMethodRequired') }).min(1, t('validation.paymentMethodRequired')),
});

type CompleteTransactionFormValues = z.infer<ReturnType<typeof completeTransactionSchema>>;

type GetTransactionsResponse = {
    transactions: MiscellaneousTransaction[];
    total: number;
};

async function getMiscellaneousTransactions(pagination: PaginationState, searchQuery: string): Promise<GetTransactionsResponse> {
    try {
        const data = await api.get(API_ROUTES.CASHIER.MISCELLANEOUS_TRANSACTIONS_GET, {
            page: (pagination.pageIndex + 1).toString(),
            limit: pagination.pageSize.toString(),
            search: searchQuery,
        });

        if (!data) return { transactions: [], total: 0 };

        const normalized = normalizeApiResponse(data);

        return {
            transactions: normalized.items.map((t: any) => ({
                id: String(t.id),
                doc_no: t.doc_no,
                transaction_date: t.transaction_date,
                amount: parseFloat(t.amount),
                currency: t.currency || t.transaction_currency,
                exchange_rate: parseFloat(t.exchange_rate),
                converted_amount: parseFloat(t.converted_amount),
                description: t.description,
                external_reference: t.reference_number,
                status: t.status,
                category_id: t.category_id ? String(t.category_id) : (t.category?.id ? String(t.category.id) : ''),
                category_code: t.category_code || t.category?.code,
                category_name: t.category_name || t.category?.name,
                category_type: t.category_type || t.category?.type || t.category?.category_type,
                beneficiary_id: t.beneficiary_id ? String(t.beneficiary_id) : undefined,
                beneficiary_name: t.beneficiary_name,
                beneficiary_type: t.beneficiary_type,
                created_by: t.created_by_name,
                created_at: t.created_at,
                payment_method_id: t.payment_method_id,
                payment_method_name: t.payment_method_name,
                cash_session_id: t.cash_session_id,
                tags: t.tags,
                is_recurring: t.is_recurring,
                recurrence_pattern: t.recurrence_pattern,
                completed_at: t.completed_at,
            })),
            total: normalized.items.length > 0 ? parseInt((normalized.items[0] as any).total_filtered_count, 10) || 0 : 0
        };
    } catch (error) {
        console.error("Failed to fetch miscellaneous transactions:", error);
        return { transactions: [], total: 0 };
    }
}

async function getBeneficiaries(searchQuery: string): Promise<User[]> {
    try {
        const data = await api.get(API_ROUTES.USERS, { search: searchQuery });
        if (!data) return [];
        const parsedData = Array.isArray(data) && data.length > 0 ? data[0] : data;
        const usersData = parsedData?.data || [];
        return usersData.map((user: any) => ({ ...user, id: String(user.id) }));
    } catch (error) {
        console.error("Failed to fetch beneficiaries:", error);
        return [];
    }
}

async function getCategories(): Promise<MiscellaneousCategory[]> {
    try {
        const data = await api.get(API_ROUTES.CASHIER.MISCELLANEOUS_CATEGORIES_GET, {
            page: '1',
            limit: '1000',
            search: '',
        });
        if (!data) return [];

        // Handle different API response formats
        let categoriesData: any[] = [];

        if (Array.isArray(data)) {
            if (data.length > 0 && data[0]?.data) {
                categoriesData = data[0].data || [];
            } else {
                categoriesData = data;
            }
        } else if (data?.data) {
            categoriesData = data.data;
        } else {
            return [];
        }

        return categoriesData.map((cat: any) => ({
            ...cat,
            id: String(cat.id),
            category_type: cat.type || cat.category_type
        }));
    } catch (error) {
        console.error("Failed to fetch categories:", error);
        return [];
    }
}

async function getPaymentMethods(): Promise<PaymentMethod[]> {
    try {
        const data = await api.get(API_ROUTES.CASHIER.PAYMENT_METHODS);
        if (!data) return [];
        const methodsData = data?.payment_methods || data?.data || (Array.isArray(data) ? data : []);
        return methodsData.map((m: any) => ({ ...m, id: String(m.id) }));
    } catch (error) {
        console.error("Failed to fetch payment methods:", error);
        return [];
    }
}

async function upsertMiscellaneousTransaction(transactionData: TransactionFormValues, userId: string) {
    const payload = {
        ...transactionData,
        user_id: userId,
        tags: transactionData.tags?.split(',').map(t => t.trim()).filter(t => t),
        beneficiary_name: transactionData.beneficiary_name || null,
        beneficiary_id: null,
        payment_method_id: transactionData.payment_method_id ? parseInt(transactionData.payment_method_id, 10) : null,
        category_id: parseInt(transactionData.category_id, 10),
    };

    const response = await api.post(API_ROUTES.CASHIER.MISCELLANEOUS_TRANSACTIONS_UPSERT, payload, undefined, undefined, {
        timeoutMs: REQUEST_TIMEOUT_MS.mutation,
    });
    if (Array.isArray(response) && response[0]?.code >= 400) {
        const message = response[0]?.message || 'Failed to save transaction';
        throw new Error(message);
    }
    if (response.error) {
        throw new Error(response.message || 'Failed to save transaction');
    }
    return response;
}

async function deleteMiscellaneousTransaction(id: string) {
    const response = await api.delete(API_ROUTES.CASHIER.MISCELLANEOUS_TRANSACTIONS_DELETE, { id }, undefined, undefined, {
        timeoutMs: REQUEST_TIMEOUT_MS.mutation,
    });
    if (Array.isArray(response) && response[0]?.code >= 400) {
        const message = response[0]?.message || 'Failed to delete transaction';
        throw new Error(message);
    }
    if (response.error) {
        throw new Error(response.message || 'Failed to delete transaction');
    }
    return response;
}


export default function MiscellaneousTransactionsPage() {
    const t = useTranslations('MiscellaneousTransactionsPage');
    const tCommon = useTranslations('Common');
    // const tValidation = useTranslations('MiscellaneousTransactionsPage.validation'); // No longer needed as separate namespace if accessing via full path or if t covers it
    const { toast } = useToast();
    const isNarrow = useViewportNarrow();
    const { user, activeCashSession, checkActiveSession } = useAuth();
    const { validateActiveSession, showCashSessionError } = useCashSessionValidation();
    const clinicInfo = useClinicInfo();
    const [transactions, setTransactions] = React.useState<MiscellaneousTransaction[]>([]);
    const [transactionCount, setTransactionCount] = React.useState(0);
    const [isRefreshing, setIsRefreshing] = React.useState(false);

    const [isDialogOpen, setIsDialogOpen] = React.useState(false);
    const [editingTransaction, setEditingTransaction] = React.useState<MiscellaneousTransaction | null>(null);

    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [deletingTransaction, setDeletingTransaction] = React.useState<MiscellaneousTransaction | null>(null);

    const [submissionError, setSubmissionError] = React.useState<string | null>(null);
    const [pagination, setPagination] = React.useState<PaginationState>(createDefaultPagination);
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
    const [visibility, setVisibility] = React.useState<VisibilityState>({ id: false });
    const [quickFilter, setQuickFilter] = React.useState('pending');
    const [dateRange, setDateRange] = React.useState<DateRange | undefined>();
    const [totalIncome, setTotalIncome] = React.useState(0);
    const [totalExpense, setTotalExpense] = React.useState(0);

    const [beneficiaries, setBeneficiaries] = React.useState<User[]>([]);
    const [categories, setCategories] = React.useState<MiscellaneousCategory[]>([]);
    const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethod[]>([]);
    const [beneficiarySearch, setBeneficiarySearch] = React.useState('');
    const [isBeneficiaryOpen, setIsBeneficiaryOpen] = React.useState(false);
    const [isCategoryOpen, setIsCategoryOpen] = React.useState(false);


    const onInvalidSubmit = useInvalidSubmitToast();
    const form = useForm<TransactionFormValues>({
        resolver: zodResolver(transactionFormSchema(t)),
    });

    React.useEffect(() => {
        getCategories().then(setCategories);
        getPaymentMethods().then(setPaymentMethods);
    }, []);

    React.useEffect(() => {
        const handler = setTimeout(() => {
            getBeneficiaries(beneficiarySearch).then(setBeneficiaries);
        }, 300);
        return () => clearTimeout(handler);
    }, [beneficiarySearch]);

    React.useEffect(() => {
        if (isDialogOpen) {
            if (editingTransaction) {
                // Helper to prevent "undefined" or "null" strings
                const cleanValue = (val: any) => {
                    if (val === null || val === undefined) return '';
                    const str = String(val);
                    return (str === 'null' || str === 'undefined') ? '' : str;
                };

                form.reset({
                    id: editingTransaction.id,
                    category_id: cleanValue(editingTransaction.category_id),
                    transaction_date: formatDate(editingTransaction.transaction_date),
                    amount: editingTransaction.amount,
                    description: editingTransaction.description,
                    beneficiary_name: editingTransaction.beneficiary_name || '',
                    currency: editingTransaction.currency as any,
                    exchange_rate: editingTransaction.exchange_rate,
                    external_reference: cleanValue(editingTransaction.external_reference),
                    tags: Array.isArray(editingTransaction.tags) ? editingTransaction.tags.join(', ') : '',
                    payment_method_id: editingTransaction.payment_method_id?.toString(),
                });
            } else {
                form.reset({
                    transaction_date: format(new Date(), 'yyyy-MM-dd'),
                    currency: clinicInfo?.currency ?? getClinicCurrency(),
                    exchange_rate: 1,
                    description: '',
                    beneficiary_name: '',
                    category_id: '',
                    amount: 0,
                    tags: '',
                    external_reference: '',
                });
            }
        }
    }, [isDialogOpen, editingTransaction, form]);

    const handleCreate = () => {
        setEditingTransaction(null);
        setSubmissionError(null);
        setIsDialogOpen(true);
    };

    // A transaction can only be edited or deleted while its cash movement can still be changed:
    // either it never hit a cash session (still pending) or its session is the one currently open.
    const isTransactionModifiable = React.useCallback((transaction: MiscellaneousTransaction) => {
        if (!transaction.cash_session_id) return true;
        const activeSessionId = activeCashSession?.data?.id;
        return activeSessionId != null && String(transaction.cash_session_id) === String(activeSessionId);
    }, [activeCashSession]);

    const handleEdit = (transaction: MiscellaneousTransaction) => {
        if (!isTransactionModifiable(transaction)) {
            toast({
                variant: 'destructive',
                title: t('toasts.errorTitle'),
                description: t('actions.editDisabledClosedSession'),
            });
            return;
        }
        setEditingTransaction(transaction);
        setSubmissionError(null);
        setIsDialogOpen(true);
    };

    const handleDelete = (transaction: MiscellaneousTransaction) => {
        if (!isTransactionModifiable(transaction)) {
            toast({
                variant: 'destructive',
                title: t('toasts.errorTitle'),
                description: t('actions.deleteDisabledClosedSession'),
            });
            return;
        }
        setDeletingTransaction(transaction);
        setIsDeleteDialogOpen(true);
    };

    const deleteAction = useAsyncAction(
        async (transaction: MiscellaneousTransaction) => {
            await deleteMiscellaneousTransaction(transaction.id);
            return transaction;
        },
        {
            onSuccess: (transaction) => {
                toast({ title: t('toasts.deletedTitle'), description: t('toasts.deletedDesc', { number: transaction.doc_no }) });
                setIsDeleteDialogOpen(false);
                setDeletingTransaction(null);
                loadTransactions();
            },
            // The backend may have deleted it before the timeout hit: show the real state.
            onError: (error) => { if (isTimeoutError(error)) loadTransactions(); },
            errorTitle: t('toasts.errorTitle'),
        }
    );

    const getColumns = (t: (key: string) => string): ColumnDef<MiscellaneousTransaction>[] => [
        { accessorKey: 'id', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.id')} /> },
        { accessorKey: 'doc_no', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.docNo')} /> },
        { accessorKey: 'transaction_date', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.date')} />, cell: ({ row }) => formatDate(row.original.transaction_date) },
        {
            accessorKey: 'category_name', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.category')} />,
            cell: ({ row }) => {
                const type = row.original.category_type;
                return <Badge variant={type === 'income' ? 'success' : 'destructive'}>{row.original.category_name}</Badge>
            }
        },
        { accessorKey: 'beneficiary_name', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.beneficiary')} /> },
        {
            accessorKey: 'amount', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.amount')} />,
            cell: ({ row }) => {
                const type = row.original.category_type;
                const amount = parseFloat(row.original.amount.toString());
                const colorClass = type === 'income' ? 'text-green-600' : 'text-red-600';
                return <div className={cn("font-medium text-right", colorClass)}>{new Intl.NumberFormat('en-US', { style: 'currency', currency: row.original.currency }).format(amount)}</div>;
            }
        },
        {
            accessorKey: 'status', header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.status')} />,
            cell: ({ row }) => {
                const status = row.original.status;
                const variant = status === 'completed' ? 'success' : status === 'pending' ? 'info' : 'destructive';
                return <Badge variant={variant} className="capitalize">{t(`statuses.${status}`)}</Badge>
            }
        },
        {
            id: 'actions',
            cell: ({ row }) => {
                const transaction = row.original;
                const canModify = isTransactionModifiable(transaction);
                return (
                    // The menu is portaled but still a React child of the row: without this, clicks on
                    // the trigger or its items bubble up to onRowClick and also open the edit dialog.
                    <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button data-help-id="cashier.miscellaneous-transactions.btn.row-actions" variant="ghost" className="h-8 w-8 p-0">
                                    <span className="sr-only">{t('actions.openMenu')}</span>
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuLabel>{t('columns.actions')}</DropdownMenuLabel>
                                <DropdownMenuItem
                                    data-help-id="cashier.miscellaneous-transactions.btn.row-edit"
                                    onClick={() => canModify && handleEdit(transaction)}
                                    disabled={!canModify}
                                    title={canModify ? undefined : t('actions.editDisabledClosedSession')}
                                >
                                    {t('actions.edit')}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    data-help-id="cashier.miscellaneous-transactions.btn.row-delete"
                                    onClick={() => canModify && handleDelete(transaction)}
                                    disabled={!canModify}
                                    title={canModify ? undefined : t('actions.deleteDisabledClosedSession')}
                                    className="text-destructive"
                                >
                                    {t('actions.delete')}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                );
            },
        },
    ];
    const columns = getColumns(t);

    // Only the latest load may write state; an older, slower response must not overwrite fresh data.
    const loadRequestRef = React.useRef(0);

    const loadTransactions = React.useCallback(async () => {
        const requestId = ++loadRequestRef.current;
        setIsRefreshing(true);
        const searchQuery = (columnFilters.find(f => f.id === 'beneficiary_name')?.value as string) || '';
        const { transactions, total } = await getMiscellaneousTransactions(pagination, searchQuery);
        if (requestId !== loadRequestRef.current) return;
        setTransactions(transactions);
        setTransactionCount(total);
        setTotalIncome(transactions.filter(t => t.category_type === 'income').reduce((sum, t) => sum + t.amount, 0));
        setTotalExpense(transactions.filter(t => t.category_type === 'expense').reduce((sum, t) => sum + t.amount, 0));
        setIsRefreshing(false);
    }, [pagination, columnFilters]);

    React.useEffect(() => {
        setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    }, [columnFilters]);

    React.useEffect(() => {
        const debounce = setTimeout(() => {
            loadTransactions();
        }, 500);
        return () => clearTimeout(debounce);
    }, [loadTransactions]);

    const saveAction = useAsyncAction(
        async (values: TransactionFormValues) => {
            if (!user) return false;
            setSubmissionError(null);

            // Check if there's an active cash session
            const sessionValidation = await validateActiveSession();
            if (!sessionValidation.isValid) {
                showCashSessionError(sessionValidation.error);
                return false;
            }

            await upsertMiscellaneousTransaction(values, user.id);
            return true;
        },
        {
            onSuccess: async (saved) => {
                if (!saved) return;
                toast({ title: editingTransaction ? t('toasts.updatedTitle') : t('toasts.createdTitle'), description: t('toasts.savedDesc') });
                setIsDialogOpen(false);
                loadTransactions();
                await checkActiveSession();
            },
            onError: (error) => {
                if (isTimeoutError(error)) {
                    // The transaction may have been saved anyway: refresh so the user can check before retrying.
                    setSubmissionError(tCommon('timeoutError'));
                    loadTransactions();
                    return;
                }
                setSubmissionError(getErrorMessage(error) || t('toasts.genericError'));
            },
            showErrorToast: false,
        }
    );


    const QuickFilterButton = ({ filter, label }: { filter: string, label: string }) => (
        <Button variant={quickFilter === filter ? 'default' : 'outline'} size="sm" onClick={() => setQuickFilter(filter)}>{label}</Button>
    );

    return (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">

            <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <CardHeader className="flex-none p-4">
                    <div className="flex items-start gap-3">
                        <div className="header-icon-circle mt-0.5">
                            <Coins className="h-5 w-5" />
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
                        data={transactions}
                        pageCount={Math.ceil(transactionCount / pagination.pageSize)}
                        rowCount={transactionCount}
                        pagination={pagination}
                        onPaginationChange={setPagination}
                        columnFilters={columnFilters}
                        onColumnFiltersChange={setColumnFilters}
                        columnVisibility={visibility}
                        onColumnVisibilityChange={setVisibility}
                        manualPagination={true}
                        filterColumnId="beneficiary_name"
                        filterPlaceholder={t('filterPlaceholder')}
                        onCreate={handleCreate}
                        onRefresh={loadTransactions}
                        isRefreshing={isRefreshing}
                        columnTranslations={{
                            id: t('columns.id'),
                            doc_no: t('columns.docNo'),
                            transaction_date: t('columns.date'),
                            category_name: t('columns.category'),
                            beneficiary_name: t('columns.beneficiary'),
                            amount: t('columns.amount'),
                            status: t('columns.status'),
                        }}
                        isNarrow={isNarrow}
                        onRowClick={handleEdit}
                        renderCard={(row: MiscellaneousTransaction, _isSelected: boolean) => (
                            <DataCard isSelected={_isSelected}
                                title={row.doc_no}
                                subtitle={[row.category_name, row.beneficiary_name].filter(Boolean).join(' · ')}
                                badge={
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${row.status === 'completed' ? 'bg-green-100 text-green-700' : row.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                        {row.status}
                                    </span>
                                }
                                showArrow
                            />
                        )}
                    />
                </CardContent>
            </Card>
            <Dialog
                open={isDialogOpen}
                onOpenChange={(open) => {
                    if (!open && saveAction.isPending) return;
                    setIsDialogOpen(open);
                }}
            >
                <DialogContent className="sm:max-w-xl" confirmOnClose isDirty={form.formState.isDirty && !saveAction.isPending}>
                    <DialogHeader>
                        <div className="flex items-start gap-3">
                            <div className="header-icon-circle mt-0.5">
                                <Coins className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col text-left">
                                <DialogTitle>{editingTransaction ? t('dialog.editTitle') : t('dialog.createTitle')}</DialogTitle>
                            </div>
                        </div>
                    </DialogHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(saveAction.run, onInvalidSubmit)} className="space-y-4 py-4 px-6">
                            {submissionError && <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertTitle>{t('toasts.errorTitle')}</AlertTitle><AlertDescription>{submissionError}</AlertDescription></Alert>}
                            {/* Native fieldset disables every control while the request is in flight */}
                            <fieldset disabled={saveAction.isPending} className="min-w-0 space-y-4">
                            <FormField control={form.control} name="category_id" render={({ field }) => (
                                <FormItem><FormLabel>{t('dialog.category')}</FormLabel>
                                    <Popover open={isCategoryOpen} onOpenChange={setIsCategoryOpen}><PopoverTrigger asChild><FormControl>
                                        <Button variant="outline" role="combobox" className="w-full justify-between">
                                            {field.value
                                                ? (categories.find(c => String(c.id) === String(field.value))?.name || t('dialog.selectCategory'))
                                                : t('dialog.selectCategory')}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                        </Button>
                                    </FormControl></PopoverTrigger>
                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput /><CommandList><CommandEmpty>No category found.</CommandEmpty><CommandGroup>
                                            {categories.map(c => <CommandItem value={c.name} key={c.id} onSelect={() => { form.setValue("category_id", String(c.id)); setIsCategoryOpen(false); }}><Check className={cn("mr-2", String(c.id) === String(field.value) ? "opacity-100" : "opacity-0")} />{c.name}</CommandItem>)}
                                        </CommandGroup></CommandList></Command></PopoverContent>
                                    </Popover><FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="beneficiary_name" render={({ field }) => (
                                <FormItem><FormLabel>{t('dialog.beneficiary')}</FormLabel>
                                    <FormControl>
                                        <Input {...field} placeholder={t('dialog.beneficiaryPlaceholder') || 'Nombre del beneficiario'} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <div className="grid grid-cols-2 gap-4">
                                <FormField control={form.control} name="transaction_date" render={({ field }) => (<FormItem><FormLabel>{t('dialog.date')}</FormLabel><FormControl><DatePickerInput value={field.value} onChange={field.onChange} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField
                                    control={form.control}
                                    name="payment_method_id"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>{t('dialog.paymentMethod')}</FormLabel>
                                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                <FormControl><SelectTrigger><SelectValue placeholder={t('dialog.selectMethod')} /></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    {paymentMethods.map(pm => <SelectItem key={pm.id} value={pm.id}>{pm.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <div className="grid grid-cols-3 gap-4">
                                <FormField control={form.control} name="amount" render={({ field: { onChange, value } }) => (
                                    <FormItem className="col-span-2">
                                        <FormLabel>{t('dialog.amount')}</FormLabel>
                                        <FormControl>
                                            <FormattedNumberInput
                                                value={value}
                                                onChange={onChange}
                                                placeholder="0.00"
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>{t('dialog.currency')}</FormLabel><FormControl><CurrencySelect value={field.value} onChange={field.onChange} /></FormControl><FormMessage /></FormItem>)} />
                            </div>
                            <FormField control={form.control} name="description" render={({ field }) => (<FormItem><FormLabel>{t('dialog.description')}</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>)} />
                            <div className="grid grid-cols-2 gap-4">
                                <FormField control={form.control} name="external_reference" render={({ field }) => (<FormItem><FormLabel>{t('dialog.reference')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="tags" render={({ field }) => (<FormItem><FormLabel>{t('dialog.tags')}</FormLabel><FormControl><Input placeholder="tag1, tag2, tag3" {...field} /></FormControl><FormMessage /></FormItem>)} />
                            </div>
                            </fieldset>
                            <DialogFooter>
                                <Button type="submit" loading={saveAction.isPending}>{editingTransaction ? t('dialog.save') : t('dialog.create')}</Button>
                                <DialogCancelButton disabled={saveAction.isPending}>{t('dialog.cancel')}</DialogCancelButton>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>
            <AlertDialog
                open={isDeleteDialogOpen}
                onOpenChange={(open) => {
                    if (!deleteAction.isPending) setIsDeleteDialogOpen(open);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('dialog.areYouSure')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('dialog.deleteConfirmation', { number: deletingTransaction?.doc_no ?? '' })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction
                            data-help-id="cashier.miscellaneous-transactions.btn.delete-confirm"
                            onClick={(e) => {
                                // Keep the dialog open until the request settles
                                e.preventDefault();
                                if (deletingTransaction) deleteAction.run(deletingTransaction);
                            }}
                            disabled={deleteAction.isPending}
                            aria-busy={deleteAction.isPending || undefined}
                            className="bg-destructive hover:bg-destructive/90"
                        >
                            {deleteAction.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            {t('dialog.deleteAction')}
                        </AlertDialogAction>
                        <AlertDialogCancel disabled={deleteAction.isPending}>{t('dialog.cancel')}</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
