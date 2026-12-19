import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { formatDateParts, parseDateEntry, shouldPreserveDateDraft } from '../src/shared/dateFormat.ts'

test('writes the month as a name in both date orders with selected numerals', () => {
  const date = { year: 1990, month: 8, day: 15 }
  assert.equal(formatDateParts(date, 'dmy', 'en-IN-u-nu-latn'), '15 Aug 1990')
  assert.equal(formatDateParts(date, 'mdy', 'en-IN-u-nu-latn'), 'Aug 15, 1990')
  assert.equal(formatDateParts({ year: 2026, month: 9, day: 5 }, 'dmy', 'en-IN-u-nu-latn'), '5 Sep 2026')
  assert.equal(formatDateParts({ year: 2026, month: 12, day: 19 }, 'mdy', 'en-IN-u-nu-latn'), 'Dec 19, 2026')
  assert.match(formatDateParts(date, 'mdy', 'hi-IN-u-nu-deva'), /१५, १९९०$/)
  assert.match(formatDateParts(date, 'dmy', 'kn-IN-u-nu-knda'), /^೧೫ .+ ೧೯೯೦$/)
})

test('parses month names in either order and keeps numeric entry as a fallback', () => {
  assert.equal(parseDateEntry('15 Aug 1990', 'dmy'), '1990-08-15')
  assert.equal(parseDateEntry('Aug 15, 1990', 'mdy'), '1990-08-15')
  assert.equal(parseDateEntry('aug 5 1990', 'dmy'), '1990-08-05')
  assert.equal(parseDateEntry('5 September 1990', 'mdy'), '1990-09-05')
  assert.equal(parseDateEntry('5 Sept 1990', 'dmy'), '1990-09-05')
  assert.equal(parseDateEntry('15 Aug', 'dmy'), '')
  assert.equal(parseDateEntry('31 Feb 1990', 'dmy'), '')
  assert.equal(parseDateEntry('29 Feb 2000', 'dmy'), '2000-02-29')
  assert.equal(parseDateEntry('0 Aug 1990', 'dmy'), '')
  assert.equal(parseDateEntry('13/13/1990', 'dmy'), '')
  assert.equal(parseDateEntry('15 Foo 1990', 'dmy'), '')
  assert.equal(parseDateEntry('१५/०८/१९९०', 'dmy'), '1990-08-15')
  assert.equal(parseDateEntry('೦೮/೧೫/೧೯೯೦', 'mdy'), '1990-08-15')
  assert.equal(parseDateEntry('15/08/', 'dmy'), '')
})

test('round-trips every month in each language and date order', () => {
  for (const locale of ['en-IN-u-nu-latn', 'hi-IN-u-nu-deva', 'kn-IN-u-nu-knda']) {
    for (const format of ['dmy', 'mdy'] as const) {
      for (let month = 1; month <= 12; month++) {
        const text = formatDateParts({ year: 2001, month, day: 7 }, format, locale)
        assert.equal(parseDateEntry(text, format, locale), `2001-${String(month).padStart(2, '0')}-07`, `${locale} ${format} ${text}`)
      }
    }
  }
})

test('keeps a partially entered date when language or date format changes', () => {
  assert.equal(shouldPreserveDateDraft('15 Aug', '', 'mdy', true), true)
  assert.equal(shouldPreserveDateDraft('15 Aug', '', 'dmy', false), true)
  assert.equal(shouldPreserveDateDraft('15 Aug 1990', '1990-08-15', 'dmy', false), true)
  assert.equal(shouldPreserveDateDraft('15 Aug 1990', '1990-08-16', 'dmy', false), false)
  assert.equal(shouldPreserveDateDraft('15 Aug 1990', '1990-08-15', 'mdy', true), false)
})
