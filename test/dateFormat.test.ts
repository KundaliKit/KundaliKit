import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { formatDateParts, parseDateEntry, shouldPreserveDateDraft } from '../src/shared/dateFormat.ts'

test('formats and parses both date orders with selected numerals', () => {
  const date = { year: 1990, month: 8, day: 15 }
  assert.equal(formatDateParts(date, 'dmy', 'en-IN-u-nu-latn'), '15/08/1990')
  assert.equal(formatDateParts(date, 'mdy', 'en-IN-u-nu-latn'), '08/15/1990')
  assert.equal(formatDateParts(date, 'mdy', 'hi-IN-u-nu-deva'), '०८/१५/१९९०')
  assert.equal(parseDateEntry('१५/०८/१९९०', 'dmy'), '1990-08-15')
  assert.equal(parseDateEntry('೦೮/೧೫/೧೯೯೦', 'mdy'), '1990-08-15')
  assert.equal(parseDateEntry('15/08/', 'dmy'), '')
})

test('keeps a partially entered date when language or date format changes', () => {
  assert.equal(shouldPreserveDateDraft('15/08/', '', 'mdy', true), true)
  assert.equal(shouldPreserveDateDraft('15/08/', '', 'dmy', false), true)
  assert.equal(shouldPreserveDateDraft('15/08/', '1990-08-15', 'dmy', false), false)
  assert.equal(shouldPreserveDateDraft('15/08/1990', '1990-08-15', 'mdy', true), false)
})
