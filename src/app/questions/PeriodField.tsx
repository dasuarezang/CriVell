import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PencilCheck, TextField } from '../../design'

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
const BOX =
  'min-h-12 w-full border-b-2 border-graphite bg-cream/70 px-2 text-lg disabled:opacity-60'

type DateProps = {
  /** '', 'AAAA' o 'AAAA-MM' */
  value: string
  onChange: (value: string) => void
  yearLabel: string
  monthLabel: string
}

export function DateField({ value, onChange, yearLabel, monthLabel }: DateProps) {
  const { t, i18n } = useTranslation()
  const [year = '', month = ''] = value.split('-')
  // un año a medias solo vive aquí: el CV no admite fechas incompletas
  const [draft, setDraft] = useState({ from: value, year })
  if (draft.from !== value) setDraft({ from: value, year })
  const id = useId()
  const monthName = new Intl.DateTimeFormat(i18n.language, { month: 'long', timeZone: 'UTC' })
  const join = (y: string, m: string) => (y && m ? `${y}-${m}` : y)

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-year`} className="font-bold">
          {yearLabel}
        </label>
        <input
          id={`${id}-year`}
          type="text"
          inputMode="numeric"
          value={draft.year}
          onChange={(event) => {
            const typed = event.target.value.replace(/\D/g, '').slice(0, 4)
            setDraft({ from: value, year: typed })
            if (typed === '' || typed.length === 4) onChange(join(typed, month))
          }}
          onBlur={() => setDraft({ from: value, year })}
          className={BOX}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-month`} className="font-bold">
          {monthLabel}
        </label>
        <select
          id={`${id}-month`}
          value={month}
          disabled={!year}
          onChange={(event) => onChange(join(year, event.target.value))}
          className={BOX}
        >
          <option value="">{t('period.noMonth')}</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={m}>
              {monthName.format(Date.UTC(2026, i, 1))}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

type Period = { start: string; end: string; text: string }

export function PeriodField({
  value,
  onChange,
}: {
  value: Period
  onChange: (value: Period, part: keyof Period) => void
}) {
  const { t } = useTranslation()
  const current = value.end === 'present'

  return (
    <div className="flex flex-col gap-3">
      <DateField
        value={value.start}
        onChange={(start) => onChange({ ...value, start }, 'start')}
        yearLabel={t('period.startYear')}
        monthLabel={t('period.startMonth')}
      />
      <PencilCheck
        label={t('period.current')}
        checked={current}
        onChange={(checked) => onChange({ ...value, end: checked ? 'present' : '' }, 'end')}
      />
      {!current && (
        <DateField
          value={value.end}
          onChange={(end) => onChange({ ...value, end }, 'end')}
          yearLabel={t('period.endYear')}
          monthLabel={t('period.endMonth')}
        />
      )}
      <TextField
        label={t('period.text')}
        value={value.text}
        onChange={(text) => onChange({ ...value, text }, 'text')}
        placeholder={t('period.textExample')}
      />
    </div>
  )
}
