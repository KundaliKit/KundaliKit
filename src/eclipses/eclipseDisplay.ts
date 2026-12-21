import type { Eclipse } from '../astro/eclipses.ts'

/**
 * The instant to name an eclipse by: its greatest eclipse at the place, which for a solar eclipse can be hours from the
 * worldwide one, or the worldwide instant for a solar eclipse that is not seen here.
 */
export function headlinePeak(eclipse: Pick<Eclipse, 'body' | 'peak' | 'contacts'>) {
  const contact = eclipse.contacts.find(({ id }) => id === 'peak')
  return { time: contact?.time ?? eclipse.peak, worldwide: eclipse.body === 'sun' && contact === undefined, belowHorizon: contact !== undefined && contact.altitude <= 0 }
}

/** The covered fraction to show: only a total eclipse covers the whole disc, so a deep partial or annular one never rounds up to 100%. */
export function displayedCoverage(eclipse: Pick<Eclipse, 'type' | 'localType'>, fraction: number) {
  return (eclipse.localType ?? eclipse.type) === 'total' ? fraction : Math.min(fraction, 0.99)
}
