import type { CSSProperties } from 'react'
import type { DailyPanchangaRow } from '../shared/dailyPanchangaSummary.ts'
import type { Language } from '../shared/language.ts'
import { MobileIcon } from './MobileNavigation.tsx'
import { mobileMessages } from './mobileLanguage.ts'

export interface DailyPeriodItem {
  id: string
  name: string
  color: string
  start: string
  end: string
  active: boolean
}

interface Props {
  rows: readonly DailyPanchangaRow[]
  periods: readonly DailyPeriodItem[]
  heading: string
  time: string
  language: Language
  open?: boolean
}

const seasonIds = new Set(['kali', 'shaka', 'ayana', 'ritu'])

function Rows({ rows }: { rows: readonly DailyPanchangaRow[] }) {
  if (!rows.length) return null
  return <dl>
    {rows.map(row => <div key={row.id}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
  </dl>
}

export default function DailyPanchangaSummary({ rows, periods, heading, time, language, open }: Props) {
  const words = mobileMessages[language]
  return <details className="mobile-hero-details" open={open}>
    <summary>
      <span>{heading}<small>{time}</small></span>
      <MobileIcon name="down" />
    </summary>
    <Rows rows={rows.filter(row => seasonIds.has(row.id))} />
    <Rows rows={rows.filter(row => !seasonIds.has(row.id))} />
    {!!periods.length && <>
      <h3>{words.dailyPeriods}</h3>
      <ol role="list">
        {periods.map(period => <li key={period.id} aria-current={period.active ? 'time' : undefined}
          style={{ '--period-color': period.color } as CSSProperties}>
          <div className="mobile-period-name">
            <strong>{period.name}</strong>
            {period.active && <span>{words.now}</span>}
          </div>
          <span>{period.start}</span><span aria-hidden="true">–</span><span>{period.end}</span>
        </li>)}
      </ol>
    </>}
  </details>
}
