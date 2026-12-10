'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { type AgentInstructions, INSTRUCTIONS_MAX_LENGTH } from './agent-instructions';

const FIELDS = ['do', 'dont'] as const;

interface AgentInstructionsSectionProps {
    value: AgentInstructions;
    onChange: (patch: Partial<AgentInstructions>) => void;
    canUpdate: boolean;
}

/** Reglas que la clínica escribe para el agente: qué debe hacer y qué no. */
export function AgentInstructionsSection({ value, onChange, canUpdate }: AgentInstructionsSectionProps) {
    const t = useTranslations('WhatsAppAgentConfigPage.instructions');

    return (
        <Card data-help-id="system.whatsapp-agent.section.instructions">
            <CardHeader>
                <CardTitle>{t('title')}</CardTitle>
                <CardDescription>{t('description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {FIELDS.map((field) => {
                    const id = `instructions-${field}`;
                    return (
                        <div key={field} className="space-y-2" data-help-id={`system.whatsapp-agent.field.instructions-${field}`}>
                            <Label htmlFor={id}>{t(`${field}.label`)}</Label>
                            <Textarea
                                id={id}
                                aria-describedby={`${id}-help`}
                                value={value[field]}
                                onChange={(e) => onChange({ [field]: e.target.value })}
                                placeholder={t(`${field}.placeholder`)}
                                maxLength={INSTRUCTIONS_MAX_LENGTH}
                                rows={8}
                                disabled={!canUpdate}
                            />
                            <div className="flex items-start justify-between gap-4 text-sm text-muted-foreground">
                                <p id={`${id}-help`}>{t(`${field}.help`)}</p>
                                <span className="shrink-0 tabular-nums">
                                    {t('counter', { count: value[field].length, max: INSTRUCTIONS_MAX_LENGTH })}
                                </span>
                            </div>
                        </div>
                    );
                })}
                <p className="text-sm text-muted-foreground">{t('note')}</p>
            </CardContent>
        </Card>
    );
}
