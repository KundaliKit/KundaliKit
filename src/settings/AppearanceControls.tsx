import { useState } from 'react'
import { colorModes, palettes, saveAppearance, type Appearance } from './appearance.ts'
import type { MessageCopy } from '../shared/language.ts'

export default function AppearanceControls({ copy, initial }: { copy: MessageCopy; initial: Appearance }) {
  const [appearance, setAppearance] = useState(initial)

  function select(next: Appearance) {
    setAppearance(next)
    saveAppearance(next)
  }

  return (
    <>
      <button type="button" className="button appearance-trigger" popoverTarget="appearance-options"
        aria-label={copy.appearance} title={copy.appearance}>
        <span className="appearance-glyph" aria-hidden="true" />
      </button>
      <div id="appearance-options" className="appearance-panel" popover="auto">
        <div className="segments" role="group" aria-label={copy.colorMode}>
          {colorModes.map((mode) => <button type="button" key={mode} aria-pressed={appearance.mode === mode}
            onClick={() => select({ ...appearance, mode })}>{copy.colorModes[mode]}</button>)}
        </div>
        <div className="segments palette-options" role="group" aria-label={copy.colorTheme}>
          {palettes.map((palette) => <button type="button" key={palette} aria-pressed={appearance.palette === palette}
            onClick={() => select({ ...appearance, palette })}>
            <span className="palette-swatch" data-swatch={palette} aria-hidden="true" />
            {copy.colorThemes[palette]}
          </button>)}
        </div>
      </div>
    </>
  )
}
