'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';
import { Input } from '@/components/ui/input';
import { MiscCategorySelector } from '@/components/ui/misc-category-selector';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { TwoPanelLayout, useNarrowMode } from '@/components/layout/two-panel-layout';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { PURCHASES_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useToast } from '@/hooks/use-toast';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { normalizeApiResponse } from '@/lib/api-utils';
import { MiscellaneousCategory, Service } from '@/lib/types';
import { formatServicePrice } from '@/lib/utils';
import { api } from '@/services/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Briefcase, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { RowSelectionState } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { ServicesColumnsWrapper } from './columns';
import { useDeepLink } from '@/hooks/use-deep-link';
import { currencySchema } from '@/lib/currency';
import { CurrencySelect } from '@/components/ui/currency-select';
import { getClinicCurrency } from '@/stores/clinic-info-store';

console.log("Purchases Services Page Loaded. API_ROUTES.SERVICES_ALL:", API_ROUTES.PURCHASES.SERVICES_ALL);

const serviceFormSchema = (t: (key: string) => string) => z.object({
  id: z.string().optional(),
  name: z.string().min(1, t('nameRequired')),
  category_id: z.string().min(1, t('categoryRequired')),
  category: z.string().optional(),
  price: z.coerce.number().min(0, t('priceNonNegative')),
  currency: currencySchema,
  description: z.string().optional(),
  color: z.string().optional(),
  is_active: z.boolean().default(true),
});

type ServiceFormValues = z.infer<ReturnType<typeof serviceFormSchema>>;

/**
 * Valores iniciales de un servicio nuevo.
 *
 * Es una función, no una constante: la moneda de la clínica se carga tras el
 * login, y una constante de módulo la congelaría en el valor por defecto que
 * hubiera en el momento de importar el fichero.
 */
const defaultServiceFormValues = (): ServiceFormValues => ({
  id: undefined,
  name: '',
  category_id: '',
  category: '',
  price: 0,
  currency: getClinicCurrency(),
  description: '',
  color: '',
  is_active: true,
});

/** Filtro de estado del catálogo: 'all' no envía `is_active` al endpoint. */
type ServiceStatusFilter = 'all' | 'true' | 'false';

async function getServices(isActive: ServiceStatusFilter): Promise<Service[]> {
  try {
    const query: Record<string, string> = { is_sales: 'false' };
    // 'all' = sin filtro: el backend devuelve activos e inactivos
    if (isActive !== 'all') query.is_active = isActive;
    const data = await api.get(API_ROUTES.PURCHASES.SERVICES_ALL, query);
    const normalized = normalizeApiResponse(data);
    return normalized.items.map((apiService: any) => ({
      id: apiService.id ? String(apiService.id) : `srv_${Math.random().toString(36).substr(2, 9)}`,
      name: apiService.name || 'No Name',
      category: apiService.category_name || apiService.category || 'No Category',
      category_id: apiService.category_id ? String(apiService.category_id) : undefined,
      price: apiService.price || 0,
      currency: apiService.currency || getClinicCurrency(),
      duration_minutes: apiService.duration_minutes || 0,
      description: apiService.description,
      indications: apiService.indications,
      color: apiService.color || null,
      is_active: apiService.is_active,
    }));
  } catch (error) {
    console.error("Failed to fetch services:", error);
    return [];
  }
}

async function getMiscellaneousCategories(): Promise<MiscellaneousCategory[]> {
  try {
    const data = await api.get(API_ROUTES.PURCHASES.MISC_CATEGORIES, { limit: '1000', type: 'expense' });
    const normalized = normalizeApiResponse(data);
    return normalized.items.map((c: any) => ({ ...c, id: String(c.id), type: c.category_type || c.type }));
  } catch (error) {
    console.error("Failed to fetch miscellaneous categories:", error);
    return [];
  }
}

async function upsertService(serviceData: ServiceFormValues, categories: MiscellaneousCategory[]) {
  const category = categories.find(cat => cat.id === serviceData.category_id)?.name || '';
  const responseData = await api.post(API_ROUTES.PURCHASES.SERVICES_UPSERT, { ...serviceData, category, is_sales: false });
  if (Array.isArray(responseData) && responseData.length > 0) {
    const firstItem = responseData[0];
    if (firstItem && (firstItem.code >= 400 || firstItem.error)) throw new Error(firstItem.message || firstItem.error || 'Failed to save service');
  }
  if (responseData && typeof responseData === 'object' && !Array.isArray(responseData)) {
    if (responseData.error || responseData.code >= 400) throw new Error(responseData.message || responseData.error || 'Failed to save service');
  }
  return responseData;
}

async function deleteService(id: string) {
  const responseData = await api.delete(API_ROUTES.PURCHASES.SERVICES_DELETE, { id, is_sales: false });
  if (Array.isArray(responseData) && responseData.length > 0) {
    const firstItem = responseData[0];
    if (firstItem && (firstItem.code >= 400 || firstItem.error)) throw new Error(firstItem.message || firstItem.error || 'Failed to delete service');
  }
  if (responseData && typeof responseData === 'object' && !Array.isArray(responseData)) {
    if (responseData.error || responseData.code >= 400) throw new Error(responseData.message || responseData.error || 'Failed to delete service');
  }
  return responseData;
}

function PurchaseServiceFormFields({ form, categories, onCategoryCreated, t }: { form: any; categories: MiscellaneousCategory[]; onCategoryCreated: (category: MiscellaneousCategory) => void; t: (key: string) => string }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.name')}</FormLabel><FormControl><Input placeholder={t('createDialog.namePlaceholder')} {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="category_id" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.category')}</FormLabel>
            <MiscCategorySelector
              categories={categories}
              categoryType="expense"
              value={field.value || ''}
              onValueChange={(id) => field.onChange(id)}
              onCategoryCreated={onCategoryCreated}
              placeholder={t('createDialog.categoryPlaceholder')}
              triggerText={t('createDialog.categoryPlaceholder')}
            />
            <FormMessage /></FormItem>
        )} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <FormField control={form.control} name="price" render={({ field: { onChange, value } }) => (
          <FormItem><FormLabel>{t('createDialog.price')}</FormLabel><FormControl><FormattedNumberInput value={value} onChange={onChange} placeholder="0.00" /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="currency" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.currency')}</FormLabel>
            <FormControl><CurrencySelect value={field.value} onChange={(v) => { if (v) field.onChange(v); }} placeholder={t('createDialog.selectCurrency')} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="color" render={({ field }) => (
          <FormItem><FormLabel>{t('createDialog.colorLabel')}</FormLabel><FormControl><Input type="color" className="h-10 w-full cursor-pointer" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
      </div>
      <FormField control={form.control} name="description" render={({ field }) => (
        <FormItem><FormLabel>{t('createDialog.descriptionLabel')}</FormLabel><FormControl><Textarea placeholder={t('createDialog.descriptionPlaceholder')} className="resize-none" rows={2} {...field} /></FormControl><FormMessage /></FormItem>
      )} />
      <FormField control={form.control} name="is_active" render={({ field }) => (
        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
          <div className="space-y-0.5"><FormLabel className="text-base">{t('createDialog.activeLabel')}</FormLabel></div>
          <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
        </FormItem>
      )} />
    </>
  );
}

function ServicesTableWithCards({
  services, columns, selectedService, onRowSelect, onRefresh, isRefreshing, onCreate, rowSelection, setRowSelection,
  statusFilter, onStatusFilterChange, t,
}: {
  services: Service[];
  columns: any[];
  selectedService: Service | null;
  onRowSelect: (rows: Service[]) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onCreate?: () => void;
  rowSelection: RowSelectionState;
  setRowSelection: React.Dispatch<React.SetStateAction<RowSelectionState>>;
  statusFilter: ServiceStatusFilter;
  onStatusFilterChange: (value: string) => void;
  t: (key: string) => string;
}) {
  const { isNarrow: panelNarrow } = useNarrowMode();
  const isViewportNarrow = useViewportNarrow();
  const isNarrow = !!selectedService || panelNarrow || isViewportNarrow;
  const tGeneral = useTranslations('General');
  return (
    <DataTable
      columns={columns}
      data={services}
      filterColumnId="name"
      filterPlaceholder={t('filterPlaceholder')}
      onCreate={onCreate}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      onRowSelectionChange={onRowSelect}
      enableSingleRowSelection={true}
      rowSelection={rowSelection}
      setRowSelection={setRowSelection}
      isNarrow={isNarrow}
      filterValue={statusFilter}
      onFilterChange={onStatusFilterChange}
      filterOptions={[
        { label: t('statusFilter.active'), value: 'true' },
        { label: t('statusFilter.inactive'), value: 'false' },
      ]}
      renderCard={(service: Service, _isSelected: boolean) => (
        <DataCard isSelected={_isSelected}
          title={service.name}
          subtitle={`${service.category} · ${formatServicePrice(service.price, service.currency, tGeneral('free'))}`}
          accentColor={service.color || undefined}
          showArrow
          onClick={() => onRowSelect([service])}
          badge={service.is_active
            ? undefined
            : <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-muted text-muted-foreground">Inactivo</span>
          }
        />
      )}
    />
  );
}

export default function ServicesPage() {
  const t = useTranslations('ServicesPage');
  const tNav = useTranslations('Navigation');
  const tValidation = useTranslations('ServicesPage.validation');
  const tColumns = useTranslations('ServicesColumns');
  const tGeneral = useTranslations('General');
  const { hasPermission } = usePermissions();
  const { toast } = useToast();

  const canCreateProduct = hasPermission(PURCHASES_PERMISSIONS.PRODUCTS_CREATE);
  const canUpdateProduct = hasPermission(PURCHASES_PERMISSIONS.PRODUCTS_UPDATE);
  const canDeleteProduct = hasPermission(PURCHASES_PERMISSIONS.PRODUCTS_DELETE);

  const [services, setServices] = React.useState<Service[]>([]);
  const [categories, setCategories] = React.useState<MiscellaneousCategory[]>([]);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingService, setDeletingService] = React.useState<Service | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [isSavingDetail, setIsSavingDetail] = React.useState(false);
  const [selectedService, setSelectedService] = React.useState<Service | null>(null);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [statusFilter, setStatusFilter] = React.useState<ServiceStatusFilter>('all');

  const onInvalidSubmit = useInvalidSubmitToast();
  const createForm = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema(tValidation)),
    defaultValues: defaultServiceFormValues(),
  });
  const detailForm = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema(tValidation)),
    defaultValues: defaultServiceFormValues(),
  });

  const loadServices = React.useCallback(async () => {
    setIsRefreshing(true);
    setServices(await getServices(statusFilter));
    setIsRefreshing(false);
  }, [statusFilter]);

  const handleStatusFilterChange = React.useCallback((value: string) => {
    setStatusFilter((value as ServiceStatusFilter) || 'all');
  }, []);

  React.useEffect(() => { loadServices(); }, [loadServices]);

  // Load categories once on mount — they don't change so we never need to reload
  React.useEffect(() => {
    getMiscellaneousCategories().then(setCategories);
  }, []);

  const handleCategoryCreated = React.useCallback((category: MiscellaneousCategory) => {
    setCategories(prev => [...prev, category]);
  }, []);

  // Populate detail form when selection changes (categories already loaded from mount)
  React.useEffect(() => {
    if (!selectedService) return;
    // Prefer category_id from API; fall back to matching by name in case the API omits the id field
    const categoryId = selectedService.category_id
      || categories.find(c => c.name === selectedService.category)?.id
      || '';
    detailForm.reset({
      id: selectedService.id,
      name: selectedService.name,
      category_id: categoryId,
      price: selectedService.price,
      currency: selectedService.currency || getClinicCurrency(),
      description: selectedService.description || '',
      color: selectedService.color || '',
      is_active: selectedService.is_active ?? true,
    });
    setDetailError(null);
  }, [selectedService, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = () => {
    if (!canCreateProduct) return;
    createForm.reset(defaultServiceFormValues());
    setCreateError(null);
    setIsCreateDialogOpen(true);
  };

  const handleDelete = (service: Service) => { setDeletingService(service); setIsDeleteDialogOpen(true); };

  const confirmDelete = async () => {
    if (!deletingService) return;
    try {
      await deleteService(deletingService.id);
      toast({ title: t('toast.deleteSuccessTitle'), description: t('toast.deleteSuccessDescription', { name: deletingService.name }) });
      setIsDeleteDialogOpen(false);
      setDeletingService(null);
      if (selectedService?.id === deletingService.id) { setSelectedService(null); setRowSelection({}); }
      loadServices();
    } catch (error) {
      toast({ variant: 'destructive', title: t('toast.errorTitle'), description: error instanceof Error ? error.message : t('toast.deleteErrorDescription') });
    }
  };

  const onCreateSubmit = async (values: ServiceFormValues) => {
    setCreateError(null);
    try {
      await upsertService(values, categories);
      toast({ title: t('toast.createSuccessTitle'), description: t('toast.successDescription', { name: values.name }) });
      setIsCreateDialogOpen(false);
      loadServices();
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : t('toast.genericError'));
    }
  };

  const onDetailSubmit = async (values: ServiceFormValues) => {
    setDetailError(null);
    setIsSavingDetail(true);
    try {
      await upsertService(values, categories);
      toast({ title: t('toast.editSuccessTitle'), description: t('toast.successDescription', { name: values.name }) });
      const categoryName = categories.find(cat => cat.id === values.category_id)?.name || selectedService!.category;
      const updatedService: Service = { ...selectedService!, name: values.name, price: values.price, currency: values.currency, description: values.description, color: values.color || null, is_active: values.is_active, category_id: values.category_id, category: categoryName };
      setServices(prev => prev.map(s => s.id === values.id ? updatedService : s));
      setSelectedService(updatedService);
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : t('toast.genericError'));
    } finally {
      setIsSavingDetail(false);
    }
  };

  const handleRowSelect = (rows: Service[]) => setSelectedService(rows.length > 0 ? rows[0] : null);
  const handleCloseDetail = () => { setSelectedService(null); setRowSelection({}); };

  const servicesColumns = ServicesColumnsWrapper({ onDelete: canDeleteProduct ? handleDelete : undefined });

  const [activeTab, setActiveTab] = React.useState('details');
  const [deepLinkFilter, setDeepLinkFilter] = React.useState('');
  const deepLinkItems = deepLinkFilter
    ? services.filter(s => s.name.toLowerCase().includes(deepLinkFilter.toLowerCase()))
    : services;

  useDeepLink<Service>({
    tabMap: { 'Detalles': 'details', 'Info': 'info' },
    onFilter: (v) => setDeepLinkFilter(v),
    items: deepLinkItems,
    allItems: services,
    isLoading: isRefreshing,
    onAutoSelect: (svc) => handleRowSelect([svc]),
    setRowSelection,
    onTabChange: (id) => setActiveTab(id),
    actionMap: { 'Crear': () => setIsCreateDialogOpen(true) },
    filterDelay: 300,
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <TwoPanelLayout
        isRightPanelOpen={!!selectedService}
        onBack={handleCloseDetail}
        leftPanel={
          <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
            <CardHeader className="flex-none p-4">
              <div className="flex items-start gap-3">
                <div className="header-icon-circle mt-0.5"><Briefcase className="h-5 w-5" /></div>
                <div className="flex flex-col text-left">
                  <CardTitle className="text-lg">{tNav('ProviderProducts')}</CardTitle>
                  <CardDescription className="text-xs">{t('description')}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0 overflow-hidden p-4 bg-card">
              <ServicesTableWithCards
                services={services}
                columns={servicesColumns}
                selectedService={selectedService}
                onRowSelect={handleRowSelect}
                onRefresh={loadServices}
                isRefreshing={isRefreshing}
                onCreate={canCreateProduct ? handleCreate : undefined}
                rowSelection={rowSelection}
                setRowSelection={setRowSelection}
                statusFilter={statusFilter}
                onStatusFilterChange={handleStatusFilterChange}
                t={t}
              />
            </CardContent>
          </Card>
        }
        rightPanel={
          selectedService && (
            <Card className="h-full flex flex-col border-0 lg:border shadow-none lg:shadow-sm">
              <CardHeader data-help-id="purchases.services.section.detail" className="flex-none p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {selectedService.color
                      ? <div className="h-9 w-9 rounded-full border-2 border-white shadow flex-none" style={{ backgroundColor: selectedService.color }} />
                      : <div className="header-icon-circle flex-none"><Briefcase className="h-5 w-5" /></div>
                    }
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-lg truncate">{selectedService.name}</CardTitle>
                      <CardDescription className="text-xs">{selectedService.category}</CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 ml-2 flex-none">
                    {canDeleteProduct && (
                      <button data-help-id="purchases.services.btn.delete" type="button" title={tColumns('delete')} onClick={() => handleDelete(selectedService)} className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <button type="button" onClick={handleCloseDetail} aria-label={t('closeDetail')} title={t('closeDetail')} className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-auto p-4 pt-0">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full h-full flex flex-col">
                  <TabsList>
                    <TabsTrigger value="details">{t('tabs.details')}</TabsTrigger>
                    <TabsTrigger value="info">{t('tabs.info')}</TabsTrigger>
                  </TabsList>
                  <div className="flex-1 overflow-auto mt-4">
                    <TabsContent value="details" className="m-0">
                      <Form {...detailForm} key={selectedService.id}>
                        <form onSubmit={detailForm.handleSubmit(onDetailSubmit, onInvalidSubmit)} className="space-y-3">
                          {detailError && (
                            <Alert variant="destructive">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                              <AlertDescription>{detailError}</AlertDescription>
                            </Alert>
                          )}
                          <PurchaseServiceFormFields form={detailForm} categories={categories} onCategoryCreated={handleCategoryCreated} t={t} />
                          {canUpdateProduct && (
                            <div className="flex gap-2 pt-2">
                              <Button type="submit" disabled={isSavingDetail}>
                                {isSavingDetail ? t('createDialog.editSave') + '...' : t('createDialog.editSave')}
                              </Button>
                            </div>
                          )}
                        </form>
                      </Form>
                    </TabsContent>
                    <TabsContent value="info" className="m-0 space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-lg border border-border bg-muted/30 p-3">
                          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">{tColumns('price')}</p>
                          <p className="text-xl font-bold text-foreground">{formatServicePrice(selectedService.price, selectedService.currency, tGeneral('free'))}</p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between py-2 border-b border-border/50">
                          <span className="text-xs text-muted-foreground">{tColumns('category')}</span>
                          <span className="text-xs font-medium">{selectedService.category}</span>
                        </div>
                        <div className="flex items-center justify-between py-2 border-b border-border/50">
                          <span className="text-xs text-muted-foreground">{tColumns('isActive')}</span>
                          <Badge variant={selectedService.is_active ? 'success' : 'outline'}>
                            {selectedService.is_active ? tColumns('active') : tColumns('inactive')}
                          </Badge>
                        </div>
                      </div>
                      {selectedService.description && (
                        <div>
                          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">{t('createDialog.descriptionLabel')}</p>
                          <p className="text-sm text-foreground whitespace-pre-wrap">{selectedService.description}</p>
                        </div>
                      )}
                    </TabsContent>
                  </div>
                </Tabs>
              </CardContent>
            </Card>
          )
        }
      />

      {/* Create dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('createDialog.title')}</DialogTitle>
            <DialogDescription>{t('createDialog.description')}</DialogDescription>
          </DialogHeader>
          <Form {...createForm}>
            <form onSubmit={createForm.handleSubmit(onCreateSubmit, onInvalidSubmit)} className="flex flex-col flex-1 overflow-hidden">
              <DialogBody className="space-y-3 py-4 px-6">
                {createError && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>{t('toast.errorTitle')}</AlertTitle>
                    <AlertDescription>{createError}</AlertDescription>
                  </Alert>
                )}
                <PurchaseServiceFormFields form={createForm} categories={categories} onCategoryCreated={handleCategoryCreated} t={t} />
              </DialogBody>
              <DialogFooter>
                <Button type="submit">{t('createDialog.save')}</Button>
                <Button variant="outline" type="button" onClick={() => setIsCreateDialogOpen(false)}>{t('createDialog.cancel')}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteDialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteDialog.description', { name: deletingService?.name ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction data-help-id="purchases.services.btn.delete-confirm" onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">{t('deleteDialog.confirm')}</AlertDialogAction>
            <AlertDialogCancel>{t('deleteDialog.cancel')}</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
