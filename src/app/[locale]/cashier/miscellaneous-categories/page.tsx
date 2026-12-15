'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import {
    Dialog,
    DialogCancelButton,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { API_ROUTES } from '@/constants/routes';
import { useToast } from '@/hooks/use-toast';
import { normalizeApiResponse } from '@/lib/api-utils';
import { MiscellaneousCategory } from '@/lib/types';
import { api } from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { ColumnFiltersState, PaginationState } from '@tanstack/react-table';
import { AlertTriangle, Tags } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { MiscellaneousCategoriesColumnsWrapper } from './columns';
import { createDefaultPagination } from '@/lib/pagination';

const categoryFormSchema = (t: (key: string) => string) => z.object({
    id: z.string().optional(),
    name: z.string().min(1, t('nameRequired')),
    code: z.string().min(1, t('codeRequired')),
    description: z.string().optional(),
    type: z.enum(['income', 'expense']),
    is_active: z.boolean().default(true),
});

type CategoryFormValues = z.infer<ReturnType<typeof categoryFormSchema>>;

type GetCategoriesResponse = {
    categories: MiscellaneousCategory[];
    total: number;
};

async function getMiscellaneousCategories(pagination: PaginationState, searchQuery: string): Promise<GetCategoriesResponse> {
    try {
        const data = await api.get(API_ROUTES.CASHIER.MISCELLANEOUS_CATEGORIES_GET, {
            page: (pagination.pageIndex + 1).toString(),
            limit: pagination.pageSize.toString(),
            search: searchQuery,
        });

        if (!data) return { categories: [], total: 0 };

        const normalized = normalizeApiResponse(data);

        return {
            categories: normalized.items.map((c: any) => ({
                ...c,
                id: String(c.id),
                type: c.category_type || c.type
            })),
            total: normalized.total
        };
    } catch (error) {
        console.error("Failed to fetch miscellaneous categories:", error);
        return { categories: [], total: 0 };
    }
}

async function upsertMiscellaneousCategory(categoryData: CategoryFormValues) {
    const response = await api.post(API_ROUTES.CASHIER.MISCELLANEOUS_CATEGORIES_UPSERT, categoryData);

    // Check for error responses in array format
    if (Array.isArray(response) && response.length > 0) {
        const firstItem = response[0];
        if (firstItem && (firstItem.code >= 400 || firstItem.error)) {
            const message = firstItem.message || firstItem.error || 'Failed to save category';
            throw new Error(message);
        }
    }

    // Check for error responses in object format
    if (response && typeof response === 'object' && !Array.isArray(response)) {
        if (response.error || response.code >= 400) {
            const message = response.message || response.error || 'Failed to save category';
            throw new Error(message);
        }
    }

    return response;
}

async function deleteMiscellaneousCategory(id: string) {
    const response = await api.delete(API_ROUTES.CASHIER.MISCELLANEOUS_CATEGORIES_DELETE, { id });

    // Check for error responses in array format
    if (Array.isArray(response) && response.length > 0) {
        const firstItem = response[0];
        if (firstItem && (firstItem.code >= 400 || firstItem.error)) {
            const message = firstItem.message || firstItem.error || 'Failed to delete category';
            throw new Error(message);
        }
    }

    // Check for error responses in object format
    if (response && typeof response === 'object' && !Array.isArray(response)) {
        if (response.error || response.code >= 400) {
            const message = response.message || response.error || 'Failed to delete category';
            throw new Error(message);
        }
    }

    return response;
}

export default function MiscellaneousCategoriesPage() {
    const t = useTranslations('ProductCategoriesPage');
    const tValidation = useTranslations('ProductCategoriesPage.validation');
    const { toast } = useToast();
    const isNarrow = useViewportNarrow();
    const [categories, setCategories] = React.useState<MiscellaneousCategory[]>([]);
    const [categoryCount, setCategoryCount] = React.useState(0);
    const [isRefreshing, setIsRefreshing] = React.useState(false);

    const [isDialogOpen, setIsDialogOpen] = React.useState(false);
    const [editingCategory, setEditingCategory] = React.useState<MiscellaneousCategory | null>(null);

    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [deletingCategory, setDeletingCategory] = React.useState<MiscellaneousCategory | null>(null);

    const [submissionError, setSubmissionError] = React.useState<string | null>(null);
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
    const [pagination, setPagination] = React.useState<PaginationState>(createDefaultPagination);

    const form = useForm<CategoryFormValues>({
        resolver: zodResolver(categoryFormSchema(tValidation)),
    });

    const loadCategories = React.useCallback(async () => {
        setIsRefreshing(true);
        const searchQuery = (columnFilters.find(f => f.id === 'name')?.value as string) || '';
        const { categories: fetchedCategories, total } = await getMiscellaneousCategories(pagination, searchQuery);
        setCategories(fetchedCategories);
        setCategoryCount(total);
        setIsRefreshing(false);
    }, [pagination, columnFilters]);

    React.useEffect(() => {
        setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    }, [columnFilters]);

    React.useEffect(() => {
        const debounce = setTimeout(() => {
            loadCategories();
        }, 500);
        return () => clearTimeout(debounce);
    }, [loadCategories]);

    const handleCreate = () => {
        setEditingCategory(null);
        form.reset({ name: '', code: '', description: '', type: 'expense', is_active: true });
        setSubmissionError(null);
        setIsDialogOpen(true);
    };

    const handleEdit = (category: MiscellaneousCategory) => {
        setEditingCategory(category);
        form.reset({
            id: category.id,
            name: category.name,
            code: category.code,
            description: category.description,
            type: category.type,
            is_active: category.is_active,
        });
        setSubmissionError(null);
        setIsDialogOpen(true);
    };

    const handleDelete = (category: MiscellaneousCategory) => {
        setDeletingCategory(category);
        setIsDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!deletingCategory) return;
        try {
            await deleteMiscellaneousCategory(deletingCategory.id);
            toast({ title: t('toast.deleteTitle'), description: t('toast.deleteDescription', { name: deletingCategory.name }) });
            setIsDeleteDialogOpen(false);
            setDeletingCategory(null);
            loadCategories();
        } catch (error) {
            toast({
                variant: 'destructive',
                title: t('toast.errorTitle'),
                description: error instanceof Error ? error.message : t('toast.deleteError'),
            });
        }
    };

    const onSubmit = async (values: CategoryFormValues) => {
        setSubmissionError(null);
        try {
            await upsertMiscellaneousCategory(values);
            toast({ title: editingCategory ? t('toast.editTitle') : t('toast.createTitle'), description: t('toast.successDescription', { name: values.name }) });
            setIsDialogOpen(false);
            loadCategories();
        } catch (error) {
            setSubmissionError(error instanceof Error ? error.message : t('toast.saveError'));
        }
    };

    const columns = MiscellaneousCategoriesColumnsWrapper({ onEdit: handleEdit, onDelete: handleDelete });
    const tColumns = useTranslations('MiscellaneousCategoriesPage.columns');

    const columnTranslations = {
        id: tColumns('id'),
        code: tColumns('code'),
        name: tColumns('name'),
        description: tColumns('description'),
        type: tColumns('type'),
        is_active: tColumns('isActive'),
    };

    return (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <Card className="flex-1 flex flex-col min-h-0 border-0 lg:border shadow-none lg:shadow-sm">
                <CardHeader className="flex-none p-4">
                    <div className="flex items-start gap-3">
                        <div className="header-icon-circle mt-0.5">
                            <Tags className="h-5 w-5" />
                        </div>
                        <div className="flex flex-col">
                            <CardTitle className="text-lg">{t('title')}</CardTitle>
                            <CardDescription className="text-xs">{t('description')}</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col min-h-0 overflow-hidden p-6 bg-card">
                    <DataTable
                        columns={columns}
                        data={categories}
                        pageCount={Math.ceil(categoryCount / pagination.pageSize)}
                        rowCount={categoryCount}
                        pagination={pagination}
                        onPaginationChange={setPagination}
                        columnFilters={columnFilters}
                        onColumnFiltersChange={setColumnFilters}
                        manualPagination={true}
                        filterColumnId="name"
                        filterPlaceholder={t('filterPlaceholder')}
                        onCreate={handleCreate}
                        onRefresh={loadCategories}
                        isRefreshing={isRefreshing}
                        columnTranslations={columnTranslations}
                        isNarrow={isNarrow}
                        onRowClick={handleEdit}
                        renderCard={(row: MiscellaneousCategory, _isSelected: boolean) => (
                            <DataCard isSelected={_isSelected}
                                title={row.name}
                                subtitle={row.code}
                                badge={
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${row.type === 'income' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {row.type}
                                    </span>
                                }
                                showArrow
                            />
                        )}
                    />
                </CardContent>
            </Card>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent confirmOnClose isDirty={form.formState.isDirty}>
                    <DialogHeader>
                        <div className="flex items-start gap-3">
                            <div className="header-icon-circle mt-0.5">
                                <Tags className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col text-left">
                                <DialogTitle>{editingCategory ? t('dialog.editTitle') : t('dialog.createTitle')}</DialogTitle>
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
                                name="code"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('dialog.code')}</FormLabel>
                                        <FormControl>
                                            <Input placeholder={t('dialog.codePlaceholder')} {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="description"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('dialog.description')}</FormLabel>
                                        <FormControl>
                                            <Input placeholder={t('dialog.descriptionPlaceholder')} {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="type"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('dialog.type')}</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl><SelectTrigger><SelectValue placeholder={t('dialog.selectType')} /></SelectTrigger></FormControl>
                                            <SelectContent>
                                                <SelectItem value="income">{t('dialog.income')}</SelectItem>
                                                <SelectItem value="expense">{t('dialog.expense')}</SelectItem>
                                            </SelectContent>
                                        </Select>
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
                                <Button type="submit">{editingCategory ? t('dialog.save') : t('dialog.create')}</Button>
                                <DialogCancelButton>{t('dialog.cancel')}</DialogCancelButton>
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
                                <AlertDialogDescription>{t('deleteDialog.description', { name: deletingCategory?.name ?? '' })}</AlertDialogDescription>
                            </div>
                        </div>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction data-help-id="cashier.miscellaneous-categories.btn.delete-confirm" onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">{t('deleteDialog.confirm')}</AlertDialogAction>
                        <AlertDialogCancel>{t('deleteDialog.cancel')}</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
