import { asciiDigits } from '../shared/digits.ts'

export const vighatisPerGhati = 60
const vipalasPerVighati = 60
export const millisecondsPerVighati = 24_000
export const millisecondsPerVipala = millisecondsPerVighati / vipalasPerVighati
export const millisecondsPerGhati = vighatisPerGhati * millisecondsPerVighati
export function splitVighatis(total: number) {
  return { ghati: Math.floor(total / vighatisPerGhati), vighati: total % vighatisPerGhati }
}

export function splitVedicTime(elapsedMilliseconds: number) {
  const totalVipalas = Math.floor(Math.max(0, elapsedMilliseconds) / millisecondsPerVipala)
  return {
    ...splitVighatis(Math.floor(totalVipalas / vipalasPerVighati)),
    vipala: totalVipalas % vipalasPerVighati,
  }
}

export function elapsedVighatis(instant: Date, sunrise: Date) {
  return (instant.getTime() - sunrise.getTime()) / millisecondsPerVighati
}

export function instantFromGhatis(sunrise: Date, ghati: string, vighati: string) {
  const whole = asciiDigits(ghati), part = asciiDigits(vighati)
  if (!/^\d+$/.test(whole) || !/^\d+$/.test(part) || Number(part) >= vighatisPerGhati) return null
  const elapsed = (Number(whole) * vighatisPerGhati + Number(part)) * millisecondsPerVighati
  const instant = new Date(sunrise.getTime() + elapsed)
  return Number.isFinite(instant.getTime()) ? instant : null
}
