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

export function instantFromGhatis(sunrise: Date, ghati: string, vighati: string, vipala = '0') {
  const whole = asciiDigits(ghati), part = asciiDigits(vighati), fine = asciiDigits(vipala)
  if (!/^\d+$/.test(whole) || !/^\d+$/.test(part) || !/^\d+$/.test(fine)
    || Number(part) >= vighatisPerGhati || Number(fine) >= vipalasPerVighati) return null
  const elapsed = (Number(whole) * vighatisPerGhati + Number(part)) * millisecondsPerVighati + Number(fine) * millisecondsPerVipala
  const instant = new Date(sunrise.getTime() + elapsed)
  return Number.isFinite(instant.getTime()) ? instant : null
}
