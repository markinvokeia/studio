'use client';

import * as React from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { DatePickerInput } from '@/components/ui/date-picker';
import { DoctorSelector } from '@/components/ui/doctor-selector';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { UserSelector } from '@/components/ui/user-selector';

import { LabDoctorSegment } from './lab-doctor-segment';
import { LabRequestFilePicker } from './lab-request-files';
import { LAB_SEDE, type LabRequestFormValues } from './lab-request-schema';
import { LAB_TWO_COLUMNS, LabRequiredMark } from './lab-request-wizard';

import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

import type { LabAgreement, LabRequestAttachment, LabStudyOrderReferral, StudyOrderListItem, User } from '@/lib/types';

const CHANNELS = ['whatsapp', 'phone', 'email', 'in_person', 'ci_referral'] as const;
const NONE = '__none__';
const TWO_FIELDS = 'grid gap-4 [@container_(min-width:36rem)]:grid-cols-2';

export interface LabRequestOrderStepProps {
  referral: LabStudyOrderReferral | null;
  /** null = el catálogo todavía no cargó. */
  agreements: LabAgreement[] | null;
  /** Órdenes de Clínica Imagen del paciente. */
  orders: StudyOrderListItem[];
  /** La orden ya vinculada, cuando no está entre las del paciente. */
  linkedOrder: { id: string; number: string } | null;
  files: File[];
  existingFiles: LabRequestAttachment[];
  onFilesChange: (files: File[]) => void;
  onPickDoctor: (id: string, name: string) => void;
  onPickPatient: (id: string, user?: User) => void;
  /** Sin permiso para crear, no se ofrece. */
  onCreateDoctor?: (name: string) => void;
  onCreatePatient?: (name: string) => void;
  /** Campos sin completar que ya hay que marcar. */
  missingFields: ReadonlySet<string>;
  disabled?: boolean;
  /** El dictado usa el micrófono: los campos no ofrecen el suyo (el navegador permite uno). */
  isDictating?: boolean;
}

/** Paso Pedido: quién pide y para quién, cómo llegó, y lo que vale para todos los trabajos. */
export function LabRequestOrderStep({
  referral, agreements, orders, linkedOrder, files, existingFiles, onFilesChange, onPickDoctor, onPickPatient,
  onCreateDoctor, onCreatePatient, missingFields, disabled, isDictating,
}: LabRequestOrderStepProps) {
  const t = useTranslations('LabRequestsPage.form');
  const tWizard = useTranslations('LabRequestsPage.form.wizard');
  const tChannel = useTranslations('LabRequestsPage.channel');
  const tPage = useTranslations('LabRequestsPage');
  const { sedes } = useAuth();
  const form = useFormContext<LabRequestFormValues>();
  const links = useFieldArray({ control: form.control, name: 'external_links', keyName: 'key' });
  const doctorName = form.watch('doctor_name');
  const patientId = form.watch('patient_id');
  const patientName = form.watch('patient_name');

  // Al derivar, lo que trae la orden es un dato: el servidor no admite otro.
  const fixed = referral?.order;

  return (
    <div className={cn('grid gap-x-8 gap-y-8', LAB_TWO_COLUMNS)}>
      <div className="space-y-8">
        <section data-help-id="lab-requests.step.people" className="space-y-4">
          <h3 className="text-sm font-semibold">{t('sectionPeople')}</h3>
          <div className={TWO_FIELDS}>
            {fixed?.doctor_id ? (
              <FixedField label={t('doctor')} value={doctorName} hint={tWizard('fromOrder', { number: fixed.order_number })}>
                <LabDoctorSegment doctorId={fixed.doctor_id} disabled={disabled} />
              </FixedField>
            ) : (
              <FormField
                control={form.control}
                name="doctor_id"
                render={({ field }) => (
                  <FormItem data-lab-field="doctor" className="mb-0 px-0">
                    <FormLabel>{t('doctor')}<LabRequiredMark missing={missingFields.has('doctor')} /></FormLabel>
                    <FormControl>
                      <DoctorSelector
                        includeReferrers
                        value={field.value}
                        selectedDoctorName={doctorName}
                        onValueChange={(id, doctor) => onPickDoctor(id, doctor?.name ?? '')}
                        onRequestCreate={onCreateDoctor}
                        placeholder={t('doctorSearch')}
                        triggerText={t('doctorPick')}
                        className="w-full"
                        disabled={disabled}
                      />
                    </FormControl>
                    {field.value && <LabDoctorSegment doctorId={field.value} disabled={disabled} />}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {fixed?.patient_id ? (
              <FixedField
                label={t('patient')}
                value={patientName}
                hint={[fixed.patient_document && `${t('patientDocument')} ${fixed.patient_document}`, tWizard('fromOrder', { number: fixed.order_number })].filter(Boolean).join(' · ')}
              />
            ) : (
              <FormField
                control={form.control}
                name="patient_id"
                render={({ field }) => (
                  <FormItem data-lab-field="patient" className="mb-0 px-0">
                    <FormLabel>{t('patient')}<LabRequiredMark missing={missingFields.has('patient')} /></FormLabel>
                    <FormControl>
                      <UserSelector
                        filterType="PACIENTE"
                        showIdentityDocument
                        value={field.value}
                        selectedUserName={field.value ? patientName : ''}
                        onValueChange={onPickPatient}
                        onRequestCreate={onCreatePatient}
                        placeholder={t('patientSearch')}
                        triggerText={t('patientPick')}
                        className="w-full"
                        disabled={disabled}
                      />
                    </FormControl>
                    {!field.value && <FormDescription className="text-xs">{t('patientHint')}</FormDescription>}
                  </FormItem>
                )}
              />
            )}
            {!patientId && (
              <FormField
                control={form.control}
                name="patient_name"
                render={({ field }) => (
                  <FormItem className="mb-0 px-0">
                    <FormLabel>{t('patientName')}</FormLabel>
                    <FormControl><Input {...field} disabled={disabled} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {!(fixed?.patient_id && fixed.patient_document) && (
              <FormField
                control={form.control}
                name="patient_document"
                render={({ field }) => (
                  <FormItem data-lab-field="patient_document" className="mb-0 px-0">
                    <FormLabel>{t('patientDocument')}<LabRequiredMark missing={missingFields.has('patient_document')} /></FormLabel>
                    <FormControl><Input {...field} disabled={disabled} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>
        </section>

        <section data-help-id="lab-requests.step.order" className="space-y-4">
          <h3 className="text-sm font-semibold">{tWizard('orderData')}</h3>
          <div className={TWO_FIELDS}>
            <FormField
              control={form.control}
              name="channel"
              render={({ field }) => (
                <FormItem data-lab-field="channel" className="mb-0 px-0">
                  <FormLabel>{t('channel')}<LabRequiredMark missing={missingFields.has('channel')} /></FormLabel>
                  <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={disabled}>
                    <FormControl><SelectTrigger><SelectValue placeholder={t('pick')} /></SelectTrigger></FormControl>
                    <SelectContent>
                      {CHANNELS.map((c) => <SelectItem key={c} value={c}>{tChannel(c)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="sede"
              render={({ field }) => (
                <FormItem data-lab-field="sede" className="mb-0 px-0">
                  <FormLabel>{t('sede')}<LabRequiredMark missing={missingFields.has('sede')} /></FormLabel>
                  <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={disabled}>
                    <FormControl><SelectTrigger><SelectValue placeholder={t('pick')} /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value={LAB_SEDE}>{tPage('laboratory')}</SelectItem>
                      {sedes.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="required_date"
              render={({ field }) => (
                <FormItem data-lab-field="required_date" className="mb-0 px-0">
                  <FormLabel>{t('requiredDate')}</FormLabel>
                  <FormControl><DatePickerInput value={field.value} onChange={(v) => field.onChange(v ?? '')} disabled={disabled} /></FormControl>
                  <FormDescription className="text-xs">{t('requiredDateHint')}</FormDescription>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="agreement_id"
              render={({ field }) => (
                <FormItem data-lab-field="agreement" className="mb-0 px-0">
                  <FormLabel>{t('agreement')}</FormLabel>
                  <Select value={field.value || NONE} onValueChange={(v) => { if (v) field.onChange(v === NONE ? '' : v); }} disabled={disabled || !agreements}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>{t('agreementNone')}</SelectItem>
                      {(agreements ?? []).map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            {!referral && (orders.length > 0 || linkedOrder) && (
              <FormField
                control={form.control}
                name="study_order_id"
                render={({ field }) => (
                  <FormItem className="mb-0 px-0">
                    <FormLabel>{t('studyOrder')}</FormLabel>
                    <Select
                      value={field.value || NONE}
                      onValueChange={(v) => {
                        if (!v) return;
                        field.onChange(v === NONE ? '' : v);
                        if (v !== NONE && !form.getValues('channel')) form.setValue('channel', 'ci_referral', { shouldDirty: true });
                      }}
                      disabled={disabled}
                    >
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t('studyOrderNone')}</SelectItem>
                        {linkedOrder && <SelectItem value={linkedOrder.id}>{linkedOrder.number}</SelectItem>}
                        {orders.map((o) => <SelectItem key={o.id} value={o.id}>{o.order_number}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            )}
          </div>
        </section>
      </div>

      <div className="min-w-0 space-y-5 self-start rounded-xl border bg-muted/20 p-4">
        <section className="space-y-1.5">
          <h3 className="text-sm font-semibold">{t('generalFiles')}</h3>
          <p className="text-xs text-muted-foreground">{t('generalFilesHint')}</p>
          <LabRequestFilePicker helpId="lab-requests.btn.add-file" files={files} existing={existingFiles} onChange={onFilesChange} disabled={disabled} />
        </section>

        <section className="space-y-2">
          {links.fields.map((row, index) => (
            <div key={row.key} className="flex items-start gap-1">
              <div className="min-w-0 flex-1 space-y-1.5">
                <FormField
                  control={form.control}
                  name={`external_links.${index}.url`}
                  render={({ field }) => (
                    <FormItem className="mb-0 px-0">
                      <FormControl><Input placeholder="https://" aria-label={t('linkUrl')} {...field} disabled={disabled} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`external_links.${index}.label`}
                  render={({ field }) => (
                    <FormItem className="mb-0 px-0">
                      <FormControl><Input placeholder={t('linkLabel')} aria-label={t('linkLabel')} {...field} disabled={disabled} /></FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <Button type="button" variant="ghost" size="icon" className="hover:bg-destructive/10 hover:text-destructive" aria-label={t('linkRemove')} onClick={() => links.remove(index)} disabled={disabled}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" className="w-full gap-1.5" onClick={() => links.append({ url: '', label: '', item_id: '' })} disabled={disabled}>
            <Link2 className="h-4 w-4" aria-hidden="true" />
            {t('linkAdd')}
          </Button>
        </section>

        <FormField
          control={form.control}
          name="internal_notes"
          render={({ field }) => (
            <FormItem data-lab-field="notes" className="mb-0 px-0">
              <FormLabel>{t('notes')}</FormLabel>
              <FormControl><Textarea rows={3} {...field} disabled={disabled} disableSpeechInput={isDictating} /></FormControl>
              <FormDescription className="text-xs">{t('notesHint')}</FormDescription>
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}

/** Un dato que trae la orden y acá no se cambia. */
function FixedField({ label, value, hint, children }: { label: string; value: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{label}</p>
      <p className="break-words text-base">{value || '—'}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {children}
    </div>
  );
}
