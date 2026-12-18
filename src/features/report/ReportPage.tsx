import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/PageHeader';
import { toneText } from '../../components/ui/tone';
import { useToast } from '../../components/ui/useToast';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import { toUserMessage } from '../../lib/errors';
import { fetchReportData } from './api';
import { downloadBlob, buildReportPdf } from './pdf';
import { hasRecords, reportFileName, reportRange } from './report';
import { reportSchema, type ReportFormValues } from './schema';

const TYPE_OPTIONS = [
  { name: 'glucose', label: 'Glucose', tone: 'glucose' },
  { name: 'insulin', label: 'Insulin', tone: 'insulin' },
  { name: 'meals', label: 'Meals', tone: 'meal' },
] as const;

const ACCENT = {
  glucose: 'accent-glucose',
  insulin: 'accent-insulin',
  meal: 'accent-meal',
} as const;

function shiftDay(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export default function ReportPage() {
  const timeZone = currentTimeZone();
  const today = zonedDateParts(new Date().toISOString(), timeZone).date;
  const schema = useMemo(() => reportSchema(today), [today]);
  const toast = useToast();
  const [empty, setEmpty] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ReportFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      from: shiftDay(today, -6),
      to: today,
      glucose: true,
      insulin: true,
      meals: true,
    },
  });

  const generate = useMutation({
    // Nothing is cached: the data lives only for the duration of this call.
    mutationFn: async (values: ReportFormValues): Promise<boolean> => {
      const types = { glucose: values.glucose, insulin: values.insulin, meals: values.meals };
      const data = await fetchReportData(reportRange(values.from, values.to, timeZone), types);
      if (!hasRecords(data, types)) return false;
      const blob = await buildReportPdf(data, {
        from: values.from,
        to: values.to,
        types,
        timeZone,
        generatedAt: new Date(),
      });
      downloadBlob(blob, reportFileName(values.from, values.to));
      return true;
    },
    onSuccess: (created) => setEmpty(!created),
    onError: (error) => toast.show(toUserMessage(error)),
  });

  const submit = handleSubmit((values) => {
    setEmpty(false);
    generate.mutate(values);
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Report" backTo="/" />
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="From" type="date" error={errors.from?.message} {...register('from')} />
          <Field label="To" type="date" error={errors.to?.message} {...register('to')} />
        </div>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-[17px] font-medium">Include</legend>
          {TYPE_OPTIONS.map(({ name, label, tone }) => (
            <label key={name} className="flex min-h-12 items-center gap-3 text-[17px]">
              <input
                type="checkbox"
                className={`size-6 shrink-0 ${ACCENT[tone]}`}
                {...register(name)}
              />
              <span className={`font-bold ${toneText[tone]}`}>{label}</span>
            </label>
          ))}
          {errors.glucose?.message ? (
            <p role="alert" className="text-[15px] text-error">
              {errors.glucose.message}
            </p>
          ) : null}
        </fieldset>

        {empty ? (
          <p role="status" className="text-[17px] text-ink-muted">
            Nothing recorded in this period.
          </p>
        ) : null}
        <Button type="submit" loading={generate.isPending}>
          {generate.isPending ? 'Preparing…' : 'Download PDF'}
        </Button>
      </form>
    </div>
  );
}
