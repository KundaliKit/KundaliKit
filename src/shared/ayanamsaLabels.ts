import type { AyanamsaSelection } from '../astro/ayanamsa.ts'
import type { MessageCopy } from './language.ts'

export function ayanamsaLabel(copy: MessageCopy, selection: AyanamsaSelection) {
  if (typeof selection !== 'string') return selection.name
  return selection === 'raman' ? copy.raman : selection === 'true-lahiri' ? copy.trueLahiri : copy.lahiri
}
