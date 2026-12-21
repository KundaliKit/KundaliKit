import { signLords, signOfHouse } from '../astro/gochara.ts'
import { areaRules, conditionReasons, drivers, lifeAreas, type LifeArea, type Outlook, type OutlookMonth, type OutlookOptions } from '../astro/outlook.ts'
import { factorBand, scoreBand, type Words } from './format.ts'
import { Pill, Reasons } from './Parts.tsx'

interface Props {
  outlook: Outlook
  month: OutlookMonth
  area: LifeArea | null
  options: OutlookOptions
  words: Words
  /** True or false opens or closes every branch; null leaves the defaults. */
  open: boolean | null
}

/** The verdict at the root, then the three layers, then each planet and the rules it triggered. */
export default function WhyTree({ outlook, month, area, options, words, open }: Props) {
  const { copy, number } = words
  const score = area ? month.areas[area] : month.overall
  const all = drivers(outlook.natal, month, area ?? undefined, options)
  const percent = (share: number) => copy.share(`${number(Math.round(share * 100))}%`)
  const houses = area ? Object.keys(areaRules[area].houses).map(Number) : []

  return <ul className="outlook-tree">
    <li>
      <div className="outlook-node root">
        <strong>{area ? copy.areas[area] : copy.overall} · {words.monthName(month.key, true)}</strong>
        <Pill band={scoreBand(score.total)} words={words} />
      </div>
      <ul>
        {options.promise && <li>
          <details open={open ?? false}>
            <summary className="outlook-node"><strong>{copy.birthChart}</strong><small>{copy.layers[0][1]}</small>
              <Pill band={scoreBand(score.promise)} words={words} /></summary>
            <p>{area ? copy.promiseHouses(words.list(houses)) : copy.promiseOverall}</p>
            <ul>
              {!area && lifeAreas.map(key => <li key={key}>
                <div className="outlook-node">
                  <strong>{copy.areas[key]}</strong>
                  <Pill band={scoreBand(month.areas[key].promise)} words={words} />
                </div>
              </li>)}
              {houses.map(house => {
                const lord = signLords[signOfHouse(house, outlook.ascendantSign)]
                return <li key={house}>
                  <details open={open ?? false}>
                    <summary className="outlook-node">
                      <strong>{copy.house(house, number)} · {words.words.planets[lord]}</strong>
                      <small>{copy.houseThemes[house - 1]}</small>
                      <Pill band={factorBand(outlook.natal[lord].condition)} words={words} />
                    </summary>
                    {/* A house is judged by its lord's condition, so list only what feeds it: lordship (such as Yogakaraka) does not. */}
                    <Reasons reasons={conditionReasons(outlook.natal[lord])} words={words} />
                  </details>
                </li>
              })}
            </ul>
          </details>
        </li>}
        {options.period && score.period !== null && <li>
          <details open={open ?? true}>
            <summary className="outlook-node"><strong>{copy.periodTitle}</strong><small>{copy.layers[1][1]}</small>
              <Pill band={scoreBand(score.period)} words={words} /></summary>
            <ul>{all.filter(driver => driver.layer === 'period').map(driver => {
              const factor = month.periods.find(item => item.level === driver.level && item.id === driver.id && item.parent === driver.parent)!
              return <li key={`${driver.level}-${driver.parent}-${driver.id}`}>
                <details open={open ?? false}>
                  <summary className="outlook-node">
                    <strong>{copy.levels[factor.level]} · {words.words.planets[factor.id]}</strong>
                    <small>{copy.themes[factor.id]}{words.expert && ` · ${percent(driver.share)}`}</small>
                    <Pill band={factorBand(driver.value)} words={words} />
                  </summary>
                  <Reasons reasons={area ? [...factor.areas[area].reasons, ...factor.reasons] : factor.reasons} words={words} />
                </details>
              </li>
            })}</ul>
          </details>
        </li>}
        {options.transit && <li>
          <details open={open ?? true}>
            <summary className="outlook-node"><strong>{copy.transitTitle}</strong><small>{copy.layers[2][1]}</small>
              <Pill band={scoreBand(score.transit)} words={words} /></summary>
            <ul>{all.filter(driver => driver.layer === 'transit').map(driver => {
              const factor = month.transits.find(item => item.id === driver.id)!
              return <li key={driver.id}>
                <details open={open ?? false}>
                  <summary className="outlook-node">
                    <strong>{words.words.planets[factor.id]}</strong>
                    <small>{words.words.signs[factor.sign]} · {copy.fromMoon(factor.houseFromMoon, number)}
                      {words.expert && ` · ${percent(driver.share)}`}</small>
                    <Pill band={factorBand(driver.value)} words={words} />
                  </summary>
                  <Reasons reasons={factor.reasons} words={words} />
                  {factor.segments.slice(1).map(segment => <p key={segment.start.getTime()}>
                    {words.date(segment.start)}: {copy.enters(words.words.planets[factor.id], words.words.signs[segment.sign])} ({copy.fromMoon(segment.houseFromMoon, number)})
                  </p>)}
                </details>
              </li>
            })}</ul>
          </details>
        </li>}
      </ul>
    </li>
  </ul>
}
