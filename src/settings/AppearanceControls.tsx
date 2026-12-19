import { colorModes, palettes, type Appearance } from './appearance.ts'
import type { MessageCopy } from '../shared/language.ts'

interface Props {
  copy: MessageCopy
  appearance: Appearance
  onChange: (appearance: Appearance) => void
}

/** The colour mode and colour theme choices, shared by the header popover and the mobile More page. */
export function AppearanceOptions({ copy, appearance, onChange, labelled = false }: Props & { labelled?: boolean }) {
  return <>
    {labelled && <span className="field-label" aria-hidden="true">{copy.colorMode}</span>}
    <div className="segments" role="group" aria-label={copy.colorMode}>
      {colorModes.map((mode) => <button type="button" key={mode} aria-pressed={appearance.mode === mode}
        onClick={() => onChange({ ...appearance, mode })}>{copy.colorModes[mode]}</button>)}
    </div>
    {labelled && <span className="field-label" aria-hidden="true">{copy.colorTheme}</span>}
    <div className="segments palette-options" role="group" aria-label={copy.colorTheme}>
      {palettes.map((palette) => <button type="button" key={palette} aria-pressed={appearance.palette === palette}
        onClick={() => onChange({ ...appearance, palette })}>
        <span className="palette-swatch" data-swatch={palette} aria-hidden="true" />
        {copy.colorThemes[palette]}
      </button>)}
    </div>
  </>
}

export default function AppearanceControls(props: Props) {
  return (
    <>
      <button type="button" className="button appearance-trigger" popoverTarget="appearance-options"
        aria-label={props.copy.appearance} title={props.copy.appearance}>
        <span className="appearance-glyph" aria-hidden="true" />
      </button>
      <div id="appearance-options" className="appearance-panel" popover="auto">
        <AppearanceOptions {...props} />
      </div>
    </>
  )
}
