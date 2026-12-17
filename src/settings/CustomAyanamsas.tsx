import { useState, type FormEvent } from 'react'
import { defaultAyanamsaMethod, isAyanamsaMethod, parseAyanamsaCorrection, type AyanamsaMethod, type CustomAyanamsa } from '../astro/ayanamsa.ts'
import { ayanamsaLabel } from '../shared/ayanamsaLabels.ts'
import type { MessageCopy } from '../shared/language.ts'
import AyanamsaOptions from './AyanamsaOptions.tsx'
import type { Digits } from './settings.ts'

interface Draft {
  name: string
  base: AyanamsaMethod
  direction: 'add' | 'subtract'
  degrees: string
  minutes: string
  seconds: string
}

const emptyDraft: Draft = { name: '', base: defaultAyanamsaMethod, direction: 'add', degrees: '', minutes: '', seconds: '' }
const correctionFields = [['degrees', 'correctionDegrees'], ['minutes', 'correctionMinutes'], ['seconds', 'correctionSeconds']] as const

function splitCorrection(correction: number) {
  const milliarcseconds = Math.round(Math.abs(correction) * 1000)
  return [Math.floor(milliarcseconds / 3_600_000), Math.floor(milliarcseconds / 60_000) % 60, milliarcseconds % 60_000 / 1000]
}

export default function CustomAyanamsas({ copy, digits, customs, onChange }:
  { copy: MessageCopy; digits: Digits; customs: CustomAyanamsa[]; onChange: (customs: CustomAyanamsa[]) => void }) {
  const [draft, setDraft] = useState(emptyDraft)
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState<'invalidAyanamsaName' | 'duplicateAyanamsa' | 'invalidAyanamsaCorrection' | ''>('')
  const number = new Intl.NumberFormat(undefined, { numberingSystem: digits, maximumFractionDigits: 3 })

  function update(next: Partial<typeof draft>) {
    setDraft(current => ({ ...current, ...next }))
    setError('')
  }

  function reset() {
    setDraft(emptyDraft)
    setEditing(null)
    setError('')
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = draft.name.trim()
    const amount = parseAyanamsaCorrection(draft.degrees, draft.minutes, draft.seconds)
    if (!name) return setError('invalidAyanamsaName')
    if (customs.some(item => item.id !== editing && item.name.toLowerCase() === name.toLowerCase())) return setError('duplicateAyanamsa')
    if (amount === null) return setError('invalidAyanamsaCorrection')
    const entry = { id: editing ?? `custom:${crypto.randomUUID()}`, name, base: draft.base,
      correctionArcseconds: draft.direction === 'subtract' && amount ? -amount : amount }
    onChange(editing === null ? [...customs, entry] : customs.map(item => item.id === editing ? entry : item))
    reset()
  }

  function edit(item: CustomAyanamsa) {
    const [degrees, minutes, seconds] = splitCorrection(item.correctionArcseconds).map(String)
    setEditing(item.id)
    update({ name: item.name, base: item.base, direction: item.correctionArcseconds < 0 ? 'subtract' : 'add', degrees, minutes, seconds })
    document.getElementById('ayanamsa-name')?.focus()
  }

  function correctionLabel(correction: number) {
    const [degrees, minutes, seconds] = splitCorrection(correction).map(value => number.format(value))
    return `${correction < 0 ? '−' : '+'}${degrees}° ${minutes}′ ${seconds}″`
  }

  return <section className="panel panel-content custom-ayanamsas" aria-labelledby="custom-ayanamsa-title">
    <h2 id="custom-ayanamsa-title">{copy.customAyanamsas}</h2>
    <form className="custom-ayanamsa-form" onSubmit={save} autoComplete="off">
      <div>
        <label htmlFor="ayanamsa-name">{copy.name}</label>
        <input id="ayanamsa-name" value={draft.name} maxLength={80} onChange={event => update({ name: event.target.value })} />
      </div>
      <div>
        <label htmlFor="ayanamsa-base">{copy.ayanamsaBase}</label>
        <select id="ayanamsa-base" value={draft.base} onChange={event => {
          const base = event.target.value
          if (isAyanamsaMethod(base)) update({ base })
        }}><AyanamsaOptions copy={copy} /></select>
      </div>
      <fieldset className="ayanamsa-correction">
        <legend>{copy.ayanamsaCorrection}</legend>
        <select aria-label={copy.ayanamsaCorrection} value={draft.direction}
          onChange={event => update({ direction: event.target.value === 'subtract' ? 'subtract' : 'add' })}>
          <option value="add">{copy.addCorrection}</option><option value="subtract">{copy.subtractCorrection}</option>
        </select>
        {correctionFields.map(([field, label]) => <div key={field}>
          <label htmlFor={`ayanamsa-${field}`}>{copy[label]}</label>
          <input id={`ayanamsa-${field}`} inputMode={field === 'seconds' ? 'decimal' : 'numeric'} placeholder={number.format(0)}
            value={draft[field]} onChange={event => update({ [field]: event.target.value })} />
        </div>)}
      </fieldset>
      {error && <p className="form-error" role="alert">{copy[error]}</p>}
      <div className="custom-ayanamsa-actions">
        <button className="button primary" type="submit">{editing === null ? copy.addAyanamsa : copy.savePlace}</button>
        {editing !== null && <button className="button" type="button" onClick={reset}>{copy.cancelEdit}</button>}
      </div>
    </form>
    {customs.length > 0 && <ul className="custom-ayanamsa-list">
      {customs.map(item => <li key={item.id}>
        <div><strong>{item.name}</strong><small>{ayanamsaLabel(copy, item.base)} · {correctionLabel(item.correctionArcseconds)}</small></div>
        <div className="custom-ayanamsa-actions">
          <button className="button" type="button" aria-label={`${copy.editPlace} ${item.name}`} onClick={() => edit(item)}>{copy.editPlace}</button>
          <button className="button" type="button" aria-label={`${copy.removeAyanamsa} ${item.name}`} onClick={() => {
            if (editing === item.id) reset()
            onChange(customs.filter(custom => custom.id !== item.id))
          }}>{copy.removePlace}</button>
        </div>
      </li>)}
    </ul>}
  </section>
}
