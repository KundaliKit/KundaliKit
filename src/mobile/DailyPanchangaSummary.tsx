import type { CSSProperties, ReactNode } from 'react'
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
  // The span in ghatis and vighatis since sunrise.
  ghati?: string
  active: boolean
}

export interface DailyEventItem {
  id: 'sunrise' | 'sunset' | 'moonrise' | 'moonset'
  label: string
  value: string
  detail?: string
}

interface Props {
  rows: readonly DailyPanchangaRow[]
  events: readonly DailyEventItem[]
  periods: readonly DailyPeriodItem[]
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

export default function DailyPanchangaSummary({ rows, events, periods, language, open }: Props): ReactNode {
  const words = mobileMessages[language]
  return <>
    <div className="mobile-hero-facts">
      <Rows rows={rows.filter(row => seasonIds.has(row.id))} />
      <Rows rows={rows.filter(row => !seasonIds.has(row.id))} />
    </div>
    <details className="mobile-hero-details" open={open}>
      <summary>
        <span>{words.dailyPeriods}</span>
        <MobileIcon name="down" />
      </summary>
      <dl className="mobile-hero-events">
        {events.map(event => <div key={event.id}>
          <dt><MobileIcon name={event.id} />{event.label}</dt>
          <dd>{event.value}{event.detail && <small>{event.detail}</small>}</dd>
        </div>)}
      </dl>
      {!!periods.length && <ol role="list">
        {periods.map(period => <li key={period.id} aria-current={period.active ? 'time' : undefined}
          style={{ '--period-color': period.color } as CSSProperties}>
          <div className="mobile-period-name">
            <strong>{period.name}</strong>
            {period.active && <span>{words.now}</span>}
          </div>
          <span>{period.start}</span><span aria-hidden="true">–</span><span>{period.end}</span>
          {period.ghati && <small className="mobile-period-ghati">{period.ghati}</small>}
        </li>)}
      </ol>}
    </details>
  </>
}
