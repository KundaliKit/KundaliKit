import { nakshatraPosition, normalizeDegrees } from './angles.ts'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { siderealLuminaryLongitudes } from './ephemeris.ts'
import { birthPhaseChanges, findPhaseChanges, phaseLookahead } from './tithi.ts'

// Where Visha and Amrita Ghati begin, in sixtieths of each nakshatra's duration, Ashwini first. Mula has two Visha starts.
const vishaStarts = [[50], [24], [30], [40], [14], [21], [30], [20], [32], [30], [20], [18], [21], [20], [14], [14], [10], [14],
  [20, 56], [24], [20], [10], [10], [18], [16], [24], [30]]
const amritaStarts = [42, 48, 54, 52, 38, 35, 54, 44, 56, 54, 44, 42, 45, 44, 38, 38, 34, 38, 44, 48, 44, 34, 34, 42, 40, 48, 54]
  .map((start) => [start])
const windowGhatis = 4

/**
 * Nakshatra and yoga at sunrise and around birth, the start and end of the birth nakshatra, and the Visha and
 * Amrita Ghati that start between this sunrise and the next, or that contain the birth.
 */
export function calculateBirthSiderealTiming(instant: Date, sunrise: Date | null, nextSunrise: Date | null, selection: AyanamsaSelection) {
  const birth = instant.getTime()
  const sunriseEpoch = sunrise?.getTime() ?? null
  const nextSunriseEpoch = nextSunrise?.getTime() ?? null
  // Search far enough on both sides to bound every nakshatra that touches the Vedic day.
  const from = Math.min(sunriseEpoch ?? birth, birth) - phaseLookahead
  const to = Math.max(nextSunriseEpoch ?? birth, birth) + phaseLookahead

  function timing(phaseAt: (sun: number, moon: number) => number) {
    const at = (epoch: number) => {
      const [sun, moon] = siderealLuminaryLongitudes(new Date(epoch), selection)
      return Math.floor(phaseAt(sun, moon))
    }
    const changes = findPhaseChanges(from, to, at)
    const sinceSunrise = changes.filter((change) => change.instant.getTime() > (sunriseEpoch ?? birth))
    return {
      changes,
      birth: { atSunrise: sunriseEpoch === null ? null : at(sunriseEpoch), ...birthPhaseChanges(sinceSunrise, birth, (phase) => phase) },
    }
  }

  const nakshatra = timing((_sun, moon) => nakshatraPosition(moon))
  const yoga = timing((sun, moon) => normalizeDegrees(sun + moon) * 3 / 40)
  const vedicDay = sunriseEpoch !== null && nextSunriseEpoch !== null
  function windows(starts: number[][]) {
    return nakshatra.changes.slice(0, -1).flatMap(({ instant, phase }, index) => {
      const duration = nakshatra.changes[index + 1].instant.getTime() - instant.getTime()
      return starts[phase].map((ghati) => {
        const start = instant.getTime() + ghati / 60 * duration
        return { nakshatra: phase, start: new Date(start), end: new Date(start + windowGhatis / 60 * duration) }
      })
    }).filter(({ start, end }) => (vedicDay && start.getTime() >= sunriseEpoch && start.getTime() < nextSunriseEpoch)
      || (start.getTime() <= birth && birth < end.getTime()))
  }

  return {
    vishaGhati: windows(vishaStarts),
    amritaGhati: windows(amritaStarts),
    nakshatra: nakshatra.birth,
    yoga: yoga.birth,
    nakshatraSpan: {
      start: nakshatra.changes.findLast((change) => change.instant.getTime() <= birth)!.instant,
      end: nakshatra.changes.find((change) => change.instant.getTime() > birth)!.instant,
    },
  }
}
