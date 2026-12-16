import { ayanamsaMethods, type CustomAyanamsa } from '../astro/ayanamsa.ts'
import { ayanamsaLabel } from '../shared/ayanamsaLabels.ts'
import type { MessageCopy } from '../shared/language.ts'

export default function AyanamsaOptions({ copy, customs = [] }: { copy: MessageCopy; customs?: readonly CustomAyanamsa[] }) {
  return <>
    {ayanamsaMethods.map(method => <option key={method} value={method}>{ayanamsaLabel(copy, method)}</option>)}
    {customs.map(custom => <option key={custom.id} value={custom.id}>{custom.name}</option>)}
  </>
}
