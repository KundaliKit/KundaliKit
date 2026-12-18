import { useRef, useState } from 'react'
import type { MessageCopy } from '../shared/language.ts'
import type { SavedPlace } from '../settings/settings.ts'

interface Props {
  id?: string
  placeName: string
  places: SavedPlace[]
  onNameChange: (name: string) => void
  onSelect: (place: SavedPlace) => void
  copy: MessageCopy
  label: string
}

export default function PlaceSearch({ id = 'place', placeName, places, onNameChange, onSelect, copy, label }: Props) {
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const typed = placeName.trim().toLocaleLowerCase()
  // An empty or already-chosen name lists every saved place; otherwise the list narrows as the name is typed.
  const options = !typed || places.some(item => item.place.toLocaleLowerCase() === typed)
    ? places : places.filter(item => item.place.toLocaleLowerCase().includes(typed))
  const open = focused && options.length > 0

  function choose(index: number) {
    const option = options[index]
    if (!option) return
    setFocused(false); setActive(-1)
    onSelect(option)
  }

  return <div className="place-search">
    <label htmlFor={id}>{label} <small>({copy.optional})</small></label>
    <div className="place-combobox">
      <input id={id} ref={input} value={placeName} placeholder={copy.placeHint} autoComplete="off" maxLength={200}
        role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-options`}
        aria-activedescendant={open && active >= 0 ? `${id}-option-${active}` : undefined}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setActive(-1) }}
        onChange={event => { setActive(-1); onNameChange(event.target.value) }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' && options.length) { event.preventDefault(); setFocused(true); setActive(i => Math.min(i + 1, options.length - 1)) }
          if (event.key === 'ArrowUp' && options.length) { event.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
          if (event.key === 'Enter' && open && active >= 0) { event.preventDefault(); choose(active) }
          if (event.key === 'Escape') { setFocused(false); setActive(-1) }
        }} />
      {places.length > 0 && <button type="button" className="place-toggle" tabIndex={-1} aria-label={copy.savedPlaces}
        aria-expanded={open} onMouseDown={event => event.preventDefault()}
        onClick={() => { if (open) { setFocused(false); setActive(-1) } else { setFocused(true); input.current?.focus() } }} />}
      {open && <ul id={`${id}-options`} className="place-options" role="listbox">
        {options.map((option, index) => <li id={`${id}-option-${index}`} key={option.place}
          role="option" aria-selected={active === index} onMouseDown={event => event.preventDefault()}
          onClick={() => choose(index)}>{option.place}</li>)}
      </ul>}
    </div>
  </div>
}
