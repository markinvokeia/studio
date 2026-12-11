'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, Minus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

export type SedeOption = { id: string; name: string };

/** Extra props (id, aria-*) come from FormControl and go to the trigger button. */
interface SedeMultiSelectorProps extends Omit<React.ComponentPropsWithoutRef<typeof Button>, 'value' | 'onChange' | 'children'> {
    values?: string[];
    onValuesChange: (sedeIds: string[], sedes: SedeOption[]) => void;
    /** Branches to choose from; the clinic's active ones by default. */
    sedes?: SedeOption[];
    placeholder?: string;
    triggerText?: string;
    emptyText?: string;
    /** Adds an "all branches" row and lists the chosen names in the trigger. */
    withSelectAll?: boolean;
}

function CheckMark({ checked }: { checked: boolean | 'indeterminate' }) {
    return (
        <span
            aria-hidden
            className={cn(
                'mr-2 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-current',
                checked && 'bg-primary text-primary-foreground dark:bg-foreground dark:text-background',
            )}
        >
            {checked === 'indeterminate' ? <Minus className="h-3 w-3" /> : checked && <Check className="h-3 w-3" />}
        </span>
    );
}

export const SedeMultiSelector = React.forwardRef<HTMLButtonElement, SedeMultiSelectorProps>(({
    values,
    onValuesChange,
    sedes: sedesProp,
    placeholder,
    triggerText,
    emptyText,
    withSelectAll = false,
    className,
    disabled = false,
    ...props
}, ref) => {
    const t = useTranslations('SedeMultiSelector');
    const { sedes: activeSedes } = useAuth();
    const sedes: SedeOption[] = sedesProp ?? activeSedes;
    const ids = values ?? [];

    const [open, setOpen] = React.useState(false);

    const nameOf = (id: string) => sedes.find((sede) => sede.id === id)?.name;
    const allSelected = sedes.length > 0 && sedes.every((sede) => ids.includes(sede.id));

    const emit = (nextIds: string[]) => {
        onValuesChange(nextIds, sedes.filter((sede) => nextIds.includes(sede.id)).map(({ id, name }) => ({ id, name })));
    };

    const placeholderLabel = triggerText ?? t('trigger');
    const triggerLabel = ids.length === 0
        ? placeholderLabel
        : withSelectAll
            ? (allSelected ? t('all') : ids.map((id) => nameOf(id) ?? id).join(', '))
            : ids.length === 1
                ? (nameOf(ids[0]) ?? placeholderLabel)
                : t('selectedCount', { count: ids.length });

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    ref={ref}
                    type="button"
                    variant="outline"
                    role="combobox"
                    {...props}
                    aria-expanded={open}
                    className={cn(
                        'w-full justify-between',
                        // Every chosen name must be readable, also in view mode.
                        withSelectAll && 'h-auto min-h-10 whitespace-normal text-left',
                        ids.length === 0 && 'text-muted-foreground',
                        className,
                    )}
                    disabled={disabled}
                >
                    <span className={withSelectAll ? 'min-w-0 break-words' : 'truncate block'}>{triggerLabel}</span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command>
                    <CommandInput placeholder={placeholder ?? t('search')} />
                    <CommandList>
                        <CommandEmpty>{emptyText ?? t('empty')}</CommandEmpty>
                        {withSelectAll && sedes.length > 0 && (
                            <>
                                <CommandGroup>
                                    <CommandItem value={t('all')} className="font-medium" onSelect={() => emit(allSelected ? [] : sedes.map((sede) => sede.id))}>
                                        <CheckMark checked={allSelected || (ids.length > 0 && 'indeterminate')} />
                                        <span className="truncate">{t('all')}</span>
                                    </CommandItem>
                                </CommandGroup>
                                <CommandSeparator />
                            </>
                        )}
                        <CommandGroup>
                            {sedes.map((sede) => {
                                const isChecked = ids.includes(sede.id);
                                return (
                                    <CommandItem
                                        key={sede.id}
                                        value={`${sede.name} ${sede.id}`}
                                        aria-checked={isChecked}
                                        onSelect={() => emit(isChecked ? ids.filter((id) => id !== sede.id) : [...ids, sede.id])}
                                    >
                                        <CheckMark checked={isChecked} />
                                        <span className="truncate">{sede.name}</span>
                                    </CommandItem>
                                );
                            })}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
});
SedeMultiSelector.displayName = 'SedeMultiSelector';

export default SedeMultiSelector;
