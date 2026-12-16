import { useEffect, useRef, useState } from 'react'
import { formatDateParts, parseDateEntry, shouldPreserveDateDraft } from '../shared/dateFormat.ts'
import type { DateFormat } from '../settings/settings.ts'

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
    setDraft(current => shouldPreserveDateDraft(current, value, format, changed) ? current : display(value, format, locale))
  }, [value, format, locale])
  return <input id={id} name="date" value={draft} required aria-invalid={invalid || undefined}
    placeholder={format === 'dmy' ? 'DD/MM/YYYY' : 'MM/DD/YYYY'} autoComplete="off"
    onChange={event => { const next = event.target.value; setDraft(next); onChange(parseDateEntry(next, format)) }} />
}
