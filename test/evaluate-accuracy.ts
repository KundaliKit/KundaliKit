import { evaluateCalculationAccuracy, passesAccuracyCheck, type AccuracyCheck } from './calculation-validation.ts'

const checks = evaluateCalculationAccuracy()
const failures = checks.filter((check) => !passesAccuracyCheck(check))

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({
    passed: checks.length - failures.length,
    failed: failures.length,
    checks,
  }, null, 2))
} else {
  const groups = new Map<string, AccuracyCheck[]>()
  for (const check of checks) {
    const name = `${check.source} / ${check.quantity}`
    const group = groups.get(name) ?? []
    group.push(check)
    groups.set(name, group)
  }
  console.table([...groups].map(([group, samples]) => summarize(group, samples)))
  const angles = checks.filter(({ unit }) => unit === 'arcmin' || unit === 'arcsec')
  const beyondHalfDisplayStep = angles.filter(({ error, unit }) => error === null || !Number.isFinite(error) ||
    Math.abs(error) > (unit === 'arcsec' ? 18 : 0.3))
  console.log(`${checks.length - failures.length}/${checks.length} checks passed the regression tolerances.`)
  console.log(`${beyondHalfDisplayStep.length}/${angles.length} angular checks exceeded 0.3 arcmin, half the 0.01° display step.`)
  for (const failure of failures) {
    console.error(`${failure.source} / ${failure.quantity} / ${failure.sample}`, failure)
  }
}

if (failures.length) process.exitCode = 1

function summarize(group: string, samples: AccuracyCheck[]) {
  const errorSize = ({ error }: AccuracyCheck) => error === null || !Number.isFinite(error) ? Infinity : Math.abs(error)
  const worst = samples.reduce((largest, sample) => errorSize(sample) > errorSize(largest) ? sample : largest)
  const limits = [...new Set(samples.map(({ tolerance }) => tolerance))].sort((a, b) => a - b)
  return {
    check: group,
    cases: samples.length,
    failures: samples.filter((sample) => !passesAccuracyCheck(sample)).length,
    'max error': Number.isFinite(errorSize(worst)) ? errorSize(worst).toFixed(2) : 'unavailable',
    unit: worst.unit,
    tolerance: limits.length === 1 ? limits[0] : `${limits[0]}–${limits.at(-1)}`,
    'worst case': worst.sample,
  }
}
