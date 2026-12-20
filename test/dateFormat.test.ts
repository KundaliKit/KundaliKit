import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { dateFormatPattern, formatDateParts, parseDateEntry, shouldPreserveDateDraft } from '../src/shared/dateFormat.ts'

test('writes numeric dates in both orders with selected numerals', () => {
  const date = { year: 1990, month: 8, day: 15 }
  assert.equal(formatDateParts(date, 'dmy', 'en-IN-u-nu-latn'), '15/08/1990')
  assert.equal(formatDateParts(date, 'mdy', 'en-IN-u-nu-latn'), '08/15/1990')
  assert.equal(formatDateParts({ year: 2026, month: 9, day: 5 }, 'dmy', 'en-IN-u-nu-latn'), '05/09/2026')
  assert.equal(formatDateParts(date, 'dmy', 'hi-IN-u-nu-deva'), '१५/०८/१९९०')
  assert.equal(formatDateParts(date, 'mdy', 'kn-IN-u-nu-knda'), '೦೮/೧೫/೧೯೯೦')
})

test('names the entry order in each language', () => {
  assert.equal(dateFormatPattern('dmy', 'en-IN-u-nu-latn'), 'DD/MM/YYYY')
  assert.equal(dateFormatPattern('mdy', 'en'), 'MM/DD/YYYY')
  assert.equal(dateFormatPattern('dmy', 'hi-IN-u-nu-deva'), 'दिन/माह/वर्ष')
  assert.equal(dateFormatPattern('mdy', 'kn'), 'ತಿಂಗಳು/ದಿನ/ವರ್ಷ')
})

test('parses numeric entry and still accepts typed month names', () => {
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
  assert.equal(shouldPreserveDateDraft('15/08', '', 'mdy', true), true)
  assert.equal(shouldPreserveDateDraft('15/08', '', 'dmy', false), true)
  assert.equal(shouldPreserveDateDraft('15/08/1990', '1990-08-15', 'dmy', false), true)
  assert.equal(shouldPreserveDateDraft('15/08/1990', '1990-08-16', 'dmy', false), false)
  assert.equal(shouldPreserveDateDraft('15/08/1990', '1990-08-15', 'mdy', true), false)
})
