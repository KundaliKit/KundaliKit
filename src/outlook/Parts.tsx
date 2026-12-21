import type { Reason } from '../astro/outlook.ts'
import { bandSymbol, reasonText, type Band, type Words } from './format.ts'

/** A verdict is always a symbol and a word, never colour alone. */
export function Pill({ band, words }: { band: Band; words: Words }) {
  return <span className={`outlook-pill band${band}`}><span aria-hidden="true">{bandSymbol(band)}</span> {words.copy.bands[band + 2]}</span>
}

export function Reasons({ reasons, words }: { reasons: Reason[]; words: Words }) {
  return <ul className="outlook-reasons">{reasons.map((reason, index) => (
    <li key={index} data-effect={reason.effect}>
      <span aria-hidden="true">{reason.effect > 0 ? '+' : reason.effect < 0 ? '−' : '·'}</span>
      <span className="visually-hidden">{reason.effect > 0 ? words.copy.helps : reason.effect < 0 ? words.copy.holds : words.copy.neutral}: </span>
      {reasonText(reason, words)}
    </li>
  ))}</ul>
}
