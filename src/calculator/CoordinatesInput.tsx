import { useEffect, useState } from 'react'
import { splitCoordinates } from '../shared/coordinates.ts'
import type { MessageCopy } from '../shared/language.ts'

interface CoordinatesInputProps {
  id: string
  latitude: string
  longitude: string
  copy: MessageCopy
  onChange: (coordinates: { latitude: string; longitude: string }) => void
  invalid?: boolean
}

export default function CoordinatesInput({ id, latitude, longitude, copy, onChange, invalid }: CoordinatesInputProps) {
  const [value, setValue] = useState(() => latitude || longitude ? `${latitude}, ${longitude}` : '')

  useEffect(() => {
    setValue(current => {
      const parsed = splitCoordinates(current)
      return parsed.latitude === latitude && parsed.longitude === longitude
        ? current : (latitude || longitude ? `${latitude}, ${longitude}` : '')
    })
  }, [latitude, longitude])

  return <div className="coordinates-field">
    <label htmlFor={id}>{copy.coordinates}</label>
    <input id={id} value={value} required aria-invalid={invalid || undefined}
      placeholder="23.176579054287867, 75.78851798493818" onChange={event => {
        const next = event.target.value
        setValue(next)
        onChange(splitCoordinates(next))
      }} />
    <p className="hint">{copy.coordinatesHint}</p>
  </div>
}
