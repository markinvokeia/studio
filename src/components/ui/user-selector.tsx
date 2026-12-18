'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { DuplicateContactDialog, UniqueConflictDialog } from '@/components/patients/duplicate-contact-dialog';
import { PERSON_NAME_ISSUE_MESSAGES, resolveDependencyErrorCode } from '@/components/patients/patient-form-utils';
import { ResponsibleMatchHint } from '@/components/patients/responsible-match-hint';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/ui/phone-input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PATIENTS_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useToast } from '@/hooks/use-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { DuplicateContactOwners, UniqueConflict, User } from '@/lib/types';
import { formatPhoneNumber } from '@/lib/phone-text';
import { getPersonNameIssue, normalizePersonName } from '@/lib/person-name';
import { cn } from '@/lib/utils';
import { api, REQUEST_TIMEOUT_MS } from '@/services/api';
import { extractCreatedUserId } from '@/services/users';
import { Check, ChevronsUpDown, Loader2, Plus } from 'lucide-react';

interface UserSelectorProps {
    filterType?: 'PACIENTE' | 'PROVEEDOR';
    isSales?: boolean;
    value?: string;
    selectedUserName?: string;
    onValueChange?: (userId: string, user?: User) => void;
    placeholder?: string;
    triggerText?: string;
    className?: string;
    disabled?: boolean;
    /** Marca el campo como inválido (borde rojo). `FormControl` lo pasa solo. */
    'aria-invalid'?: React.AriaAttributes['aria-invalid'];
    openCreateToken?: number;
    /** When provided, "create new" delegates to this callback (e.g. to open a
     *  full patient form dialog) instead of the built-in inline mini-form.
     *  Receives the current search query as name prefill. */
    onRequestCreate?: (name: string) => void;
    /** Adds an identity-document field to the inline mini-form. Off by default so
     *  the existing call sites keep the same three fields. Used by the study-order
     *  form, where the referring dentist identifies the patient by CI. */
    showIdentityDocument?: boolean;
    /** Arranca con la lista abierta (el host lo muestra al tocar "Buscar"). */
    defaultOpen?: boolean;
}

export function UserSelector({
    filterType = 'PACIENTE',
    isSales = true,
    value,
    selectedUserName,
    onValueChange,
    placeholder: placeholderProp,
    triggerText: triggerTextProp,
    className,
    disabled = false,
    'aria-invalid': ariaInvalid,
    openCreateToken,
    onRequestCreate,
    showIdentityDocument = false,
    defaultOpen = false,
}: UserSelectorProps) {
    const t = useTranslations();
    const placeholder = placeholderProp ?? t('EntitySelectors.searchPlaceholder');
    const triggerText = triggerTextProp ?? t('EntitySelectors.selectTrigger');
    const { toast } = useToast();
    const { hasPermission } = usePermissions();
    // Poner a otra ficha a cargo del paciente nuevo la modifica; proveedores no aplica.
    const canAdoptDependents = filterType === 'PACIENTE' && hasPermission(PATIENTS_PERMISSIONS.UPDATE);
    const [open, setOpen] = React.useState(defaultOpen);
    const [searchQuery, setSearchQuery] = React.useState('');
    const [users, setUsers] = React.useState<User[]>([]);
    const [selectedUserCache, setSelectedUserCache] = React.useState<User | null>(null);
    const [isLoading, setIsLoading] = React.useState(false);
    const [isCreating, setIsCreating] = React.useState(false);
    const [isSaving, setIsSaving] = React.useState(false);
    const [createName, setCreateName] = React.useState('');
    const [createPhone, setCreatePhone] = React.useState('');
    const [createEmail, setCreateEmail] = React.useState('');
    const [createDocument, setCreateDocument] = React.useState('');
    const [createError, setCreateError] = React.useState<string | null>(null);
    // Otro paciente ya usa este teléfono/correo: se pide confirmación antes de crear.
    const [duplicateOwners, setDuplicateOwners] = React.useState<DuplicateContactOwners | null>(null);
    // Dato que no se puede repetir: modal en vez de texto inline.
    const [uniqueConflict, setUniqueConflict] = React.useState<UniqueConflict | null>(null);
    const searchQueryRef = React.useRef(searchQuery);
    const lastOpenCreateTokenRef = React.useRef(openCreateToken);

    React.useEffect(() => {
        searchQueryRef.current = searchQuery;
        setIsCreating(false);
    }, [searchQuery]);

    React.useEffect(() => {
        if (openCreateToken === undefined) return;
        if (lastOpenCreateTokenRef.current === openCreateToken) return;
        lastOpenCreateTokenRef.current = openCreateToken;
        if (onRequestCreate) {
            onRequestCreate(searchQueryRef.current.trim());
            return;
        }
        setOpen(true);
        setCreateName(searchQueryRef.current.trim());
        setCreatePhone('');
        setCreateEmail('');
        setCreateError(null);
        setIsCreating(true);
    }, [openCreateToken, onRequestCreate]);

    const handleOpenChange = (nextOpen: boolean) => {
        // La advertencia de contacto repetido se abre encima: no perder lo tecleado.
        if (!nextOpen && (duplicateOwners || uniqueConflict || isSaving)) return;
        if (!nextOpen) {
            setIsCreating(false);
            setCreateName('');
            setCreatePhone('');
            setCreateEmail('');
            setCreateError(null);
        }
        setOpen(nextOpen);
    };

    React.useEffect(() => {
        const handler = setTimeout(async () => {
            setIsLoading(true);
            try {
                const params: Record<string, string> = { filter_type: filterType };
                if (searchQuery.trim()) params.search = searchQuery.trim();
                const data = await api.get(API_ROUTES.USERS, params);
                let usersData: any[] = [];
                if (Array.isArray(data) && data.length > 0) {
                    const first = data[0];
                    usersData = first.json?.data || first.data || [];
                } else if (data?.data) {
                    usersData = data.data;
                }
                setUsers(usersData.map((u: any): User => ({
                    id: String(u.id),
                    name: u.name || t('EntitySelectors.noName'),
                    email: u.email || '',
                    phone_number: u.phone_number || '',
                    // El backend lo devuelve y hay pantallas que lo precargan al
                    // elegir a alguien; sin esto se perdía acá y llegaba vacío.
                    identity_document: u.identity_document || '',
                    is_active: u.is_active ?? true,
                    avatar: '',
                    doctor_id: u.doctor_id ? String(u.doctor_id) : null,
                    doctor_name: u.doctor_name || undefined,
                    is_dependent: u.is_dependent ?? u.is_dependant ?? false,
                    responsible_contact_id: u.responsible_contact_id ? String(u.responsible_contact_id) : undefined,
                    responsible_contact_name: u.responsible_contact_name || undefined,
                    responsible_phone_number: u.responsible_phone_number || undefined,
                    matched_by_responsible: u.matched_by_responsible === true,
                })));
            } catch {
                setUsers([]);
            } finally {
                setIsLoading(false);
            }
        }, 300);
        return () => clearTimeout(handler);
    }, [searchQuery, filterType, t]);

    const fallbackSelectedUser = React.useMemo<User | undefined>(() => {
        if (!value || !selectedUserName) return undefined;
        return { id: value, name: selectedUserName, email: '', phone_number: '', is_active: true, avatar: '' };
    }, [value, selectedUserName]);

    const selectedUser = React.useMemo(() => {
        const fromResults = users.find(u => u.id === value);
        if (fromResults) return fromResults;
        if (selectedUserCache?.id === value) return selectedUserCache;
        return fallbackSelectedUser;
    }, [fallbackSelectedUser, selectedUserCache, users, value]);

    React.useEffect(() => {
        const fromResults = users.find(u => u.id === value);
        if (fromResults) setSelectedUserCache(fromResults);
        else if (!value) setSelectedUserCache(null);
    }, [users, value]);

    const handleSelect = (user: User) => {
        setSelectedUserCache(user);
        onValueChange?.(user.id, user);
        setOpen(false);
        setSearchQuery('');
        setIsCreating(false);
    };

    const handleStartCreate = () => {
        if (onRequestCreate) {
            onRequestCreate(searchQuery.trim());
            setOpen(false);
            setSearchQuery('');
            return;
        }
        setCreateName(searchQuery.trim());
        setCreatePhone('');
        setCreateEmail('');
        setCreateDocument('');
        setCreateError(null);
        setIsCreating(true);
    };

    const handleCreateUser = async (confirmDuplicates = false, adoptDependentIds: string[] = []) => {
        const name = normalizePersonName(createName);
        if (!name) return;
        // Proveedores son empresas ("Dental 2000 S.A."): la regla de nombre es solo para pacientes.
        const nameIssue = filterType === 'PACIENTE' ? getPersonNameIssue(name) : null;
        if (nameIssue) {
            setCreateError(t(PERSON_NAME_ISSUE_MESSAGES[nameIssue]));
            return;
        }
        setIsSaving(true);
        setCreateError(null);
        try {
            const responseData = await api.post(API_ROUTES.USERS_UPSERT, {
                name,
                phone: createPhone.trim() || '',
                email: createEmail.trim() || '',
                // Sólo viaja si el llamador pidió el campo: así el payload de los
                // demás usos del selector no cambia.
                ...(showIdentityDocument && createDocument.trim()
                    ? { identity_document: createDocument.trim() }
                    : {}),
                filter_type: filterType,
                is_sales: isSales,
                is_active: true,
                ...(confirmDuplicates ? { confirm_duplicates: true } : {}),
                ...(adoptDependentIds.length ? { adopt_dependent_ids: adoptDependentIds } : {}),
            }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });

            const errPayload = responseData?.error;
            if (errPayload?.code === 'duplicate_contact' && errPayload.owners) {
                setDuplicateOwners(errPayload.owners);
                return;
            }
            if (errPayload?.code === 'unique_conflict') {
                setUniqueConflict({ conflictedFields: errPayload.conflictedFields ?? [], owners: errPayload.owners ?? {} });
                return;
            }
            if (errPayload?.code === 'invalid_name') {
                setCreateError(t('UsersPage.createDialog.validation.nameInvalid'));
                return;
            }
            const dependencyError = resolveDependencyErrorCode(errPayload?.code, t);
            if (dependencyError) {
                setCreateError(dependencyError);
                return;
            }
            if (errPayload) {
                setCreateError(t('EntitySelectors.invalidData'));
                return;
            }
            if (adoptDependentIds.length > 0) {
                toast({
                    title: t('DuplicateContact.adopt.successTitle'),
                    description: t('DuplicateContact.adopt.successDescription', { count: adoptDependentIds.length }),
                });
            }

            const params: Record<string, string> = { filter_type: filterType, search: name };
            const data = await api.get(API_ROUTES.USERS, params);
            let usersData: any[] = [];
            if (Array.isArray(data) && data.length > 0) {
                const first = data[0];
                usersData = first.json?.data || first.data || [];
            } else if (data?.data) {
                usersData = data.data;
            }
            const newUsers = usersData.map((u: any): User => ({
                id: String(u.id),
                name: u.name || t('EntitySelectors.noName'),
                email: u.email || '',
                phone_number: u.phone_number || '',
                identity_document: u.identity_document || '',
                is_active: u.is_active ?? true,
                avatar: '',
                doctor_id: u.doctor_id ? String(u.doctor_id) : null,
                doctor_name: u.doctor_name || undefined,
            }));
            setUsers(newUsers);

            // Por id primero: con homónimos, el nombre podría seleccionar a otra persona.
            const createdId = extractCreatedUserId(responseData);
            const created = newUsers.find((u: User) => u.id === createdId)
                || newUsers.find((u: User) => u.name.toLowerCase() === name.toLowerCase())
                || newUsers[0];
            if (created) handleSelect(created);
        } catch (err: any) {
            const errPayload = err?.response?.error || err?.data?.error || err?.error;
            if (errPayload?.code === 'duplicate_contact' && errPayload.owners) {
                setDuplicateOwners(errPayload.owners);
            } else if (errPayload?.code === 'unique_conflict') {
                setUniqueConflict({ conflictedFields: errPayload.conflictedFields ?? [], owners: errPayload.owners ?? {} });
            } else if (errPayload?.code === 'invalid_name') {
                setCreateError(t('UsersPage.createDialog.validation.nameInvalid'));
            } else {
                setCreateError(resolveDependencyErrorCode(errPayload?.code, t) ?? t('EntitySelectors.invalidData'));
            }
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <>
        <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    role="combobox"
                    aria-invalid={ariaInvalid}
                    className={cn('w-full justify-between', !value && 'text-muted-foreground', className)}
                    disabled={disabled}
                >
                    {value && selectedUser
                        ? <span className="truncate block">{selectedUser.name}</span>
                        : triggerText}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command shouldFilter={false}>
                    <CommandInput
                        placeholder={placeholder}
                        value={searchQuery}
                        onValueChange={setSearchQuery}
                    />
                    <CommandList>
                        {isLoading ? (
                            <div className="flex items-center justify-center p-4">
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                <span className="text-sm text-muted-foreground">{t('EntitySelectors.searching')}</span>
                            </div>
                        ) : (
                            <>
                                {users.length > 0 && (
                                    <CommandGroup>
                                        {users.map(user => (
                                            <CommandItem
                                                key={user.id}
                                                // Único por persona: con el nombre solo, dos homónimos se resaltan juntos.
                                                value={`${user.name} ${user.id}`}
                                                onSelect={() => handleSelect(user)}
                                            >
                                                <Check className={cn('mr-2 h-4 w-4', value === user.id ? 'opacity-100' : 'opacity-0')} />
                                                <div className="flex flex-col truncate">
                                                    <span className="truncate">{user.name}</span>
                                                    {user.phone_number && (
                                                        <span className="text-xs text-muted-foreground truncate">{formatPhoneNumber(user.phone_number)}</span>
                                                    )}
                                                    <ResponsibleMatchHint user={user} />
                                                </div>
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                )}

                                {users.length === 0 && !isCreating && (
                                    <p className="py-5 text-center text-sm text-muted-foreground">
                                        {t('EntitySelectors.noResults')}
                                    </p>
                                )}

                                {/* Crear: al buscar algo, o cuando no hay nadie para elegir aunque no se haya escrito nada. */}
                                {(searchQuery.trim() || isCreating || users.length === 0) && (
                                    <div className={cn('border-t', users.length === 0 && !isCreating && 'border-t-0')}>
                                        {isCreating ? (
                                            <div className="p-2 space-y-1.5">
                                                <p className="text-xs text-muted-foreground px-1">
                                                    {t(filterType === 'PROVEEDOR' ? 'EntitySelectors.newSupplier' : 'EntitySelectors.newPatient')}
                                                </p>
                                                <Input
                                                    value={createName}
                                                    onChange={e => { setCreateName(e.target.value); setCreateError(null); }}
                                                    placeholder={t('EntitySelectors.namePlaceholder')}
                                                    className="h-7 text-sm"
                                                    autoFocus
                                                />
                                                {showIdentityDocument && (
                                                    <Input
                                                        value={createDocument}
                                                        onChange={e => { setCreateDocument(e.target.value); setCreateError(null); }}
                                                        placeholder="Cédula de identidad"
                                                        className="h-7 text-sm"
                                                    />
                                                )}
                                                {/* El selector de país vive en un portal, pero sus teclas llegan por React al
                                                    Command de afuera: sin cortarlas, Enter elegiría un paciente de la lista. */}
                                                <div onKeyDown={e => e.stopPropagation()}>
                                                    <PhoneInput
                                                        value={createPhone}
                                                        onChange={phone => { setCreatePhone(phone); setCreateError(null); }}
                                                        aria-label={t('EntitySelectors.phonePlaceholder')}
                                                        className="[&>div]:min-h-7 [&_[role=combobox]]:px-2 [&_input]:h-7"
                                                    />
                                                </div>
                                                <Input
                                                    value={createEmail}
                                                    onChange={e => { setCreateEmail(e.target.value); setCreateError(null); }}
                                                    placeholder={t('EntitySelectors.emailPlaceholder')}
                                                    className="h-7 text-sm"
                                                />
                                                {createError && (
                                                    <p className="text-xs text-destructive px-1">{createError}</p>
                                                )}
                                                <div className="flex justify-end pt-0.5">
                                                    <Button
                                                        size="sm"
                                                        className="bg-green-600 hover:bg-green-700 text-white shrink-0"
                                                        onClick={() => void handleCreateUser()}
                                                        disabled={isSaving || !createName.trim()}
                                                        type="button"
                                                    >
                                                        {isSaving && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                                                        {t('EntitySelectors.save')}
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button
                                                className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent cursor-pointer text-left"
                                                onClick={handleStartCreate}
                                                type="button"
                                            >
                                                <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                                <span className="truncate">
                                                    {searchQuery.trim()
                                                        ? t('EntitySelectors.createNamed', { name: searchQuery.trim() })
                                                        : t(filterType === 'PROVEEDOR' ? 'EntitySelectors.createSupplier' : 'EntitySelectors.createPatient')}
                                                </span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
        <DuplicateContactDialog
            owners={duplicateOwners}
            onCancel={() => setDuplicateOwners(null)}
            onConfirm={() => {
                setDuplicateOwners(null);
                void handleCreateUser(true);
            }}
            onAdopt={canAdoptDependents ? (ids) => {
                setDuplicateOwners(null);
                // Si otra ficha sigue compartiendo el teléfono, ya se la mostró: no se vuelve a preguntar.
                void handleCreateUser(true, ids);
            } : undefined}
        />
        <UniqueConflictDialog
            conflict={uniqueConflict}
            onClose={() => setUniqueConflict(null)}
            onAdopt={canAdoptDependents ? (ids) => {
                setUniqueConflict(null);
                void handleCreateUser(false, ids);
            } : undefined}
        />
        </>
    );
}

export default UserSelector;
