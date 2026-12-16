import { Fragment } from 'react'
import type { TimeFormat } from '../settings/settings.ts'
import type { ClockDraft } from '../shared/clockTime.ts'
import type { MessageCopy } from '../shared/language.ts'

interface Props {
  value: ClockDraft
  format: TimeFormat
  copy: MessageCopy
  onChange: (value: ClockDraft) => void
  idPrefix?: string
  invalid?: boolean
}

export default function ClockFields({ value, format, copy, onChange, idPrefix = '', invalid }: Props) {
  const fields = [
    ['hour', copy.hourShort], ['minute', copy.minuteShort], ['second', copy.secondShort],
  ] as const
  return <div className="clock-fields">
    <div className="clock-numbers">
      {fields.map(([field, placeholder]) => <Fragment key={field}>
        {field !== 'hour' && <span aria-hidden="true">:</span>}
        <input id={idPrefix + field} name={field} value={value[field]} onChange={event => onChange({ ...value, [field]: event.target.value })}
          autoComplete="off" inputMode="numeric" maxLength={2} required={field !== 'second'}
          aria-label={field === 'second' ? `${copy.second} (${copy.optional})` : copy[field]}
          aria-invalid={invalid || undefined} placeholder={placeholder} />
      </Fragment>)}
    </div>
    {format === '12h' && <select id={idPrefix + 'period'} name="period" value={value.period} aria-label={copy.clockPeriod}
      onChange={event => onChange({ ...value, period: event.target.value === 'pm' ? 'pm' : 'am' })}>
      <option value="am">{copy.am}</option><option value="pm">{copy.pm}</option>
    </select>}
  </div>
}
