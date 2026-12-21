import { useState } from 'react'
import { drivers, lifeAreas, type LifeArea, type Outlook, type OutlookMonth, type OutlookOptions } from '../astro/outlook.ts'
import { reasonText, type Words } from './format.ts'
import WhyTree from './WhyTree.tsx'

interface Props {
  outlook: Outlook
  month: OutlookMonth
  area: LifeArea | null
  onArea: (area: LifeArea | null) => void
  options: OutlookOptions
  words: Words
}

/** The strongest forces behind one area or the whole month, then every branch of the reasoning. */
export default function WhyPanel({ outlook, month, area, onArea, options, words }: Props) {
  const { copy } = words
  // Null keeps the tree's own default: the Dasha and transit layers open.
  const [treeOpen, setTreeOpen] = useState<boolean | null>(null)
  const driving = drivers(outlook.natal, month, area ?? undefined, options).filter(driver => Math.abs(driver.push) > 0.005).slice(0, 4)

  return <>
    <div className="outlook-area-picker">
      <label>{copy.whyFor} <select value={area ?? ''} onChange={event => onArea((event.target.value || null) as LifeArea | null)}>
        <option value="">{copy.overall}</option>
        {lifeAreas.map(key => <option key={key} value={key}>{copy.areas[key]}</option>)}
      </select></label>
    </div>
    <h6>{copy.driving}{area && `: ${copy.areas[area]}`}</h6>
    <ul className="outlook-drivers">{driving.map(driver => {
      const period = driver.level
        ? month.periods.find(item => item.level === driver.level && item.id === driver.id && item.parent === driver.parent)! : null
      const relation = period?.reasons.filter(item => item.code === 'relation') ?? []
      // Overall averages every area, so their reasons stand behind it too.
      const candidates = !period ? month.transits.find(item => item.id === driver.id)!.reasons
        : area ? [...period.areas[area].reasons, ...relation, ...period.reasons]
          : [...relation, ...period.reasons, ...lifeAreas.flatMap(key => period.areas[key].reasons)]
      // Show a reason that points the same way as the result.
      const reason = candidates.find(item => item.effect === Math.sign(driver.push)) ?? candidates[0]
      return <li key={`${driver.level ?? 'transit'}-${driver.parent}-${driver.id}`} data-effect={Math.sign(driver.push)}>
        <span className="outlook-effect"><span aria-hidden="true">{driver.push > 0 ? '▲' : '▼'}</span> {driver.push > 0 ? copy.helps : copy.holds}</span>
        <strong>{words.words.planets[driver.id]}{driver.level && ` (${copy.levels[driver.level]})`}</strong>
        <span>{reasonText(reason, words)}</span>
      </li>
    })}</ul>
    <div className="outlook-head">
      <h6>{copy.why}</h6>
      <button type="button" className="button secondary" onClick={() => setTreeOpen(value => value !== true)}>
        {treeOpen ? copy.collapseBranches : copy.expandBranches}
      </button>
    </div>
    <WhyTree key={String(treeOpen)} outlook={outlook} month={month} area={area} options={options} words={words} open={treeOpen} />
  </>
}
