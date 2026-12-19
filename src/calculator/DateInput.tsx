import { useEffect, useRef, useState } from 'react'
import { formatDateParts, parseDateEntry, shouldPreserveDateDraft } from '../shared/dateFormat.ts'
import { maxBirthYear, minBirthYear } from '../astro/birth.ts'
import type { DateFormat } from '../settings/settings.ts'

const pickerLabels: Record<string, string> = { en: 'Open calendar', kn: 'ಕ್ಯಾಲೆಂಡರ್ ತೆರೆಯಿರಿ', hi: 'कैलेंडर खोलें' }
const placeholders: Record<string, Record<DateFormat, string>> = {
  en: { dmy: 'DD Mon YYYY', mdy: 'Mon DD, YYYY' }, kn: { dmy: 'ದಿನ ತಿಂಗಳು ವರ್ಷ', mdy: 'ತಿಂಗಳು ದಿನ, ವರ್ಷ' }, hi: { dmy: 'दिन माह वर्ष', mdy: 'माह दिन, वर्ष' },
}
const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/

interface Props { id?: string; value: string; format: DateFormat; locale: string; invalid: boolean; onChange: (value: string) => void }

function display(value: string, format: DateFormat, locale: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? formatDateParts({ year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }, format, locale) : ''
}

export default function DateInput({ id = 'date', value, format, locale, invalid, onChange }: Props) {
  const [draft, setDraft] = useState(() => display(value, format, locale))
  const previous = useRef({ format, locale })
  useEffect(() => {
    const changed = previous.current.format !== format || previous.current.locale !== locale
    previous.current = { format, locale }
    setDraft(current => shouldPreserveDateDraft(current, value, format, changed, locale) ? current : display(value, format, locale))
  }, [value, format, locale])
  const pickerValue = isoDate.test(value) ? value : ''
  return <div className="date-field">
    <input id={id} name="date" value={draft} required aria-invalid={invalid || undefined}
      placeholder={(placeholders[locale.slice(0, 2)] ?? placeholders.en)[format]} autoComplete="off"
      onChange={event => { const next = event.target.value; setDraft(next); onChange(parseDateEntry(next, format, locale)) }} />
    <span className="date-picker">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />
      </svg>
      <input type="date" tabIndex={-1} value={pickerValue} min={`${minBirthYear}-01-01`} max={`${maxBirthYear}-12-31`}
        aria-label={pickerLabels[locale.slice(0, 2)] ?? pickerLabels.en}
        onClick={event => { try { event.currentTarget.showPicker() } catch { /* the browser opens its own picker */ } }}
        onChange={event => {
          const next = event.target.value
          if (!isoDate.test(next)) return
          setDraft(display(next, format, locale))
          onChange(next)
        }} />
    </span>
  </div>
}
